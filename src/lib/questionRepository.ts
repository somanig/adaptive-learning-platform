import { CURRICULUM_OBJECTIVES, getObjectiveById } from '../data/curriculum';
import type {
  AIProvenanceRecord,
  CohortKey,
  DifficultyVector,
  GradeLevel,
  HintLevel,
  LearningObjective,
  MathStrand,
  ObjectiveProgressRecord,
  Pathway,
  PracticeItem,
  SlpDimension,
} from '../types/domain';
import {
  DIFFICULTY_VECTOR_VERSION,
  type DifficultyBand,
  type InstructionalApproachTag,
  type PaginatedQuestionBankResult,
  type PublicAnswerOption,
  type PublicHintSequence,
  type PublicQuestionRecord,
  type QuestionBankQueryFilter,
  type QuestionFormat,
  type QuestionPurpose,
  type StudentDeliveredQuestion,
} from '../types/questionBank';
import { defaultMockAdapter } from './aiTutor';
import {
  QUARANTINED_QUESTION_IDS,
  getStaticFallbackPublicRecords,
  isQuestionEligibleForStudentDelivery,
  toCohortKey,
} from './questionBankPolicy';
import { createQuestionBankClientAdapter } from './questionBankClientAdapter';

export type { StudentDeliveredQuestion };

export const REPO_MAX_PAGE_LIMIT = 50;

const PRACTICE_PURPOSES: readonly QuestionPurpose[] = [
  'guided_practice',
  'independent_check',
  'transfer',
  'retention_check',
];

export interface StudentQuestionRetrievalQuery {
  cohort?: CohortKey;
  level?: GradeLevel;
  pathway?: Pathway;
  officialTopicId?: string;
  microTopicId?: string;
  topic?: string;
  objectiveId?: string;
  prerequisiteOfObjectiveId?: string;
  purpose?: QuestionPurpose;
  purposes?: QuestionPurpose[];
  format?: QuestionFormat;
  difficultyBand?: DifficultyBand;
  excludeQuestionIds?: string[];
  excludeVariantFamilyIds?: string[];
  limit?: number;
  cursor?: string | null;
}

export interface ObjectivePoolCoverage {
  objectiveId: string;
  totalPublished: number;
  byPurpose: Record<QuestionPurpose, number>;
  hasAnyPublished: boolean;
  hasGuided: boolean;
  hasIndependent: boolean;
  hasTransfer: boolean;
  hasRetention: boolean;
  questions: StudentDeliveredQuestion[];
}

export interface ContextSelectionParams {
  level: GradeLevel;
  pathway: Pathway;
  objectiveId: string;
  desiredPurpose?: QuestionPurpose;
  allowPurposeFallback?: boolean;
  progress?: ObjectiveProgressRecord;
  preferredDifficultyBand?: DifficultyBand;
  /** Internal selection target, never rendered in the student question. */
  preferredDifficultyLevel?: number;
  exposedQuestionIds?: string[];
  recentVariantFamilies?: string[];
  recentFormats?: QuestionFormat[];
}

export interface ContextSelectionResult {
  question: StudentDeliveredQuestion | null;
  poolCoverage: ObjectivePoolCoverage;
  usedFallbackPurpose: boolean;
  insufficientPoolReason?: string;
}

export interface DiagnosticSelectionParams {
  level: GradeLevel;
  pathway: Pathway;
  progressMap: Record<string, ObjectiveProgressRecord>;
  maxBroad?: number;
  exposedQuestionIds?: string[];
  recentVariantFamilies?: string[];
}

export interface DiagnosticDeliveredTask {
  objective: LearningObjective;
  question: StudentDeliveredQuestion;
  stage: 'broad' | 'targeted';
}

export type EvaluationUnavailableReason =
  | 'question_not_eligible'
  | 'auth_required'
  | 'endpoint_unavailable'
  | 'question_not_found';

export interface StudentAnswerEvaluationOutput {
  outcome: 'correct' | 'incorrect' | 'skipped' | 'invalid_format' | 'partial' | 'unavailable';
  verified: boolean;
  unavailableReason?: EvaluationUnavailableReason;
  score: number;
  normalizedValue: string;
  feedback: string;
  misconceptionCode: string;
  /** Opaque indexes into the learner's supplied hypothesis candidates. */
  resolvedMisconceptionIndexes?: number[];
  tutorNote: string;
  workingSummary: string;
  keyTakeaway: string;
  correctOptionId: string | null;
  evaluatorVersion: string;
  source: 'firestore' | 'injected_store' | 'static_fallback' | 'unavailable';
}

export interface QuestionBankClientAdapter {
  managedP6?: boolean;
  selectCalibratedP6?(params: {
    objectiveId: string; level: GradeLevel; pathway: Pathway; purpose?: QuestionPurpose;
    targetLevel: number; exposedQuestionIds: string[]; recentVariantFamilies: string[];
    recentFormats: QuestionFormat[]; allowPurposeFallback: boolean;
  }): Promise<{ question: PublicQuestionRecord; source: 'firestore' | 'injected_store' | 'static_fallback' } | null>;
  queryPublic(
    filter: QuestionBankQueryFilter,
  ): Promise<PaginatedQuestionBankResult<PublicQuestionRecord>>;
  evaluateAnswer?(params: {
    questionId: string;
    rawInput: string;
    isSkipped: boolean;
    misconceptionCodesToRecheck?: string[];
  }): Promise<StudentAnswerEvaluationOutput | null>;
}

/**
 * Converts a verified public record into a stripped student-facing DTO.
 * Throws if accidentally handed an ineligible / quarantined record.
 */
export function toStudentDeliveredQuestion(
  record: PublicQuestionRecord,
  source: 'firestore' | 'injected_store' | 'static_fallback',
  deliveredAt = new Date().toISOString(),
): StudentDeliveredQuestion {
  if (!isQuestionEligibleForStudentDelivery(record)) {
    throw new Error(`QUESTION_NOT_ELIGIBLE_FOR_STUDENT_DELIVERY:${record.questionId}`);
  }

  return {
    questionId: record.questionId,
    legacyItemId: record.legacyItemId,
    taskVersionId: record.taskVersionId,
    variantFamilyId: record.variantFamilyId,
    questionVersion: record.version,
    objectiveId: record.objectiveId,
    objectiveCode: record.objectiveCode,
    objectiveTitle: record.objectiveTitle,
    officialTopicId: record.officialTopicId,
    microTopicId: record.microTopicId ?? null,
    cohort: record.cohort,
    subject: record.subject,
    level: record.level,
    pathway: record.pathway,
    strand: record.strand,
    topic: record.topic,
    subtopic: record.subtopic,
    stem: record.stem,
    contextLabel: record.contextLabel,
    format: record.format,
    optionsPublic: record.optionsPublic.map((o) => ({ id: o.id, label: o.label })),
    unitLabel: record.unitLabel ?? null,
    inputPlaceholder: record.inputPlaceholder ?? null,
    hintsSafe: {
      L0: record.hintsSafe.L0,
      L1: record.hintsSafe.L1,
      L2: record.hintsSafe.L2,
      L3: record.hintsSafe.L3,
    },
    difficulty: { ...record.difficulty },
    difficultyVersion: record.difficultyVersion,
    difficultyBand: record.difficultyBand,
    studentDifficultyBand: record.difficultyBand === 'foundational' ? 'Basic' : record.difficultyBand === 'standard' ? 'Medium' : 'Expert',
    difficultyMean: record.difficultyMean,
    purpose: record.purpose,
    instructionalApproaches: [...record.instructionalApproaches],
    slpDimensions: [...record.slpDimensions],
    isTransferVariant: Boolean(record.isTransferVariant),
    isRetentionVariant: Boolean(record.isRetentionVariant),
    source,
    deliveredAt,
  };
}

/**
 * Maps a StudentDeliveredQuestion to an execution shell without leaking confidential
 * answer keys or L4 hints when recording 6-layer SLP evidence bundles.
 */
export function toEvidencePracticeItemShell(
  q: StudentDeliveredQuestion,
  evaluatorVersion = 'qbank-server-eval-v1',
): PracticeItem {
  return {
    id: q.legacyItemId || q.questionId,
    microTopicId: q.microTopicId ?? undefined,
    taskVersionId: q.taskVersionId,
    variantFamilyId: q.variantFamilyId,
    purpose: q.purpose,
    interactionType: q.format,
    prompt: q.stem,
    contextLabel: q.contextLabel,
    inputPlaceholder: q.inputPlaceholder ?? undefined,
    unitLabel: q.unitLabel ?? undefined,
    options: [],
    hints: [q.hintsSafe.L0, q.hintsSafe.L1, q.hintsSafe.L2],
    hintLadder: {
      L0: q.hintsSafe.L0,
      L1: q.hintsSafe.L1,
      L2: q.hintsSafe.L2,
      L3: q.hintsSafe.L3,
      L4: '',
    },
    evaluator: {
      evaluatorId: `eval_${q.questionId}`,
      evaluatorVersion,
      evaluatorType:
        q.format === 'single_choice'
          ? 'exact_choice'
          : q.format === 'fraction_input'
            ? 'deterministic_fraction'
            : 'deterministic_numeric',
      canonicalAnswer: '',
    },
    difficulty: { ...q.difficulty },
    slpDimensions: [...q.slpDimensions],
    solutionSummary: '',
    keyTakeaway: '',
    isTransferVariant: q.isTransferVariant,
    isRetentionVariant: q.isRetentionVariant,
  };
}

export function inferTargetDifficultyBand(progress?: ObjectiveProgressRecord): DifficultyBand {
  if (!progress || progress.status === 'not_assessed' || progress.status === 'evidence_gathering') {
    return 'foundational';
  }
  if (
    progress.misconceptionTags.length > 0 ||
    progress.status === 'refresh_needed' ||
    progress.status === 'in_progress'
  ) {
    return 'foundational';
  }
  if (
    (progress.status === 'approaching_independent' ||
      progress.status === 'demonstrated_independently' ||
      progress.status === 'retention_check_due') &&
    progress.independentCorrect >= 1 &&
    progress.hintsUsed === 0
  ) {
    return progress.transferTotal > 0 || progress.independentCorrect >= 2 ? 'stretch' : 'standard';
  }
  return 'standard';
}

function difficultyDistance(a: DifficultyBand, b: DifficultyBand): number {
  const rank: Record<DifficultyBand, number> = {
    foundational: 0,
    standard: 1,
    stretch: 2,
  };
  return Math.abs(rank[a] - rank[b]);
}

function resolveFilterCohort(query: StudentQuestionRetrievalQuery): CohortKey | undefined {
  if (query.cohort) return query.cohort;
  if (query.level && query.pathway) return toCohortKey(query.level, query.pathway);
  return undefined;
}

function matchesStudentQuery(
  rec: PublicQuestionRecord,
  query: StudentQuestionRetrievalQuery,
  allowedObjectiveIds: Set<string> | null,
): boolean {
  if (!isQuestionEligibleForStudentDelivery(rec)) return false;

  const effectiveCohort = resolveFilterCohort(query);
  if (effectiveCohort && rec.cohort !== effectiveCohort) return false;
  if (query.level && rec.level !== query.level) return false;
  if (query.pathway && rec.pathway !== query.pathway) return false;
  if (query.officialTopicId && rec.officialTopicId !== query.officialTopicId) return false;
  if (query.microTopicId && rec.microTopicId !== query.microTopicId) return false;
  if (query.topic && rec.topic !== query.topic) return false;
  if (query.objectiveId && rec.objectiveId !== query.objectiveId) return false;
  if (allowedObjectiveIds && !allowedObjectiveIds.has(rec.objectiveId)) return false;
  if (query.purpose && rec.purpose !== query.purpose) return false;
  if (query.purposes && query.purposes.length > 0 && !query.purposes.includes(rec.purpose)) {
    return false;
  }
  if (query.format && rec.format !== query.format) return false;
  if (query.difficultyBand && rec.difficultyBand !== query.difficultyBand) return false;
  if (
    query.excludeQuestionIds &&
    (query.excludeQuestionIds.includes(rec.questionId) ||
      query.excludeQuestionIds.includes(rec.legacyItemId))
  ) {
    return false;
  }
  if (
    query.excludeVariantFamilyIds &&
    query.excludeVariantFamilyIds.includes(rec.variantFamilyId)
  ) {
    return false;
  }
  return true;
}

function computePoolCoverage(
  objectiveId: string,
  delivered: StudentDeliveredQuestion[],
): ObjectivePoolCoverage {
  const byPurpose: Record<QuestionPurpose, number> = {
    diagnostic_broad: 0,
    diagnostic_targeted: 0,
    teaching: 0,
    guided_practice: 0,
    independent_check: 0,
    transfer: 0,
    retention_check: 0,
  };
  for (const q of delivered) {
    byPurpose[q.purpose] = (byPurpose[q.purpose] ?? 0) + 1;
  }
  return {
    objectiveId,
    totalPublished: delivered.length,
    byPurpose,
    hasAnyPublished: delivered.length > 0,
    hasGuided: byPurpose.guided_practice > 0,
    hasIndependent: byPurpose.independent_check > 0,
    hasTransfer: byPurpose.transfer > 0,
    hasRetention: byPurpose.retention_check > 0,
    questions: delivered,
  };
}

export function selectFromEligiblePool(
  deliveredPool: StudentDeliveredQuestion[],
  params: ContextSelectionParams,
): ContextSelectionResult {
  const objectivePool = deliveredPool
    .filter(
      (q) =>
        q.objectiveId === params.objectiveId &&
        q.level === params.level &&
        q.pathway === params.pathway &&
        !QUARANTINED_QUESTION_IDS.has(q.questionId) &&
        !QUARANTINED_QUESTION_IDS.has(q.legacyItemId),
    )
    .sort((a, b) => a.questionId.localeCompare(b.questionId));

  const coverage = computePoolCoverage(params.objectiveId, objectivePool);

  if (objectivePool.length === 0) {
    return {
      question: null,
      poolCoverage: coverage,
      usedFallbackPurpose: false,
      insufficientPoolReason: `No published student-safe questions are currently available for ${params.objectiveId}.`,
    };
  }

  const desiredPurpose = params.desiredPurpose;
  const exposedSet = new Set(params.exposedQuestionIds ?? []);
  const recentFamilies = new Set(params.recentVariantFamilies ?? []);
  const recentFormats = params.recentFormats ?? [];
  const targetBand = params.preferredDifficultyBand ?? inferTargetDifficultyBand(params.progress);

  let candidatePool = desiredPurpose
    ? objectivePool.filter((q) => q.purpose === desiredPurpose)
    : objectivePool;
  let usedFallbackPurpose = false;

  if (candidatePool.length === 0 && desiredPurpose) {
    if (params.allowPurposeFallback) {
      candidatePool = objectivePool;
      usedFallbackPurpose = true;
    } else {
      return {
        question: null,
        poolCoverage: coverage,
        usedFallbackPurpose: false,
        insufficientPoolReason: `No published ${desiredPurpose.replace(/_/g, ' ')} question is currently available for this topic.`,
      };
    }
  }

  const scored = candidatePool.map((q) => {
    const exposedPenalty =
      exposedSet.has(q.questionId) || exposedSet.has(q.legacyItemId) ? 1000 : 0;
    const familyPenalty = recentFamilies.has(q.variantFamilyId) ? 100 : 0;
    const formatIndex = recentFormats.lastIndexOf(q.format);
    const formatPenalty = formatIndex >= 0 ? 15 + formatIndex * 2 : 0;
    const diffPenalty = difficultyDistance(q.difficultyBand, targetBand) * 10;
    return {
      q,
      penalty: exposedPenalty + familyPenalty + formatPenalty + diffPenalty,
    };
  });

  scored.sort((a, b) =>
    a.penalty !== b.penalty
      ? a.penalty - b.penalty
      : a.q.questionId.localeCompare(b.q.questionId),
  );

  return {
    question: scored[0]?.q ?? null,
    poolCoverage: coverage,
    usedFallbackPurpose,
  };
}

export function selectDiagnosticFromEligiblePool(
  deliveredPool: StudentDeliveredQuestion[],
  params: DiagnosticSelectionParams,
): DiagnosticDeliveredTask[] {
  const maxBroad = params.maxBroad ?? 3;
  const exposedSet = new Set(params.exposedQuestionIds ?? []);
  const recentFamilies = new Set(params.recentVariantFamilies ?? []);
  const cohort = toCohortKey(params.level, params.pathway);

  const byObjective = new Map<string, StudentDeliveredQuestion[]>();
  for (const q of deliveredPool) {
    if (q.cohort !== cohort) continue;
    if (QUARANTINED_QUESTION_IDS.has(q.questionId) || QUARANTINED_QUESTION_IDS.has(q.legacyItemId)) {
      continue;
    }
    const list = byObjective.get(q.objectiveId) ?? [];
    list.push(q);
    byObjective.set(q.objectiveId, list);
  }

  const pickBestDiagnosticCandidate = (
    questions: StudentDeliveredQuestion[],
    preferredPurposes: QuestionPurpose[],
  ): StudentDeliveredQuestion | undefined => {
    if (questions.length === 0) return undefined;
    const sorted = [...questions].sort((a, b) => {
      const aExp = exposedSet.has(a.questionId) || exposedSet.has(a.legacyItemId) ? 1 : 0;
      const bExp = exposedSet.has(b.questionId) || exposedSet.has(b.legacyItemId) ? 1 : 0;
      if (aExp !== bExp) return aExp - bExp;

      const aFam = recentFamilies.has(a.variantFamilyId) ? 1 : 0;
      const bFam = recentFamilies.has(b.variantFamilyId) ? 1 : 0;
      if (aFam !== bFam) return aFam - bFam;

      const aP = preferredPurposes.indexOf(a.purpose);
      const bP = preferredPurposes.indexOf(b.purpose);
      const aPRank = aP === -1 ? 99 : aP;
      const bPRank = bP === -1 ? 99 : bP;
      if (aPRank !== bPRank) return aPRank - bPRank;

      const aDiff = difficultyDistance(a.difficultyBand, 'foundational');
      const bDiff = difficultyDistance(b.difficultyBand, 'foundational');
      if (aDiff !== bDiff) return aDiff - bDiff;

      return a.questionId.localeCompare(b.questionId);
    });
    return sorted[0];
  };

  const levelPool = CURRICULUM_OBJECTIVES.filter(
    (o) => o.level === params.level && o.pathway === params.pathway,
  );
  const selected: DiagnosticDeliveredTask[] = [];
  const usedObjIds = new Set<string>();
  const seenStrands = new Set<string>();
  const preferredPurposes: QuestionPurpose[] = [
    'diagnostic_broad',
    'guided_practice',
    'independent_check',
  ];

  // Stage A1: Broad sampling across distinct strands
  for (const obj of levelPool) {
    if (selected.length >= maxBroad) break;
    if (params.progressMap[obj.id]?.status === 'demonstrated_independently') continue;
    if (seenStrands.has(obj.strand)) continue;
    const picked = pickBestDiagnosticCandidate(byObjective.get(obj.id) ?? [], preferredPurposes);
    if (picked) {
      selected.push({ objective: obj, question: picked, stage: 'broad' });
      usedObjIds.add(obj.id);
      seenStrands.add(obj.strand);
    }
  }

  // Stage A2: Fill remaining broad slots from other objectives with published items
  for (const obj of levelPool) {
    if (selected.length >= maxBroad) break;
    if (usedObjIds.has(obj.id)) continue;
    const picked = pickBestDiagnosticCandidate(byObjective.get(obj.id) ?? [], preferredPurposes);
    if (picked) {
      selected.push({ objective: obj, question: picked, stage: 'broad' });
      usedObjIds.add(obj.id);
    }
  }

  // Stage B: Targeted prerequisite follow-up where prerequisite has published items
  const allPublishedByObjective = new Map<string, StudentDeliveredQuestion[]>();
  for (const q of deliveredPool) {
    if (QUARANTINED_QUESTION_IDS.has(q.questionId) || QUARANTINED_QUESTION_IDS.has(q.legacyItemId)) {
      continue;
    }
    const list = allPublishedByObjective.get(q.objectiveId) ?? [];
    list.push(q);
    allPublishedByObjective.set(q.objectiveId, list);
  }

  if (selected.length > 0) {
    for (const obj of levelPool) {
      if (selected.length >= maxBroad + 1) break;
      for (const preId of obj.prerequisites) {
        const preObj = getObjectiveById(preId);
        if (!preObj || usedObjIds.has(preObj.id) || params.progressMap[preObj.id]) continue;
        const picked = pickBestDiagnosticCandidate(
          allPublishedByObjective.get(preObj.id) ?? [],
          ['diagnostic_targeted', 'guided_practice', 'independent_check'],
        );
        if (picked) {
          selected.push({ objective: preObj, question: picked, stage: 'targeted' });
          usedObjIds.add(preObj.id);
          break;
        }
      }
    }
  }

  return selected;
}

export interface BrowserHttpAdapterOptions {
  baseUrl?: string;
  getAuthToken?: () => Promise<string | null> | string | null;
  /** Allows anonymous evaluation only in local development or intercepted CI browser fixtures. */
  allowAnonymousEvaluationForTests?: boolean;
  fetchImpl?: typeof fetch;
}

export function createHttpQuestionBankAdapter(
  options: BrowserHttpAdapterOptions = {},
): QuestionBankClientAdapter {
  const baseUrl = options.baseUrl ?? '/api/question-bank';
  const fetchFn = options.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : undefined);

  return {
    managedP6: import.meta.env?.VITE_APP_ENV === 'production',
    async selectCalibratedP6(params) {
      if (!fetchFn) throw new Error('HTTP_ADAPTER_FETCH_UNAVAILABLE');
      const response = await fetchFn(baseUrl + '/select-p6', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params),
      });
      if (!response.ok) throw new Error('QUESTION_SELECTION_UNAVAILABLE');
      const data = await response.json() as { question: PublicQuestionRecord | null; source: 'firestore' | 'injected_store' | 'static_fallback' | null };
      return data.question && data.source ? { question: data.question, source: data.source } : null;
    },
    async queryPublic(
      filter: QuestionBankQueryFilter,
    ): Promise<PaginatedQuestionBankResult<PublicQuestionRecord>> {
      if (!fetchFn) {
        throw new Error('HTTP_ADAPTER_FETCH_UNAVAILABLE');
      }
      const params = new URLSearchParams();
      if (filter.cohort) params.set('cohort', filter.cohort);
      if (filter.level) params.set('level', filter.level);
      if (filter.pathway) params.set('pathway', filter.pathway);
      if (filter.officialTopicId) params.set('officialTopicId', filter.officialTopicId);
      if (filter.microTopicId) params.set('microTopicId', filter.microTopicId);
      if (filter.topic) params.set('topic', filter.topic);
      if (filter.objectiveId) params.set('objectiveId', filter.objectiveId);
      if (filter.purpose) params.set('purpose', filter.purpose);
      if (filter.format) params.set('format', filter.format);
      if (filter.difficultyBand) params.set('difficultyBand', filter.difficultyBand);
      if (filter.limit) {
        params.set('limit', String(Math.max(1, Math.min(REPO_MAX_PAGE_LIMIT, filter.limit))));
      }
      if (filter.cursor) params.set('cursor', filter.cursor);

      const res = await fetchFn(`${baseUrl}/public?${params.toString()}`, {
        method: 'GET',
      });
      if (!res.ok) {
        throw new Error(`HTTP_QBANK_${res.status}`);
      }
      const body = (await res.json()) as {
        items: PublicQuestionRecord[];
        totalMatched: number;
        pageSize: number;
        nextCursor: string | null;
        hasMore: boolean;
        source: 'firestore' | 'static_fallback' | 'injected_store';
        fallbackReason?: string;
      };
      return {
        items: Array.isArray(body.items) ? body.items : [],
        totalMatched: body.totalMatched ?? 0,
        pageSize: body.pageSize ?? REPO_MAX_PAGE_LIMIT,
        nextCursor: body.nextCursor ?? null,
        hasMore: Boolean(body.hasMore),
        source: body.source ?? 'firestore',
        fallbackReason: body.fallbackReason,
      };
    },

    async evaluateAnswer({
      questionId,
      rawInput,
      isSkipped,
      misconceptionCodesToRecheck = [],
    }): Promise<StudentAnswerEvaluationOutput | null> {
      const makeUnavailable = (
        unavailableReason: EvaluationUnavailableReason,
        feedback: string,
      ): StudentAnswerEvaluationOutput => ({
        outcome: 'unavailable',
        verified: false,
        unavailableReason,
        score: 0,
        normalizedValue: '',
        feedback,
        misconceptionCode: '',
        resolvedMisconceptionIndexes: [],
        tutorNote: '',
        workingSummary: '',
        keyTakeaway: '',
        correctOptionId: null,
        evaluatorVersion: 'unavailable',
        source: 'unavailable',
      });

      let authToken: string | null = null;
      try {
        authToken = (await options.getAuthToken?.()) ?? null;
      } catch {
        authToken = null;
      }
      if (!authToken && !options.allowAnonymousEvaluationForTests) {
        return makeUnavailable(
          'auth_required',
          'Please sign in with a verified account before checking an answer. Your learning progress has not been changed.',
        );
      }

      if (!fetchFn) {
        return makeUnavailable(
          'endpoint_unavailable',
          'Answer checking is temporarily unavailable right now. Expected answers remain hidden and your learning progress has not been changed.',
        );
      }
      try {
        const res = await fetchFn(`${baseUrl}/evaluate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
          body: JSON.stringify({ questionId, rawInput, isSkipped, misconceptionCodesToRecheck: misconceptionCodesToRecheck.slice(0, 8) }),
        });

        if (!res.ok) {
          if (res.status === 400) {
            let msg = 'Please check your answer format and try again.';
            try {
              const errBody = (await res.json()) as { error?: { message?: string } };
              if (errBody?.error?.message) msg = errBody.error.message;
            } catch {
              // ignore JSON parse issues on non-JSON error responses
            }
            return {
              outcome: 'invalid_format',
              verified: true,
              score: 0,
              normalizedValue: '',
              feedback: msg,
              misconceptionCode: '',
              resolvedMisconceptionIndexes: [],
              tutorNote: '',
              workingSummary: '',
              keyTakeaway: '',
              correctOptionId: null,
              evaluatorVersion: 'input-validation-v1',
              source: 'unavailable',
            };
          }
          if (res.status === 401 || res.status === 403) {
            return makeUnavailable(
              'auth_required',
              'Please sign in again with a verified account before checking an answer. Your learning progress has not been changed.',
            );
          }
          if (res.status === 404) {
            return makeUnavailable(
              'question_not_found',
              'This question is currently unavailable for answer checking. Your learning progress has not been changed.',
            );
          }
          return makeUnavailable(
            'endpoint_unavailable',
            'Answer checking is temporarily unavailable right now. Expected answers remain hidden and your learning progress has not been changed.',
          );
        }

        const body = (await res.json()) as StudentAnswerEvaluationOutput & { ok: boolean };
        return {
          outcome: body.outcome,
          verified: body.outcome !== 'unavailable',
          score: body.score,
          normalizedValue: body.normalizedValue,
          feedback: body.feedback,
          misconceptionCode: body.misconceptionCode,
          resolvedMisconceptionIndexes: Array.isArray(body.resolvedMisconceptionIndexes)
            ? body.resolvedMisconceptionIndexes.filter((index): index is number => Number.isInteger(index) && index >= 0 && index < 8).slice(0, 8)
            : [],
          tutorNote: body.tutorNote,
          workingSummary: body.workingSummary,
          keyTakeaway: body.keyTakeaway,
          correctOptionId: body.correctOptionId,
          evaluatorVersion: body.evaluatorVersion,
          source: body.source ?? 'firestore',
        };
      } catch {
        return makeUnavailable(
          'endpoint_unavailable',
          'Answer checking is temporarily unavailable right now. Expected answers remain hidden and your learning progress has not been changed.',
        );
      }
    },
  };
}

export class QuestionRepository {
  private readonly remoteCacheByCohort = new Map<string, PublicQuestionRecord[]>();

  constructor(
    private readonly options: {
      adapter?: QuestionBankClientAdapter;
    } = {},
  ) {}

  /**
   * Synchronous published + non-quarantined snapshot used by deterministic adaptive
   * hooks and fallback paths when remote data has been preloaded or is unavailable.
   */
  public listEligibleSync(query: StudentQuestionRetrievalQuery = {}): StudentDeliveredQuestion[] {
    const cacheKey = resolveFilterCohort(query) ?? 'ALL';
    const remoteCached =
      this.remoteCacheByCohort.get(cacheKey) ?? this.remoteCacheByCohort.get('ALL');
    const sourceRecords =
      remoteCached && remoteCached.length > 0
        ? remoteCached
        : getStaticFallbackPublicRecords();
    const sourceKind: 'firestore' | 'injected_store' | 'static_fallback' =
      remoteCached && remoteCached.length > 0 ? 'firestore' : 'static_fallback';

    let allowedObjectiveIds: Set<string> | null = null;
    if (query.prerequisiteOfObjectiveId) {
      const target = getObjectiveById(query.prerequisiteOfObjectiveId);
      allowedObjectiveIds = new Set(target?.prerequisites ?? []);
    }

    const nowIso = new Date().toISOString();
    const matched = sourceRecords
      .filter((rec) => !this.options.adapter?.managedP6 || rec.level !== 'P6')
      .filter((rec) => matchesStudentQuery(rec, query, allowedObjectiveIds))
      .sort((a, b) => a.questionId.localeCompare(b.questionId));

    const limit = query.limit
      ? Math.max(1, Math.min(REPO_MAX_PAGE_LIMIT, Math.trunc(query.limit)))
      : matched.length;
    return matched
      .slice(0, limit)
      .map((rec) => toStudentDeliveredQuestion(rec, sourceKind, nowIso));
  }

  /**
   * Async cursor-paginated retrieval over configured adapter (Firestore / in-memory store),
   * enforcing identical publication + quarantine guards and falling back seamlessly to static curriculum.
   */
  public async retrievePublishedQuestions(
    query: StudentQuestionRetrievalQuery = {},
  ): Promise<PaginatedQuestionBankResult<StudentDeliveredQuestion>> {
    const effectiveLimit = Math.max(
      1,
      Math.min(REPO_MAX_PAGE_LIMIT, Math.trunc(query.limit ?? 20)),
    );
    const effectiveCohort = resolveFilterCohort(query);
    let allowedObjectiveIds: Set<string> | null = null;
    if (query.prerequisiteOfObjectiveId) {
      const target = getObjectiveById(query.prerequisiteOfObjectiveId);
      allowedObjectiveIds = new Set(target?.prerequisites ?? []);
    }

    if (this.options.adapter) {
      try {
        const collected: PublicQuestionRecord[] = [];
        let cursor: string | null = query.cursor ?? null;
        let lastSource: 'firestore' | 'static_fallback' | 'injected_store' = 'firestore';
        let anyMore = false;
        const maxPages = 10;

        for (let page = 0; page < maxPages; page += 1) {
          const resp = await this.options.adapter.queryPublic({
            cohort: effectiveCohort,
            level: query.level,
            pathway: query.pathway,
            officialTopicId: query.officialTopicId,
            topic: query.topic,
            objectiveId: query.objectiveId,
            purpose: query.purpose,
            format: query.format,
            difficultyBand: query.difficultyBand,
            publicationStatus: 'published',
            includeUnpublished: false,
            limit: REPO_MAX_PAGE_LIMIT,
            cursor,
          });
          lastSource = resp.source;
          for (const rec of resp.items) {
            // Double-enforce student delivery eligibility even if upstream leaks a quarantined record.
            if (matchesStudentQuery(rec, query, allowedObjectiveIds)) {
              collected.push(rec);
            }
          }
          if (!resp.hasMore || !resp.nextCursor || collected.length >= effectiveLimit) {
            anyMore = resp.hasMore || collected.length > effectiveLimit;
            break;
          }
          cursor = resp.nextCursor;
        }

        const dedupedMap = new Map<string, PublicQuestionRecord>();
        for (const rec of collected) {
          dedupedMap.set(rec.questionId, rec);
        }
        const sorted = Array.from(dedupedMap.values()).sort((a, b) =>
          a.questionId.localeCompare(b.questionId),
        );
        const nowIso = new Date().toISOString();
        const pageItems = sorted
          .slice(0, effectiveLimit)
          .map((rec) => toStudentDeliveredQuestion(rec, lastSource, nowIso));
        const hasMore = sorted.length > effectiveLimit || anyMore;
        const nextCursor =
          hasMore && pageItems.length > 0
            ? pageItems[pageItems.length - 1].questionId
            : null;

        return {
          items: pageItems,
          totalMatched: sorted.length,
          pageSize: effectiveLimit,
          nextCursor,
          hasMore,
          source: lastSource,
        };
      } catch {
        // Controlled fallback to verified static curriculum bank below
      }
    }

    const nowIso = new Date().toISOString();
    const matched = getStaticFallbackPublicRecords()
      .filter((rec) => !this.options.adapter?.managedP6 || rec.level !== 'P6')
      .filter((rec) => matchesStudentQuery(rec, query, allowedObjectiveIds))
      .sort((a, b) => a.questionId.localeCompare(b.questionId));
    const startIdx = query.cursor
      ? matched.findIndex((item) => item.questionId > query.cursor!)
      : 0;
    const effectiveStart = startIdx === -1 ? matched.length : startIdx;
    const pageItems = matched
      .slice(effectiveStart, effectiveStart + effectiveLimit)
      .map((rec) => toStudentDeliveredQuestion(rec, 'static_fallback', nowIso));
    const hasMore = effectiveStart + pageItems.length < matched.length;
    const nextCursor =
      hasMore && pageItems.length > 0
        ? pageItems[pageItems.length - 1].questionId
        : null;

    return {
      items: pageItems,
      totalMatched: matched.length,
      pageSize: effectiveLimit,
      nextCursor,
      hasMore,
      source: 'static_fallback',
      fallbackReason: this.options.adapter
        ? 'remote_repository_unavailable_or_empty'
        : 'static_curriculum_fallback',
    };
  }

  public async preloadCohortCache(level: GradeLevel, pathway: Pathway): Promise<void> {
    if (!this.options.adapter) return;
    const cohort = toCohortKey(level, pathway);
    try {
      const collected: PublicQuestionRecord[] = [];
      let cursor: string | null = null;
      for (let page = 0; page < 10; page += 1) {
        const resp = await this.options.adapter.queryPublic({
          cohort,
          publicationStatus: 'published',
          includeUnpublished: false,
          limit: REPO_MAX_PAGE_LIMIT,
          cursor,
        });
        for (const rec of resp.items) {
          if (isQuestionEligibleForStudentDelivery(rec)) {
            collected.push(rec);
          }
        }
        if (!resp.hasMore || !resp.nextCursor) break;
        cursor = resp.nextCursor;
      }
      if (collected.length > 0) {
        this.remoteCacheByCohort.set(cohort, collected);
      }
    } catch {
      // Retain static fallback gracefully without leaking errors
    }
  }

  public clearCohortCache(): void {
    this.remoteCacheByCohort.clear();
  }

  public getObjectivePoolCoverageSync(
    objectiveId: string,
    level?: GradeLevel,
    pathway?: Pathway,
  ): ObjectivePoolCoverage {
    const items = this.listEligibleSync({ objectiveId, level, pathway });
    return computePoolCoverage(objectiveId, items);
  }

  public async getObjectivePoolCoverage(
    objectiveId: string,
    level?: GradeLevel,
    pathway?: Pathway,
  ): Promise<ObjectivePoolCoverage> {
    const pages = await Promise.all(
      PRACTICE_PURPOSES.map((purpose) =>
        this.retrievePublishedQuestions({
          objectiveId,
          level,
          pathway,
          purpose,
          limit: REPO_MAX_PAGE_LIMIT,
        }),
      ),
    );
    const merged = new Map<string, StudentDeliveredQuestion>();
    for (const page of pages) {
      for (const question of page.items) merged.set(question.questionId, question);
    }
    return computePoolCoverage(objectiveId, [...merged.values()]);
  }

  public selectQuestionForContextSync(params: ContextSelectionParams): ContextSelectionResult {
    const pool = this.listEligibleSync({
      objectiveId: params.objectiveId,
      level: params.level,
      pathway: params.pathway,
    });
    return selectFromEligiblePool(pool, params);
  }

  public async selectQuestionForContext(
    params: ContextSelectionParams,
  ): Promise<ContextSelectionResult> {
    // Fetch all practice purposes so the selection carries complete purpose coverage;
    // selectFromEligiblePool still enforces the requested purpose when fallback is disabled.
    const purposes = PRACTICE_PURPOSES;
    const pages = await Promise.all(
      purposes.map((purpose) =>
        this.retrievePublishedQuestions({
          objectiveId: params.objectiveId,
          level: params.level,
          pathway: params.pathway,
          purpose,
          limit: REPO_MAX_PAGE_LIMIT,
        }),
      ),
    );
    const merged = new Map<string, StudentDeliveredQuestion>();
    for (const page of pages) {
      for (const question of page.items) merged.set(question.questionId, question);
    }
    const selection = selectFromEligiblePool([...merged.values()], params);
    if (params.level !== 'P6' || !this.options.adapter?.selectCalibratedP6) return selection;
    const band = params.preferredDifficultyBand ?? inferTargetDifficultyBand(params.progress);
    const requestedLevel = params.preferredDifficultyLevel;
    const targetLevel = Number.isInteger(requestedLevel) && requestedLevel! >= 1 && requestedLevel! <= 10
      ? requestedLevel! : band === 'foundational' ? 2 : band === 'standard' ? 5 : 9;
    const calibrated = await this.options.adapter.selectCalibratedP6({
      objectiveId: params.objectiveId, level: params.level, pathway: params.pathway,
      purpose: params.desiredPurpose, targetLevel,
      exposedQuestionIds: (params.exposedQuestionIds ?? []).slice(-100),
      recentVariantFamilies: (params.recentVariantFamilies ?? []).slice(-100),
      recentFormats: (params.recentFormats ?? []).slice(-100),
      allowPurposeFallback: Boolean(params.allowPurposeFallback),
    });
    if (!calibrated || !isQuestionEligibleForStudentDelivery(calibrated.question) ||
        calibrated.question.objectiveId !== params.objectiveId || calibrated.question.level !== params.level ||
        calibrated.question.pathway !== params.pathway ||
        (params.desiredPurpose && !params.allowPurposeFallback && calibrated.question.purpose !== params.desiredPurpose)) {
      return { ...selection, question: null, usedFallbackPurpose: false, insufficientPoolReason: 'No calibrated question is currently available.' };
    }
    return {
      ...selection,
      question: toStudentDeliveredQuestion(calibrated.question, calibrated.source),
      usedFallbackPurpose: Boolean(params.desiredPurpose && calibrated.question.purpose !== params.desiredPurpose),
    };
  }

  public selectDiagnosticQuestionsSync(
    params: DiagnosticSelectionParams,
  ): DiagnosticDeliveredTask[] {
    const pool = this.listEligibleSync();
    return selectDiagnosticFromEligiblePool(pool, params);
  }

  public async selectDiagnosticQuestions(
    params: DiagnosticSelectionParams,
  ): Promise<DiagnosticDeliveredTask[]> {
    const cohort = toCohortKey(params.level, params.pathway);
    const cohortRes = await this.retrievePublishedQuestions({
      cohort,
      limit: REPO_MAX_PAGE_LIMIT,
    });

    // Also include published prerequisites from adjacent cohorts where relevant
    const levelObjs = CURRICULUM_OBJECTIVES.filter(
      (o) => o.level === params.level && o.pathway === params.pathway,
    );
    const prereqIds = Array.from(new Set(levelObjs.flatMap((o) => o.prerequisites)));
    const extraPrereqs: StudentDeliveredQuestion[] = [];
    for (const preId of prereqIds) {
      const preRes = await this.retrievePublishedQuestions({
        objectiveId: preId,
        limit: 10,
      });
      extraPrereqs.push(...preRes.items);
    }

    const merged = new Map<string, StudentDeliveredQuestion>();
    for (const q of [...cohortRes.items, ...extraPrereqs]) {
      merged.set(q.questionId, q);
    }
    return selectDiagnosticFromEligiblePool(Array.from(merged.values()), params);
  }

  public async evaluateSubmittedAnswer(params: {
    question: StudentDeliveredQuestion;
    rawInput: string;
    isSkipped: boolean;
    misconceptionCodesToRecheck?: string[];
  }): Promise<StudentAnswerEvaluationOutput> {
    // A skip is a neutral learner choice, not an answer-evaluation request.
    // It must remain available even when the remote evaluator is unavailable.
    if (params.isSkipped) {
      return {
        outcome: 'skipped',
        verified: true,
        score: 0,
        normalizedValue: '',
        feedback:
          'No problem — skipping is always fine. We will keep this idea open for when you are ready.',
        misconceptionCode: '',
        resolvedMisconceptionIndexes: [],
        tutorNote: '',
        workingSummary: '',
        keyTakeaway: '',
        correctOptionId: null,
        evaluatorVersion: 'skip-neutral-v1',
        source: 'unavailable',
      };
    }

    if (
      QUARANTINED_QUESTION_IDS.has(params.question.questionId) ||
      QUARANTINED_QUESTION_IDS.has(params.question.legacyItemId)
    ) {
      return {
        outcome: 'unavailable',
        verified: false,
        unavailableReason: 'question_not_eligible',
        score: 0,
        normalizedValue: '',
        feedback: 'This question is currently unavailable.',
        misconceptionCode: '',
        resolvedMisconceptionIndexes: [],
        tutorNote: '',
        workingSummary: '',
        keyTakeaway: '',
        correctOptionId: null,
        evaluatorVersion: 'guard-v1',
        source: 'unavailable',
      };
    }

    if (this.options.adapter?.evaluateAnswer) {
      try {
        const remoteEval = await this.options.adapter.evaluateAnswer({
          questionId: params.question.questionId,
          rawInput: params.rawInput,
          isSkipped: params.isSkipped,
          misconceptionCodesToRecheck: (params.misconceptionCodesToRecheck ?? []).slice(0, 8),
        });
        if (remoteEval) {
          return {
            ...remoteEval,
            resolvedMisconceptionIndexes: Array.isArray(remoteEval.resolvedMisconceptionIndexes)
              ? remoteEval.resolvedMisconceptionIndexes
                  .filter((index): index is number => Number.isInteger(index) && index >= 0 && index < 8)
                  .slice(0, 8)
              : [],
            verified:
              remoteEval.outcome !== 'unavailable' && (remoteEval.verified ?? true),
          };
        }
      } catch {
        // Fall through to honest unavailable state — NEVER evaluate answers locally in browser
      }
    }

    const unavailableReason: EvaluationUnavailableReason = 'endpoint_unavailable';

    return {
      outcome: 'unavailable',
      verified: false,
      unavailableReason,
      score: 0,
      normalizedValue: '',
      feedback:
        'Answer checking is temporarily unavailable right now. Expected answers remain hidden, and your learning progress has not been changed.',
      misconceptionCode: '',
      tutorNote: '',
      workingSummary: '',
      keyTakeaway: '',
      correctOptionId: null,
      evaluatorVersion: 'unavailable',
      source: 'unavailable',
    };
  }

  /**
   * Delivers L0–L3 hints strictly from student-safe hintsSafe on StudentDeliveredQuestion.
   * L4 (parallel worked solution) is NEVER exposed through the student repository.
   */
  public async requestSafeHintForQuestion(params: {
    question: StudentDeliveredQuestion;
    hintLevel: HintLevel;
    recommendationId?: string;
    recommendationRuleId?: string;
  }): Promise<{
    hintLevel: HintLevel;
    hintText: string;
    wasFallback: boolean;
    provenance: AIProvenanceRecord;
  }> {
    const clampedLevel = Math.min(3, Math.max(0, params.hintLevel)) as 0 | 1 | 2 | 3;
    const hintKey = `L${clampedLevel}` as keyof PublicHintSequence;
    const candidateText = params.question.hintsSafe[hintKey];

    const correlationId = `corr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const idempotencyKey = `idem_${params.question.taskVersionId}_L${clampedLevel}_${correlationId}`;
    const resp = await defaultMockAdapter.generate({
      correlationId,
      systemPrompt: 'Calm SG Primary Math tutor. Never reveal final answer in L0-L3.',
      userPayload: JSON.stringify({ fallbackHint: candidateText, hintLevel: clampedLevel }),
      expectedSchemaId: 'TutorHintV1',
      maxOutputTokens: 200,
      timeoutMs: 8000,
    });

    const text = resp.parsedJson?.text || candidateText;
    return {
      hintLevel: clampedLevel,
      hintText: text,
      wasFallback: resp.status !== 'OK',
      provenance: {
        schemaVersion: '2.0.0',
        requestId: `req_${Date.now()}`,
        correlationId,
        idempotencyKey,
        timestampUtc: new Date().toISOString(),
        status: resp.status === 'OK' ? 'DELIVERED' : 'FALLBACK_USED',
        curriculumVersion: 'MOE-MATH-2025-ref-v1',
        taskVersionId: params.question.taskVersionId,
        hintLevel: clampedLevel,
        providerId: resp.providerId,
        modelVersion: resp.modelVersion,
        promptVersion: 'math_hint_v0.2',
        fallbackUsed: resp.status !== 'OK',
        validationOutcome: resp.status === 'OK' ? 'PASS_NO_ANSWER_LEAK' : 'STATIC_FALLBACK',
        recommendationId: params.recommendationId,
        recommendationRuleId: params.recommendationRuleId,
      },
    };
  }
}

export const defaultQuestionRepository = new QuestionRepository({ adapter: createQuestionBankClientAdapter() });
