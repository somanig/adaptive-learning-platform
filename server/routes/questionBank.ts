import { FirestoreP6ReviewStore, findManagedQuestion, getP6ReviewCatalog, type P6ReviewStore } from '../services/p6CollaborativeReview';
import { queryReleasedP6, getReleasedP6Question, selectReleasedP6, evaluateReleasedP6 } from '../services/p6ManagedDelivery';
import { selectCalibratedP6Question } from '../services/p6CalibratedSelection';
import express, { type Request, type RequestHandler, type Router } from 'express';
import type { Query } from 'firebase-admin/firestore';
import type { CohortKey, ContentLifecycleStatus, GradeLevel, Pathway } from '../../src/types/domain';
import type {
  DifficultyBand,
  PublicationStatus,
  QuestionBankQueryFilter,
  QuestionFormat,
  QuestionPurpose,
} from '../../src/types/questionBank';
import { loadServerEnv, type ServerEnvConfig } from '../lib/env';
import { createServerAIProvider } from '../lib/geminiClient';
import { CURRICULUM_OBJECTIVES, getObjectiveById } from '../data/curriculum';
import { BULK_GENERATION_LIMITS, buildBulkGenerationPlan, transitionBulkGenerationJob } from '../services/questionGenerationBatch';
import { calculateGenerationBudget } from '../services/questionGenerationCostPolicy';
import { BULK_GENERATION_WORKER_LIMITS, findClaimableBulkTaskIndex, mayFinalizeBulkTask, summarizeBulkTaskProgress, type LeasedBulkTask } from '../services/questionGenerationWorker';
import { generateQuestionDraft, QuestionDraftGenerationError } from '../services/questionDraftGenerator';
import { QuestionBlueprintError } from '../services/questionBlueprint';
import { validateGeneratedDraft } from '../services/questionDraftQuality';
import { FirebaseAdminNotConfiguredError, getAdminFirestore } from '../lib/firebaseAdmin';
import { applyDraftReviewDecision } from '../services/questionDraftReview';
import {
  HINT_LEAK_AUDIT_DECISIONS,
  NEAR_DUPLICATE_AUDIT_DECISIONS,
  PLACEHOLDER_HINT_AUDIT_ENTRIES,
} from '../lib/questionBankAudit';
import { prepareQuestionBankMigrationData, runQuestionBankMigration } from '../lib/questionBankMigration';
import {
  DEFAULT_PAGE_LIMIT,
  MAX_PAGE_LIMIT,
  QuestionBankRepository,
  type QuestionBankBackingStore,
} from '../lib/questionBankRepository';
import { toStudentDeliveryQuestion } from '../lib/questionBankValidator';
import {
  requireAdmin,
  requireAuth as defaultRequireAuth,
  requireReviewer,
  requireVerifiedEmail,
  type AuthenticatedRequest,
} from '../middleware/auth';
import { ApiError, type RequestWithMeta } from '../middleware/errorHandler';

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_COHORTS = new Set<CohortKey>([
  'P1',
  'P2',
  'P3',
  'P4',
  'P5_Standard',
  'P5_Foundation',
  'P6_Standard',
  'P6_Foundation',
]);
const VALID_LEVELS = new Set<GradeLevel>(['P1', 'P2', 'P3', 'P4', 'P5', 'P6']);
const VALID_PATHWAYS = new Set<Pathway>(['Core', 'Standard', 'Foundation']);
const VALID_APPROVAL_STATUSES = new Set<ContentLifecycleStatus>([
  'unmapped', 'candidate', 'draft', 'in_review', 'validated', 'approved_published',
  'changes_requested', 'superseded', 'retired',
]);
const VALID_PURPOSES = new Set<QuestionPurpose>([
  'diagnostic_broad',
  'diagnostic_targeted',
  'teaching',
  'guided_practice',
  'independent_check',
  'transfer',
  'retention_check',
]);
const VALID_FORMATS = new Set<QuestionFormat>([
  'single_choice',
  'numeric_input',
  'fraction_input',
]);
const VALID_DIFFICULTY_BANDS = new Set<DifficultyBand>(['foundational', 'standard', 'stretch']);
const VALID_PUBLICATION_STATUSES = new Set<PublicationStatus>([
  'unpublished_draft',
  'published',
  'retired',
  'superseded',
]);

function readStringQuery(req: Request, key: string): string | undefined {
  const val = req.query[key];
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readBooleanQuery(req: Request, key: string): boolean | undefined {
  const raw = readStringQuery(req, key);
  if (raw === undefined) return undefined;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  throw new ApiError(400, 'INVALID_QUERY_PARAM', `Query parameter "${key}" must be true or false.`);
}

function readBoundedLimit(req: Request): number {
  const raw = readStringQuery(req, 'limit');
  if (!raw) return DEFAULT_PAGE_LIMIT;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_PAGE_LIMIT) {
    throw new ApiError(
      400,
      'INVALID_QUERY_PARAM',
      `Query parameter "limit" must be an integer between 1 and ${MAX_PAGE_LIMIT}.`,
    );
  }
  return parsed;
}

function readEnumQuery<T extends string>(
  req: Request,
  key: string,
  allowed: Set<T>,
): T | undefined {
  const raw = readStringQuery(req, key);
  if (!raw) return undefined;
  if (!allowed.has(raw as T)) {
    throw new ApiError(400, 'INVALID_QUERY_PARAM', `Invalid value for query parameter "${key}".`);
  }
  return raw as T;
}

function isVerifiedReviewer(req: Request): boolean {
  const auth = (req as AuthenticatedRequest).serverAuth;
  return Boolean(auth && auth.emailVerified && (auth.role === 'reviewer' || auth.role === 'admin'));
}

export interface QuestionBankRouterOptions {
  env?: ServerEnvConfig;
  authMiddleware?: RequestHandler;
  store?: QuestionBankBackingStore;
  p6ReviewStore?: P6ReviewStore;
}

export function createQuestionBankRouter(options: QuestionBankRouterOptions = {}): Router {
  const router = express.Router();
  const env = options.env ?? loadServerEnv();
  const managedStore = (): P6ReviewStore => {
    if (options.p6ReviewStore) return options.p6ReviewStore;
    const db = getAdminFirestore(env);
    if (!db) throw new ApiError(503, 'REVIEW_STORE_UNAVAILABLE', 'P6 release storage is unavailable.');
    return new FirestoreP6ReviewStore(db);
  };
  const authMiddleware = options.authMiddleware ?? defaultRequireAuth;
  const optionalAuthMiddleware: RequestHandler = (req, res, next) => {
    if (!req.headers.authorization) {
      next();
      return;
    }
    authMiddleware(req, res, next);
  };
  const repository = new QuestionBankRepository({ env, store: options.store });

  // AI-assisted content drafting — verified reviewers only; generated items remain unpersisted drafts.
  router.post(
    '/draft/generate',
    authMiddleware,
    requireVerifiedEmail,
    requireReviewer,
    async (req, res, next) => {
      try {
        const body = (req.body ?? {}) as Record<string, unknown>;
        const objectiveId = typeof body.objectiveId === 'string' ? body.objectiveId.trim() : '';
        const purpose = typeof body.purpose === 'string' ? body.purpose : '';
        const difficultyLevel = body.difficultyLevel === undefined ? 5 : Number(body.difficultyLevel);
        if (!Number.isInteger(difficultyLevel) || difficultyLevel < 1 || difficultyLevel > 10) {
          next(new ApiError(400, 'INVALID_DIFFICULTY_LEVEL', 'difficultyLevel must be an integer from 1 to 10.'));
          return;
        }

        if (!VALID_ID_RE.test(objectiveId)) {
          next(new ApiError(400, 'INVALID_OBJECTIVE_ID', 'A valid objectiveId is required.'));
          return;
        }
        if (!VALID_PURPOSES.has(purpose as QuestionPurpose)) {
          next(new ApiError(400, 'INVALID_PURPOSE', 'A supported task purpose is required.'));
          return;
        }

        const objective = getObjectiveById(objectiveId);
        if (!objective) {
          next(new ApiError(404, 'OBJECTIVE_NOT_FOUND', 'The requested curriculum objective was not found.'));
          return;
        }

        const db = getAdminFirestore(env);
        // Live one-off generation shares the same daily request ledger as bulk jobs.
        // Mock/local generation remains usable without Firebase because it consumes no provider quota.
        if (!db && env.geminiApiKey && !env.geminiUseMock) {
          next(new ApiError(503, 'FIREBASE_ADMIN_NOT_CONFIGURED', 'Live AI generation requires Firestore-backed daily usage controls.'));
          return;
        }
        if (db) {
          const utcDate = new Date().toISOString().slice(0, 10);
          const usageRef = db.collection('questionGenerationUsage').doc(utcDate);
          await db.runTransaction(async (tx) => {
            const usageSnap = await tx.get(usageRef);
            const usedRequests = Number(usageSnap.data()?.usedRequests ?? 0);
            const budget = calculateGenerationBudget(usedRequests, 1);
            if (budget.reservableRequests < 1) {
              throw new ApiError(429, 'DAILY_GENERATION_LIMIT_REACHED', 'The daily AI question-generation request limit has been reached. Try again after the UTC reset.');
            }
            tx.set(usageRef, { utcDate, usedRequests: usedRequests + 1, updatedAt: new Date().toISOString() }, { merge: true });
          });
        }

        const result = await generateQuestionDraft({
          objective,
          purpose: purpose as QuestionPurpose,
          difficultyLevel,
          provider: createServerAIProvider(env),
          correlationId: (req as RequestWithMeta).requestId ?? 'question-draft',
        });

        const qualityReport = validateGeneratedDraft({ objective, draft: result.draft });
        let draftId: string | null = null;
        let reviewStatus: 'pending_review' | 'quality_failed' | 'not_persisted' = 'not_persisted';
        if (db) {
          const draftRef = db.collection('questionBankDrafts').doc();
          draftId = draftRef.id;
          reviewStatus = qualityReport.isValid ? 'pending_review' : 'quality_failed';
          await draftRef.create({
            draftId,
            objectiveId: objective.id,
            purpose: result.draft.purpose,
            draft: result.draft,
            qualityReport,
            status: reviewStatus,
            createdBy: (req as AuthenticatedRequest).serverAuth?.uid ?? 'unknown',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }
        res.status(200).json({
          ok: true,
          requestId: (req as RequestWithMeta).requestId,
          ...result,
          qualityReport,
          draftId,
          reviewStatus,
          persistence: draftId ? 'firestore' : 'unavailable',
        });
      } catch (err) {
        if (err instanceof QuestionBlueprintError) {
          next(new ApiError(422, err.code, err.message));
          return;
        }
        if (err instanceof QuestionDraftGenerationError) {
          const status = err.code === 'AI_UNAVAILABLE' ? 503 : 502;
          next(new ApiError(status, err.code, err.message));
          return;
        }
        next(err);
      }
    },
  );


  // Reviewer queue for persisted AI drafts. Quality-failed drafts remain blocked from approval.
  router.get(
    '/drafts',
    authMiddleware,
    requireVerifiedEmail,
    requireReviewer,
    async (req, res, next) => {
      try {
        const db = getAdminFirestore(env);
        if (!db) {
          next(new ApiError(503, 'FIREBASE_ADMIN_NOT_CONFIGURED', 'Persistent reviewer drafts require configured Firebase Admin Firestore.'));
          return;
        }
        const status = readStringQuery(req, 'status');
        const allowed = new Set(['pending_review', 'quality_failed', 'changes_requested', 'approved', 'rejected']);
        if (status && !allowed.has(status)) {
          next(new ApiError(400, 'INVALID_DRAFT_STATUS', 'Unsupported draft status.'));
          return;
        }
        const base = db.collection('questionBankDrafts');
        const query: Query = status
          ? base.where('status', '==', status).limit(readBoundedLimit(req))
          : base.orderBy('createdAt', 'desc').limit(readBoundedLimit(req));
        const snap = await query.get();
        const items = snap.docs.map((doc) => doc.data())
          .sort((left, right) => String(right.createdAt ?? '').localeCompare(String(left.createdAt ?? '')));
        res.status(200).json({
          ok: true,
          requestId: (req as RequestWithMeta).requestId,
          items,
        });
      } catch (err) { next(err); }
    },
  );

  // Independent reviewer decision. Approval does not publish or expose a student question.
  router.post(
    '/drafts/:draftId/review',
    authMiddleware,
    requireVerifiedEmail,
    requireReviewer,
    async (req, res, next) => {
      try {
        const draftId = req.params.draftId;
        if (!VALID_ID_RE.test(draftId)) {
          next(new ApiError(400, 'INVALID_DRAFT_ID', 'Malformed draftId.'));
          return;
        }
        const body = (req.body ?? {}) as Record<string, unknown>;
        const decision = body.decision === 'approve' || body.decision === 'request_changes' || body.decision === 'reject' ? body.decision : null;
        const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
        if (!decision || notes.length < 5 || notes.length > 2000) {
          next(new ApiError(400, 'INVALID_REVIEW_DECISION', 'A supported decision and 5–2000 characters of reviewer notes are required.'));
          return;
        }
        const db = getAdminFirestore(env);
        if (!db) {
          next(new ApiError(503, 'FIREBASE_ADMIN_NOT_CONFIGURED', 'Persistent reviewer decisions require configured Firebase Admin Firestore.'));
          return;
        }
        const auth = (req as AuthenticatedRequest).serverAuth!;
        const draftRef = db.collection('questionBankDrafts').doc(draftId);
        const eventRef = draftRef.collection('reviewEvents').doc();
        const transition = await db.runTransaction(async (tx) => {
          const snap = await tx.get(draftRef);
          if (!snap.exists) throw new ApiError(404, 'DRAFT_NOT_FOUND', 'Draft was not found.');
          const data = snap.data()!;
          if (data.qualityReport?.isValid !== true) {
            throw new ApiError(409, 'QUALITY_GATE_FAILED', 'Draft must pass deterministic quality validation before review.');
          }
          let next;
          try {
            next = applyDraftReviewDecision({
              decision,
              reviewerUid: auth.uid,
              reviewerRole: auth.role === 'admin' ? 'admin' : 'reviewer',
              notes,
              createdBy: String(data.createdBy ?? ''),
              currentStatus: data.status,
            });
          } catch (error) {
            const code = error instanceof Error ? error.message : 'DRAFT_NOT_REVIEWABLE';
            throw new ApiError(409, code, 'This draft cannot transition to the requested review state.');
          }
          tx.update(draftRef, { status: next.status, review: next, updatedAt: next.reviewedAt });
          tx.create(eventRef, { ...next, decision, draftId, reviewerUid: auth.uid });
          return next;
        });
        res.status(200).json({ ok: true, requestId: (req as RequestWithMeta).requestId, draftId, review: transition, publicationStatus: 'unpublished_draft' });
      } catch (err) { next(err); }
    },
  );


  // Immutable reviewer decision history for one persisted draft.
  router.get(
    '/drafts/:draftId/review-events',
    authMiddleware,
    requireVerifiedEmail,
    requireReviewer,
    async (req, res, next) => {
      try {
        const draftId = req.params.draftId;
        if (!VALID_ID_RE.test(draftId)) {
          next(new ApiError(400, 'INVALID_DRAFT_ID', 'Malformed draftId.'));
          return;
        }
        const db = getAdminFirestore(env);
        if (!db) {
          next(new ApiError(503, 'FIREBASE_ADMIN_NOT_CONFIGURED', 'Review history requires configured Firebase Admin Firestore.'));
          return;
        }
        const draftRef = db.collection('questionBankDrafts').doc(draftId);
        const draftSnap = await draftRef.get();
        if (!draftSnap.exists) {
          next(new ApiError(404, 'DRAFT_NOT_FOUND', 'Draft was not found.'));
          return;
        }
        const eventSnap = await draftRef.collection('reviewEvents')
          .orderBy('reviewedAt', 'desc')
          .limit(50)
          .get();
        res.status(200).json({
          ok: true,
          requestId: (req as RequestWithMeta).requestId,
          draftId,
          items: eventSnap.docs.map((doc) => ({ eventId: doc.id, ...doc.data() })),
        });
      } catch (err) { next(err); }
    },
  );

  // Phase 4B–4D: bounded bulk generation jobs. All generated records remain unpublished.
  router.post('/generation-jobs/plan', authMiddleware, requireVerifiedEmail, requireReviewer, async (req, res, next) => {
    try {
      const db = getAdminFirestore(env);
      if (!db) { next(new ApiError(503, 'FIREBASE_ADMIN_NOT_CONFIGURED', 'Bulk generation requires configured Firebase Admin Firestore.')); return; }
      const body = (req.body ?? {}) as Record<string, unknown>;
      const requestedMaxItems = body.maxItems === undefined ? BULK_GENERATION_LIMITS.maxItemsPerJob : Number(body.maxItems);
      const targetPerObjectivePurpose = body.targetPerObjectivePurpose === undefined ? 1 : Number(body.targetPerObjectivePurpose);
      if (!Number.isInteger(requestedMaxItems) || requestedMaxItems < 1 || requestedMaxItems > BULK_GENERATION_LIMITS.maxItemsPerJob ||
          !Number.isInteger(targetPerObjectivePurpose) || targetPerObjectivePurpose < 1 || targetPerObjectivePurpose > BULK_GENERATION_LIMITS.maxItemsPerObjective) {
        next(new ApiError(400, 'INVALID_GENERATION_LIMIT', 'maxItems must be 1–50 and targetPerObjectivePurpose must be 1–10 per difficulty level.')); return;
      }
      const [draftSnapshot, publishedSnapshot] = await Promise.all([
        db.collection('questionBankDrafts').get(),
        db.collection('questionBankPublic').where('publicationStatus', '==', 'published').get(),
      ]);
      const existingDraftCounts: Record<string, number> = {};
      const existingPublishedCounts: Record<string, number> = {};
      const existingReservedCounts: Record<string, number> = {};
      for (const doc of publishedSnapshot.docs) {
        const item = doc.data();
        if (item.isActive !== true || item.quarantineStatus !== 'none') continue;
        if (typeof item.objectiveId !== 'string' || typeof item.purpose !== 'string') continue;
        const mean = Number(item.difficultyMean ?? 2.5);
        const inferredDifficulty = Number.isInteger(item.difficultyLevel)
          ? Number(item.difficultyLevel)
          : Math.max(1, Math.min(10, Math.round(((mean - 1) / 3) * 9) + 1));
        const key = item.objectiveId + ':' + item.purpose + ':d' + inferredDifficulty;
        existingPublishedCounts[key] = (existingPublishedCounts[key] ?? 0) + 1;
      }
      for (const doc of draftSnapshot.docs) {
        const item = doc.data();
        if (!['pending_review', 'changes_requested', 'approved'].includes(String(item.status))) continue;
        if (typeof item.objectiveId !== 'string' || typeof item.purpose !== 'string') continue;
        const difficultyLevel = Number(item.draft?.difficultyLevel ?? item.difficultyLevel ?? 5);
        const key = item.objectiveId + ':' + item.purpose + ':d' + difficultyLevel;
        existingDraftCounts[key] = (existingDraftCounts[key] ?? 0) + 1;
      }
      const activeJobs = await db.collection('questionGenerationJobs').where('status', 'in', ['queued', 'processing']).get();
      for (const doc of activeJobs.docs) {
        const tasks = Array.isArray(doc.data().tasks) ? doc.data().tasks as Array<Record<string, unknown>> : [];
        for (const task of tasks) {
          if (!['pending', 'processing'].includes(String(task.status))) continue;
          const key = String(task.objectiveId) + ':' + String(task.purpose) + ':d' + String(task.difficultyLevel ?? 5);
          existingReservedCounts[key] = (existingReservedCounts[key] ?? 0) + 1;
        }
      }
      const utcDate = new Date().toISOString().slice(0, 10);
      const usageRef = db.collection('questionGenerationUsage').doc(utcDate);
      const jobRef = db.collection('questionGenerationJobs').doc();
      const auth = (req as AuthenticatedRequest).serverAuth!;
      const createdAt = new Date().toISOString();
      const plan = await db.runTransaction(async (tx) => {
        const usageSnap = await tx.get(usageRef);
        const usedRequests = Number(usageSnap.data()?.usedRequests ?? 0);
        const budget = calculateGenerationBudget(usedRequests, requestedMaxItems);
        const dailyRemaining = budget.remainingRequests;
        const built = buildBulkGenerationPlan({
          objectives: CURRICULUM_OBJECTIVES, existingDraftCounts, existingPublishedCounts, existingReservedCounts, targetPerObjectivePurpose,
          requestedMaxItems, dailyRemaining, createdAt,
        });
        if (built.tasks.length === 0) return built;
        tx.create(jobRef, {
          jobId: jobRef.id, status: 'queued', createdBy: auth.uid, createdAt, updatedAt: createdAt,
          totalItems: built.tasks.length, completedItems: 0, failedItems: 0,
          reservedRequests: built.tasks.length, limits: built.limits, coverageSummary: {
            cells: built.coverage.length,
            met: built.coverage.filter((cell) => cell.existingItems >= cell.targetDrafts).length,
            gaps: built.coverage.filter((cell) => cell.existingItems < cell.targetDrafts).length,
          },
          skippedObjectives: built.skippedObjectives,
          tasks: built.tasks.map((task) => ({ ...task, status: 'pending', attempts: 0 })),
          publicationStatus: 'unpublished_draft',
        });
        tx.set(usageRef, { utcDate, usedRequests: usedRequests + built.tasks.length, updatedAt: createdAt }, { merge: true });
        return built;
      });
      res.status(200).json({
        ok: true, requestId: (req as RequestWithMeta).requestId,
        jobId: plan.tasks.length ? jobRef.id : null, plan,
        costControls: {
          maxItemsPerJob: BULK_GENERATION_LIMITS.maxItemsPerJob,
          maxItemsPerUtcDay: BULK_GENERATION_LIMITS.maxItemsPerUtcDay,
          maxItemsPerObjectivePurposeDifficulty: BULK_GENERATION_LIMITS.maxItemsPerObjective,
          reservedRequests: plan.tasks.length, utcDate,
        },
      });
    } catch (err) { next(err); }
  });

  router.get('/generation-jobs', authMiddleware, requireVerifiedEmail, requireReviewer, async (req, res, next) => {
    try {
      const db = getAdminFirestore(env);
      if (!db) { next(new ApiError(503, 'FIREBASE_ADMIN_NOT_CONFIGURED', 'Bulk generation job history requires configured Firebase Admin Firestore.')); return; }
      const snapshot = await db.collection('questionGenerationJobs').orderBy('createdAt', 'desc').limit(20).get();
      const utcDate = new Date().toISOString().slice(0, 10);
      const usage = await db.collection('questionGenerationUsage').doc(utcDate).get();
      const usedRequests = Number(usage.data()?.usedRequests ?? 0);
      res.status(200).json({
        ok: true, requestId: (req as RequestWithMeta).requestId,
        items: snapshot.docs.map((doc) => doc.data()),
        dailyLimit: BULK_GENERATION_LIMITS.maxItemsPerUtcDay,
        dailyUsage: { utcDate, ...calculateGenerationBudget(usedRequests, 0) },
      });
    } catch (err) { next(err); }
  });

  router.post('/generation-jobs/:jobId/process', authMiddleware, requireVerifiedEmail, requireReviewer, async (req, res, next) => {
    try {
      const db = getAdminFirestore(env);
      if (!db) { next(new ApiError(503, 'FIREBASE_ADMIN_NOT_CONFIGURED', 'Bulk generation execution requires configured Firebase Admin Firestore.')); return; }
      const jobId = req.params.jobId;
      if (!VALID_ID_RE.test(jobId)) { next(new ApiError(400, 'INVALID_JOB_ID', 'Malformed generation job ID.')); return; }
      const body = (req.body ?? {}) as Record<string, unknown>;
      const maxItems = body.maxItems === undefined ? BULK_GENERATION_WORKER_LIMITS.maxItemsPerRequest : Number(body.maxItems);
      if (!Number.isInteger(maxItems) || maxItems < 1 || maxItems > BULK_GENERATION_WORKER_LIMITS.maxItemsPerRequest) {
        next(new ApiError(400, 'INVALID_PROCESS_LIMIT', 'Each processing request is limited to 1–' + BULK_GENERATION_WORKER_LIMITS.maxItemsPerRequest + ' items.')); return;
      }
      const jobRef = db.collection('questionGenerationJobs').doc(jobId);
      const workerId = (req as AuthenticatedRequest).serverAuth!.uid;
      const processed: Array<{ taskId: string; status: string; draftId?: string; errorCode?: string }> = [];
      const claimTask = async () => db.runTransaction(async (tx) => {
        const snap = await tx.get(jobRef);
        if (!snap.exists) throw new ApiError(404, 'GENERATION_JOB_NOT_FOUND', 'Generation job was not found.');
        const data = snap.data()!;
        if (!['queued', 'processing'].includes(String(data.status))) return null;
        const tasks = Array.isArray(data.tasks) ? [...data.tasks] as Array<Record<string, unknown>> : [];
        const nowMs = Date.now();
        const index = findClaimableBulkTaskIndex(tasks as unknown as LeasedBulkTask[], nowMs);
        if (index < 0) return null;
        const claimed: Record<string, unknown> = {
          ...tasks[index], status: 'processing', leaseOwner: workerId,
          leaseExpiresAt: new Date(nowMs + BULK_GENERATION_WORKER_LIMITS.leaseDurationMs).toISOString(),
          attempts: Number(tasks[index].attempts ?? 0) + 1,
        };
        tasks[index] = claimed;
        tx.update(jobRef, { status: 'processing', tasks, startedAt: data.startedAt ?? new Date().toISOString(), updatedAt: new Date().toISOString() });
        return claimed;
      });

      for (let count = 0; count < maxItems; count += 1) {
        const task = await claimTask();
        if (!task) break;
        const taskId = String(task.taskId);
        const objectiveId = String(task.objectiveId);
        const purpose = String(task.purpose) as QuestionPurpose;
        const difficultyLevel = Number(task.difficultyLevel ?? 5);
        const objective = getObjectiveById(objectiveId);
        const draftId = 'bulk_' + jobId + '_' + taskId;
        const draftRef = db.collection('questionBankDrafts').doc(draftId);
        try {
          if (!objective) throw new Error('OBJECTIVE_NOT_FOUND');
          const result = await generateQuestionDraft({
            objective, purpose, difficultyLevel, provider: createServerAIProvider(env),
            correlationId: 'bulk:' + jobId + ':' + taskId,
          });
          const qualityReport = validateGeneratedDraft({ objective, draft: result.draft });
          await db.runTransaction(async (tx) => {
            const jobSnap = await tx.get(jobRef);
            const existingDraftSnap = await tx.get(draftRef);
            if (!jobSnap.exists) throw new ApiError(404, 'GENERATION_JOB_NOT_FOUND', 'Generation job was not found.');
            const data = jobSnap.data()!;
            const tasks = Array.isArray(data.tasks) ? [...data.tasks] as Array<Record<string, unknown>> : [];
            const index = tasks.findIndex((item) => item.taskId === taskId);
            if (index < 0) throw new ApiError(409, 'GENERATION_TASK_MISSING', 'Generation task is no longer present.');
            if (!mayFinalizeBulkTask(tasks[index] as unknown as LeasedBulkTask, workerId)) return;
            if (!existingDraftSnap.exists) {
              tx.create(draftRef, {
                draftId, objectiveId, purpose, draft: result.draft, qualityReport,
                status: qualityReport.isValid ? 'pending_review' : 'quality_failed',
                createdBy: String(data.createdBy ?? workerId), generatedBy: workerId,
                generationJobId: jobId, generationTaskId: taskId,
                generation: {
                  providerId: result.providerId, model: result.model,
                  latencyMs: result.latencyMs, blueprintVersion: result.blueprintVersion,
                },
                createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
              });
            }
            tasks[index] = {
              ...tasks[index], status: 'completed', draftId,
              qualityStatus: qualityReport.isValid ? 'passed' : 'failed',
              leaseOwner: null, leaseExpiresAt: null,
            };
            const progress = summarizeBulkTaskProgress(tasks as Array<{ status?: string }>);
            const completedItems = progress.completedItems;
            const failedItems = progress.failedItems;
            const allTerminal = progress.allTerminal;
            const status = allTerminal
              ? transitionBulkGenerationJob({ currentStatus: 'processing', action: 'complete', completedItems, failedItems, totalItems: tasks.length })
              : 'processing';
            tx.update(jobRef, {
              tasks, completedItems, failedItems, status, updatedAt: new Date().toISOString(),
              ...(allTerminal ? { completedAt: new Date().toISOString() } : {}),
            });
          });
          processed.push({ taskId, status: 'completed', draftId });
        } catch (error) {
          const errorCode = error instanceof QuestionDraftGenerationError ? error.code : 'GENERATION_FAILED';
          await db.runTransaction(async (tx) => {
            const jobSnap = await tx.get(jobRef);
            if (!jobSnap.exists) return;
            const data = jobSnap.data()!;
            const tasks = Array.isArray(data.tasks) ? [...data.tasks] as Array<Record<string, unknown>> : [];
            const index = tasks.findIndex((item) => item.taskId === taskId);
            if (index < 0 || tasks[index].status !== 'processing' || tasks[index].leaseOwner !== workerId) return;
            tasks[index] = { ...tasks[index], status: 'failed', errorCode, leaseOwner: null, leaseExpiresAt: null };
            const progress = summarizeBulkTaskProgress(tasks as Array<{ status?: string }>);
            const completedItems = progress.completedItems;
            const failedItems = progress.failedItems;
            const allTerminal = progress.allTerminal;
            const status = allTerminal
              ? transitionBulkGenerationJob({ currentStatus: 'processing', action: 'complete', completedItems, failedItems, totalItems: tasks.length })
              : 'processing';
            tx.update(jobRef, {
              tasks, completedItems, failedItems, status, updatedAt: new Date().toISOString(),
              ...(allTerminal ? { completedAt: new Date().toISOString() } : {}),
            });
          });
          processed.push({ taskId, status: 'failed', errorCode });
        }
      }
      const finalJob = await jobRef.get();
      res.status(200).json({
        ok: true, requestId: (req as RequestWithMeta).requestId, processed,
        job: finalJob.exists ? finalJob.data() : null,
        workerMode: 'authenticated_bounded_worker',
        note: 'At most five items are processed per request. Scheduled Cloud Tasks/worker deployment remains a separate infrastructure step.',
      });
    } catch (err) { next(err); }
  });

  // Student-safe paginated public questions query.
  router.get('/public', optionalAuthMiddleware, async (req, res, next) => {
    try {
      const reviewerAllowed = isVerifiedReviewer(req);
      const requestedIncludeUnpublished = readBooleanQuery(req, 'includeUnpublished') ?? false;
      const requestedPubStatus = readEnumQuery(
        req,
        'publicationStatus',
        VALID_PUBLICATION_STATUSES,
      );

      if (
        !reviewerAllowed &&
        (requestedIncludeUnpublished ||
          (requestedPubStatus && requestedPubStatus !== 'published'))
      ) {
        next(
          new ApiError(
            403,
            'FORBIDDEN',
            'Unpublished question bank items are restricted to verified reviewers.',
          ),
        );
        return;
      }

      const filter: QuestionBankQueryFilter = {
        cohort: readEnumQuery(req, 'cohort', VALID_COHORTS),
        level: readEnumQuery(req, 'level', VALID_LEVELS),
        pathway: readEnumQuery(req, 'pathway', VALID_PATHWAYS),
        officialTopicId: readStringQuery(req, 'officialTopicId'),
        microTopicId: readStringQuery(req, 'microTopicId'),
        topic: readStringQuery(req, 'topic'),
        objectiveId: readStringQuery(req, 'objectiveId'),
        purpose: readEnumQuery(req, 'purpose', VALID_PURPOSES),
        format: readEnumQuery(req, 'format', VALID_FORMATS),
        difficultyBand: readEnumQuery(req, 'difficultyBand', VALID_DIFFICULTY_BANDS),
        publicationStatus: requestedPubStatus,
        approvalStatus: readEnumQuery(req, 'approvalStatus', VALID_APPROVAL_STATUSES),
        includeUnpublished: requestedIncludeUnpublished,
        limit: readBoundedLimit(req),
        cursor: readStringQuery(req, 'cursor') ?? null,
      };

      if (env.isProduction && (filter.level === 'P6' || filter.cohort === 'P6_Standard' ||
          filter.cohort === 'P6_Foundation' || (filter.objectiveId &&
          [...getP6ReviewCatalog().values()].some((t) => t.objective.id === filter.objectiveId)))) {
        const result = await queryReleasedP6(managedStore(), filter);
        res.json({ ok: true, ...result, items: result.items.map(toStudentDeliveryQuestion) });
        return;
      }
      const result = await repository.queryPublicQuestions(filter, reviewerAllowed);
      if (env.isProduction) result.items = result.items.filter((q) => q.level !== 'P6');
      res.status(200).json({
        ok: true,
        requestId: (req as RequestWithMeta).requestId,
        ...result,
        items: result.items.map(toStudentDeliveryQuestion),
      });
    } catch (err) {
      next(err);
    }
  });

  // Student-safe single public question lookup.
  router.get('/public/:questionId', optionalAuthMiddleware, async (req, res, next) => {
    try {
      const questionId = req.params.questionId;
      if (!VALID_ID_RE.test(questionId)) {
        next(new ApiError(400, 'INVALID_QUESTION_ID', 'Malformed questionId parameter.'));
        return;
      }
      const reviewerAllowed = isVerifiedReviewer(req);
      if (env.isProduction && findManagedQuestion(questionId)) {
        const bundle = await getReleasedP6Question(managedStore(), questionId);
        if (!bundle) throw new ApiError(404, 'QUESTION_NOT_FOUND', 'Question is not released.');
        res.json({ ok: true, source: 'static_fallback', question: toStudentDeliveryQuestion(bundle.publicRecord) });
        return;
      }
      const found = await repository.getPublicQuestionById(questionId, reviewerAllowed);
      if (env.isProduction && found.item?.level === 'P6') throw new ApiError(404, 'QUESTION_NOT_FOUND', 'Question is not released.');
      if (!found.item) {
        next(new ApiError(404, 'QUESTION_NOT_FOUND', 'Public question record was not found.'));
        return;
      }
      res.status(200).json({
        ok: true,
        requestId: (req as RequestWithMeta).requestId,
        source: found.source,
        question: toStudentDeliveryQuestion(found.item),
      });
    } catch (err) {
      next(err);
    }
  });

  // Select P6 practice using server-only authored calibration. No numeric level
  // or confidential evaluator is included in the returned question.
  router.post('/select-p6', async (req, res, next) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const objectiveId = typeof body.objectiveId === 'string' ? body.objectiveId : '';
      const pathway = body.pathway;
      const targetLevel = body.targetLevel;
      const purpose = body.purpose;
      const stringList = (value: unknown): string[] | null =>
        Array.isArray(value) && value.length <= 100 && value.every((item) =>
          typeof item === 'string' && item.length <= 128) ? value : null;
      const exposedQuestionIds = stringList(body.exposedQuestionIds ?? []);
      const recentVariantFamilies = stringList(body.recentVariantFamilies ?? []);
      const recentFormats = stringList(body.recentFormats ?? []);
      if (!VALID_ID_RE.test(objectiveId) || body.level !== 'P6' ||
          (pathway !== 'Standard' && pathway !== 'Foundation') ||
          !Number.isInteger(targetLevel) || Number(targetLevel) < 1 || Number(targetLevel) > 10 ||
          (purpose !== undefined && !VALID_PURPOSES.has(purpose as QuestionPurpose)) ||
          !exposedQuestionIds || !recentVariantFamilies || !recentFormats) {
        next(new ApiError(400, 'INVALID_SELECTION_REQUEST', 'Invalid P6 selection request.'));
        return;
      }
      if (env.isProduction) {
        const selected = await selectReleasedP6(managedStore(), {
          objectiveId, pathway, targetLevel: Number(targetLevel), purpose: purpose as QuestionPurpose | undefined,
          exposedQuestionIds, recentVariantFamilies, recentFormats, allowPurposeFallback: body.allowPurposeFallback === true,
        });
        res.json({ ok: true, question: selected ? toStudentDeliveryQuestion(selected) : null, source: selected ? 'static_fallback' : null });
        return;
      }
      const selected = await selectCalibratedP6Question({
        objectiveId, level: 'P6', pathway, targetLevel: Number(targetLevel),
        purpose: purpose as QuestionPurpose | undefined, exposedQuestionIds, recentVariantFamilies,
        recentFormats, allowPurposeFallback: body.allowPurposeFallback === true,
      }, repository);
      res.json({
        ok: true, question: selected ? toStudentDeliveryQuestion(selected.question) : null,
        source: selected?.source ?? null,
      });
    } catch (err) { next(err); }
  });

  // Authenticated deterministic evaluation for published, student-safe questions only.
  // Answer keys remain server-side; verified identity is required before answer checking.
  router.post('/evaluate', authMiddleware, requireVerifiedEmail, async (req, res, next) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const questionId = typeof body.questionId === 'string' ? body.questionId.trim() : '';
      const rawInput = typeof body.rawInput === 'string' ? body.rawInput : '';
      const isSkipped = Boolean(body.isSkipped);
      const misconceptionCodesToRecheck = Array.isArray(body.misconceptionCodesToRecheck)
        ? body.misconceptionCodesToRecheck
            .slice(0, 8)
            .map((code) => typeof code === 'string' && code.length <= 128 ? code : '')
        : [];

      if (!VALID_ID_RE.test(questionId)) {
        next(new ApiError(400, 'INVALID_QUESTION_ID', 'Malformed questionId in evaluation request.'));
        return;
      }

      if (rawInput.length > 160) {
        next(new ApiError(400, 'INVALID_INPUT', 'Answer input exceeds maximum allowed length.'));
        return;
      }

      const reviewerAllowed = isVerifiedReviewer(req);
      if (env.isProduction) {
        if (findManagedQuestion(questionId)) {
          const evaluation = await evaluateReleasedP6(managedStore(), questionId, rawInput, isSkipped);
          if (!evaluation) throw new ApiError(404, 'QUESTION_NOT_FOUND', 'Question is not released.');
          res.json({ ok: true, evaluatedAt: new Date().toISOString(), ...evaluation });
          return;
        }
        const found = await repository.getPublicQuestionById(questionId, false);
        if (found.item?.level === 'P6') throw new ApiError(404, 'QUESTION_NOT_FOUND', 'Question is not released.');
      }
      const evaluation = await repository.evaluateQuestionSubmission({
        questionId,
        rawInput,
        isSkipped,
        misconceptionCodesToRecheck,
        allowUnpublished: reviewerAllowed,
      });

      if (!evaluation) {
        next(new ApiError(404, 'QUESTION_NOT_FOUND', 'Eligible question record was not found.'));
        return;
      }

      res.status(200).json({
        ok: true,
        requestId: (req as RequestWithMeta).requestId,
        evaluatedAt: new Date().toISOString(),
        ...evaluation,
      });
    } catch (err) {
      next(err);
    }
  });

  // Worked examples catalog kept separate from question counts.
  router.get('/worked-examples', authMiddleware, async (req, res, next) => {
    try {
      const reviewerAllowed = isVerifiedReviewer(req);
      const requestedIncludeUnpublished = readBooleanQuery(req, 'includeUnpublished') ?? false;
      if (!reviewerAllowed && requestedIncludeUnpublished) {
        next(
          new ApiError(
            403,
            'FORBIDDEN',
            'Unpublished worked examples are restricted to verified reviewers.',
          ),
        );
        return;
      }

      const result = await repository.queryWorkedExamples(
        {
          cohort: readEnumQuery(req, 'cohort', VALID_COHORTS),
          objectiveId: readStringQuery(req, 'objectiveId'),
          includeUnpublished: requestedIncludeUnpublished,
          limit: readBoundedLimit(req),
          cursor: readStringQuery(req, 'cursor') ?? null,
        },
        reviewerAllowed,
      );

      if (env.isProduction) result.items = result.items.filter((item) => item.level !== 'P6');
      res.status(200).json({
        ok: true,
        requestId: (req as RequestWithMeta).requestId,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  });

  // Confidential question details (answers, evaluator specs, L4, validation, versions) — Reviewer/Admin only.
  router.get(
    '/confidential/:questionId',
    authMiddleware,
    requireVerifiedEmail,
    requireReviewer,
    async (req, res, next) => {
      try {
        const questionId = req.params.questionId;
        if (!VALID_ID_RE.test(questionId)) {
          next(new ApiError(400, 'INVALID_QUESTION_ID', 'Malformed questionId parameter.'));
          return;
        }
        const detail = await repository.getConfidentialQuestionDetail(questionId);
        if (detail.source === 'unavailable') {
          next(
            new ApiError(
              503,
              'FIREBASE_ADMIN_NOT_CONFIGURED',
              'Confidential question bank requires configured Firebase Admin Firestore.',
            ),
          );
          return;
        }
        if (!detail.confidentialRecord) {
          next(
            new ApiError(404, 'QUESTION_NOT_FOUND', 'Confidential question record was not found.'),
          );
          return;
        }
        res.status(200).json({
          ok: true,
          requestId: (req as RequestWithMeta).requestId,
          ...detail,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  // Validation diagnostics — Reviewer/Admin only.
  router.get(
    '/validation',
    authMiddleware,
    requireVerifiedEmail,
    requireReviewer,
    async (req, res, next) => {
      try {
        const result = await repository.queryValidationRecords({
          onlyInvalid: readBooleanQuery(req, 'onlyInvalid'),
          onlyWarnings: readBooleanQuery(req, 'onlyWarnings'),
          limit: readBoundedLimit(req),
          cursor: readStringQuery(req, 'cursor') ?? null,
        });
        if (!result) {
          next(
            new ApiError(
              503,
              'FIREBASE_ADMIN_NOT_CONFIGURED',
              'Question bank validation store requires configured Firebase Admin Firestore.',
            ),
          );
          return;
        }
        res.status(200).json({
          ok: true,
          requestId: (req as RequestWithMeta).requestId,
          ...result,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  // Latest persisted migration reports — Reviewer/Admin only.
  router.get(
    '/migrations/latest',
    authMiddleware,
    requireVerifiedEmail,
    requireReviewer,
    async (req, res, next) => {
      try {
        const reports = await repository.listLatestMigrationReports(readBoundedLimit(req));
        if (!reports) {
          next(
            new ApiError(
              503,
              'FIREBASE_ADMIN_NOT_CONFIGURED',
              'Migration reports require configured Firebase Admin Firestore.',
            ),
          );
          return;
        }
        res.status(200).json({
          ok: true,
          requestId: (req as RequestWithMeta).requestId,
          reports,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  // Dry-run migration audit — Reviewer/Admin only, writes nothing.
  router.post(
    '/migration/dry-run',
    authMiddleware,
    requireVerifiedEmail,
    requireReviewer,
    async (req, res, next) => {
      try {
        const { report } = await runQuestionBankMigration({
          dryRun: true,
          env,
          store: options.store,
        });
        res.status(200).json({
          ok: true,
          requestId: (req as RequestWithMeta).requestId,
          report,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  // Execute idempotent migration — Verified Admin only, fails closed if Admin Firestore unavailable.
  router.post(
    '/migration/execute',
    authMiddleware,
    requireVerifiedEmail,
    requireAdmin,
    async (req, res, next) => {
      try {
        const { report } = await runQuestionBankMigration({
          dryRun: false,
          env,
          store: options.store,
        });
        res.status(200).json({
          ok: true,
          requestId: (req as RequestWithMeta).requestId,
          report,
        });
      } catch (err) {
        if (err instanceof FirebaseAdminNotConfiguredError) {
          next(new ApiError(503, 'FIREBASE_ADMIN_NOT_CONFIGURED', err.message));
          return;
        }
        next(err);
      }
    },
  );

  // Phase 1.1 publication safety & data quality audit summary — Reviewer/Admin only.
  router.get(
    '/audit/summary',
    authMiddleware,
    requireVerifiedEmail,
    requireReviewer,
    (_req, res) => {
      const { report } = prepareQuestionBankMigrationData({
        targetFirebaseProjectId: env.firebaseProjectId,
        targetFirestoreDatabaseId: env.firebaseDatabaseId,
      });
      res.status(200).json({
        ok: true,
        auditPhase: '1.1',
        counts: report.counts,
        byQuarantineStatus: report.byQuarantineStatus,
        hintAuditSummary: report.hintAuditSummary,
        hintLeakDecisions: HINT_LEAK_AUDIT_DECISIONS,
        placeholderHintReviews: PLACEHOLDER_HINT_AUDIT_ENTRIES,
        nearDuplicateDecisions: NEAR_DUPLICATE_AUDIT_DECISIONS,
        flaggedLegacyRecords: report.flaggedLegacyRecords,
        duplicateSourceItemIds: report.duplicateSourceItemIds,
      });
    },
  );

  return router;
}
