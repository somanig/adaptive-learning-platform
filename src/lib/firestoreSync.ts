import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
} from './firebase';
import {
  MAX_ALIAS_LENGTH,
  MAX_AUDIT_SUMMARY_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_REVIEW_NOTE_LENGTH,
  clampNumber,
  clampText,
  sanitizeId,
} from './validation';
import type {
  AIProvenanceRecord,
  AdaptiveConfig,
  AttemptRecord,
  ConsentRecord,
  ContentLifecycleStatus,
  CustomDraftTask,
  GradeLevel,
  LearningSession,
  LearningState,
  ObjectiveProgressRecord,
  Pathway,
  UserRole,
} from '../types/domain';
import { EMPTY_CRITERIA } from './adaptiveEngine';
import { isRestorableLearningSessionRecord } from './learningSessionValidation';

const VALID_LEARNING_STATES: ReadonlySet<string> = new Set([
  'not_assessed',
  'evidence_gathering',
  'in_progress',
  'developing_with_support',
  'approaching_independent',
  'demonstrated_independently',
  'retention_check_due',
  'refresh_needed',
]);

function normalizeCloudLearningState(raw: unknown): LearningState {
  if (typeof raw === 'string' && VALID_LEARNING_STATES.has(raw)) {
    return raw as LearningState;
  }
  switch (raw) {
    case 'early_evidence':
      return 'evidence_gathering';
    case 'developing':
      return 'developing_with_support';
    case 'consolidating':
      return 'approaching_independent';
    case 'demonstrated':
      return 'demonstrated_independently';
    default:
      return 'not_assessed';
  }
}

export async function ensureCloudUserRecord(user: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<void> {
  const uid = sanitizeId(user.uid, 'user');
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        email: clampText(user.email, MAX_EMAIL_LENGTH),
        displayName: clampText(user.displayName || 'Demo User', 120),
        activePersona: 'student',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserAssignedRole(uidRaw: string): Promise<UserRole | null> {
  const uid = sanitizeId(uidRaw, 'user');
  const path = `userRoles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'userRoles', uid));
    if (!snap.exists()) return null;
    const role = snap.data().role;
    if (role === 'student' || role === 'parent' || role === 'reviewer' || role === 'admin') {
      return role;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureCloudLearnerProfile(
  uidRaw: string,
  profileIdRaw: string,
  alias: string,
  level: GradeLevel,
  pathway: Pathway,
  dailyTargetMinutes: number,
): Promise<void> {
  const uid = sanitizeId(uidRaw, 'user');
  const profileId = sanitizeId(profileIdRaw, 'learner');
  const path = `learnerProfiles/${profileId}`;
  try {
    const ref = doc(db, 'learnerProfiles', profileId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        profileId,
        ownerId: uid,
        alias: clampText(alias, MAX_ALIAS_LENGTH),
        level,
        pathway,
        isSynthetic: true,
        dailyTargetMinutes: clampNumber(dailyTargetMinutes, 5, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncLearnerProfileLevel(
  profileIdRaw: string,
  alias: string,
  level: GradeLevel,
  pathway: Pathway,
  dailyTargetMinutes: number,
): Promise<void> {
  const profileId = sanitizeId(profileIdRaw, 'learner');
  const path = `learnerProfiles/${profileId}`;
  try {
    await updateDoc(doc(db, 'learnerProfiles', profileId), {
      alias: clampText(alias, MAX_ALIAS_LENGTH),
      level,
      pathway,
      dailyTargetMinutes: clampNumber(dailyTargetMinutes, 5, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadCloudProgressForProfile(
  uidRaw: string,
  profileIdRaw: string,
): Promise<Record<string, ObjectiveProgressRecord>> {
  const uid = sanitizeId(uidRaw, 'user');
  const profileId = sanitizeId(profileIdRaw, 'learner');
  const path = `learnerProfiles/${profileId}/progress`;
  try {
    const q = query(
      collection(db, 'learnerProfiles', profileId, 'progress'),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    const map: Record<string, ObjectiveProgressRecord> = {};
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const objId = String(d.objectiveId ?? docSnap.id);
      const updatedIso = d.updatedAt?.toDate ? d.updatedAt.toDate().toISOString() : new Date().toISOString();
      const status = normalizeCloudLearningState(d.status);
      map[objId] = {
        objectiveId: objId,
        status,
        evidenceScore: Number(d.evidenceScore ?? 0),
        attempts: Number(d.attempts ?? 0),
        distinctEvidenceGroups: Number(d.distinctEvidenceGroups ?? 0),
        guidedCorrect: Number(d.guidedCorrect ?? 0),
        guidedTotal: Number(d.guidedTotal ?? 0),
        independentCorrect: Number(d.independentCorrect ?? 0),
        independentTotal: Number(d.independentTotal ?? 0),
        transferCorrect: Number(d.transferCorrect ?? 0),
        transferTotal: Number(d.transferTotal ?? 0),
        retentionCorrect: Number(d.retentionCorrect ?? 0),
        retentionTotal: Number(d.retentionTotal ?? 0),
        skippedCount: Number(d.skippedCount ?? 0),
        hintsUsed: Number(d.hintsUsed ?? 0),
        maxHintLevelUsed: Math.min(4, Math.max(0, Number(d.maxHintLevelUsed ?? 0))) as 0 | 1 | 2 | 3 | 4,
        confidence: d.confidence === 'strong' || d.confidence === 'moderate' ? d.confidence : 'low',
        misconceptionTags: Array.isArray(d.misconceptionTags) ? d.misconceptionTags.slice(0, 12) : [],
        criteria: d.criteria && typeof d.criteria === 'object' ? { ...EMPTY_CRITERIA, ...d.criteria } : { ...EMPTY_CRITERIA },
        evidenceGroupIds: Array.isArray(d.evidenceGroupIds) ? d.evidenceGroupIds.slice(0, 20) : [],
        hasHistoricalDemonstration:
          typeof d.hasHistoricalDemonstration === 'boolean'
            ? d.hasHistoricalDemonstration
            : status === 'demonstrated_independently',
        lastObservedAt: updatedIso,
        stateHistory: Array.isArray(d.stateHistory) ? d.stateHistory.slice(-20) : [],
        updatedAt: updatedIso,
      };
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudProgressAndAttempt(
  uidRaw: string,
  profileIdRaw: string,
  progress: ObjectiveProgressRecord,
  attempt: AttemptRecord,
): Promise<void> {
  const uid = sanitizeId(uidRaw, 'user');
  const profileId = sanitizeId(profileIdRaw, 'learner');
  const objId = sanitizeId(progress.objectiveId, 'obj');
  const attId = sanitizeId(attempt.attemptId, `att_${Date.now()}`);
  const progPath = `learnerProfiles/${profileId}/progress/${objId}`;
  const attPath = `learnerProfiles/${profileId}/attempts/${attId}`;

  try {
    await setDoc(doc(db, 'learnerProfiles', profileId, 'progress', objId), {
      objectiveId: objId,
      ownerId: uid,
      status: progress.status,
      evidenceScore: clampNumber(progress.evidenceScore ?? 0, 0, 1),
      attempts: clampNumber(progress.attempts, 0, 5000),
      guidedCorrect: clampNumber(progress.guidedCorrect, 0, 5000),
      guidedTotal: clampNumber(progress.guidedTotal, 0, 5000),
      distinctEvidenceGroups: clampNumber(progress.distinctEvidenceGroups, 0, 5000),
      transferCorrect: clampNumber(progress.transferCorrect, 0, 5000),
      transferTotal: clampNumber(progress.transferTotal, 0, 5000),
      retentionCorrect: clampNumber(progress.retentionCorrect, 0, 5000),
      retentionTotal: clampNumber(progress.retentionTotal, 0, 5000),
      skippedCount: clampNumber(progress.skippedCount, 0, 5000),
      maxHintLevelUsed: clampNumber(progress.maxHintLevelUsed, 0, 4),
      independentCorrect: clampNumber(progress.independentCorrect, 0, 5000),
      independentTotal: clampNumber(progress.independentTotal, 0, 5000),
      hintsUsed: clampNumber(progress.hintsUsed, 0, 10000),
      confidence: progress.confidence,
      misconceptionTags: progress.misconceptionTags.slice(0, 12),
      criteria: progress.criteria ?? EMPTY_CRITERIA,
      evidenceGroupIds: (progress.evidenceGroupIds ?? []).slice(-20),
      hasHistoricalDemonstration: Boolean(progress.hasHistoricalDemonstration),
      nextReviewDueAt: progress.nextReviewDueAt ?? null,
      lastObservedAt: progress.lastObservedAt,
      stateHistory: (progress.stateHistory ?? []).slice(-20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, progPath);
  }

  try {
    await setDoc(doc(db, 'learnerProfiles', profileId, 'attempts', attId), {
      attemptId: attId,
      ownerId: uid,
      objectiveId: objId,
      mode: attempt.mode,
      itemId: sanitizeId(attempt.itemId, 'item'),
      correct: attempt.correct,
      hintsUsed: clampNumber(attempt.hintsUsed, 0, 10),
      misconceptionCode: clampText(attempt.misconceptionCode, 80),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, attPath);
  }
}

export async function saveCloudParentPreferences(
  uidRaw: string,
  profileIdRaw: string,
  prefs: { dailyTargetMinutes: number; priorityStrand: string; guardianNote: string },
): Promise<void> {
  const uid = sanitizeId(uidRaw, 'user');
  const profileId = sanitizeId(profileIdRaw, 'learner');
  const path = `parentPreferences/${profileId}`;
  try {
    await setDoc(doc(db, 'parentPreferences', profileId), {
      profileId,
      ownerId: uid,
      dailyTargetMinutes: clampNumber(prefs.dailyTargetMinutes, 5, 120),
      priorityStrand: clampText(prefs.priorityStrand, 80),
      guardianNote: clampText(prefs.guardianNote, MAX_NOTE_LENGTH),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function mapLearningSessionSnapshot(
  sessionId: string,
  data: Record<string, any>,
  updatedAt: string,
): LearningSession {
  const diagnosticAnswers =
    data.diagnosticAnswers && typeof data.diagnosticAnswers === 'object'
      ? data.diagnosticAnswers as LearningSession['diagnosticAnswers']
      : {};
  const diagnosticTaskRefs = Array.isArray(data.diagnosticTaskRefs)
    ? data.diagnosticTaskRefs.slice(0, 20).filter((ref: any) =>
        ref &&
        typeof ref.questionId === 'string' &&
        typeof ref.taskVersionId === 'string' &&
        typeof ref.objectiveId === 'string' &&
        (ref.stage === 'broad' || ref.stage === 'targeted'),
      ).map((ref: any) => ({
        questionId: ref.questionId.slice(0, 120),
        taskVersionId: ref.taskVersionId.slice(0, 120),
        objectiveId: ref.objectiveId.slice(0, 80),
        stage: ref.stage as 'broad' | 'targeted',
      }))
    : undefined;
  const safeStringArray = (value: unknown, max: number, length: number): string[] =>
    Array.isArray(value)
      ? value.slice(0, max).filter((item): item is string => typeof item === 'string').map((item) => item.slice(0, length))
      : [];
  const revealedHints = Array.isArray(data.revealedHints)
    ? data.revealedHints.slice(0, 4).filter((hint: any) =>
        hint &&
        Number.isInteger(hint.level) &&
        hint.level >= 0 &&
        hint.level <= 3 &&
        typeof hint.text === 'string',
      ).map((hint: any) => ({
        level: hint.level as 0 | 1 | 2 | 3,
        text: hint.text.slice(0, 500),
        wasFallback: Boolean(hint.wasFallback),
      }))
    : undefined;
  const result = data.sessionResult && typeof data.sessionResult === 'object'
    ? data.sessionResult as LearningSession['sessionResult']
    : undefined;
  const validResult = result &&
    ['correct', 'incorrect', 'skipped', 'partial'].includes(result.outcome) &&
    typeof result.feedback === 'string' &&
    typeof result.detailNote === 'string' &&
    typeof result.summaryLine === 'string'
    ? {
        outcome: result.outcome,
        feedback: result.feedback.slice(0, 1000),
        detailNote: result.detailNote.slice(0, 1000),
        summaryLine: result.summaryLine.slice(0, 1000),
        correctOptionId: typeof result.correctOptionId === 'string' ? result.correctOptionId.slice(0, 120) : null,
      }
    : undefined;

  return {
    sessionId,
    learnerId: String(data.learnerId ?? ''),
    sessionType: data.sessionType,
    objectiveId: typeof data.objectiveId === 'string' && data.objectiveId ? data.objectiveId : undefined,
    stage: data.stage,
    status: data.status,
    currentIndex: clampNumber(data.currentIndex, 0, 200),
    draftInput: typeof data.draftInput === 'string' ? data.draftInput.slice(0, 2000) : '',
    hintsRevealed: clampNumber(data.hintsRevealed ?? 0, 0, 10),
    diagnosticAnswers,
    diagnosticTaskRefs,
    activeQuestionId: typeof data.activeQuestionId === 'string' && data.activeQuestionId ? data.activeQuestionId.slice(0, 120) : undefined,
    activeTaskVersionId: typeof data.activeTaskVersionId === 'string' && data.activeTaskVersionId ? data.activeTaskVersionId.slice(0, 120) : undefined,
    sessionExposedQuestionIds: safeStringArray(data.sessionExposedQuestionIds, 100, 120),
    sessionVariantFamilyIds: safeStringArray(data.sessionVariantFamilyIds, 100, 120),
    sessionFormats: safeStringArray(data.sessionFormats, 100, 40),
    retries: clampNumber(data.retries ?? 0, 0, 100),
    uncertaintyCount: clampNumber(data.uncertaintyCount ?? 0, 0, 100),
    deliveredAt: typeof data.deliveredAt === 'string' ? data.deliveredAt.slice(0, 40) : undefined,
    showBreakPrompt: Boolean(data.showBreakPrompt),
    revealedHints,
    practisedCount: clampNumber(data.practisedCount ?? 0, 0, 200),
    independentTriesCount: clampNumber(data.independentTriesCount ?? 0, 0, 200),
    skippedCount: clampNumber(data.skippedCount ?? 0, 0, 200),
    sessionResult: validResult,
    startedAt: typeof data.startedAt === 'string' ? data.startedAt : updatedAt,
    updatedAt,
  };
}

export async function saveCloudLearningSession(
  uidRaw: string,
  session: LearningSession,
): Promise<void> {
  const uid = sanitizeId(uidRaw, 'user');
  const sessionId = sanitizeId(session.sessionId, 'sess');
  const path = `learningSessions/${sessionId}`;
  const diagnosticAnswers = Object.fromEntries(
    Object.entries(session.diagnosticAnswers ?? {}).slice(0, 100).map(([key, answer]) => [
      sanitizeId(key, 'diag'),
      {
        outcome: clampText(answer.outcome, 40),
        objectiveId: sanitizeId(answer.objectiveId, 'obj'),
        isSkipped: Boolean(answer.isSkipped),
      },
    ]),
  );
  const diagnosticTaskRefs = (session.diagnosticTaskRefs ?? []).slice(0, 20).map((ref) => ({
    questionId: clampText(ref.questionId, 120),
    taskVersionId: clampText(ref.taskVersionId, 120),
    objectiveId: clampText(ref.objectiveId, 80),
    stage: ref.stage,
  }));
  const sessionResult = session.sessionResult
    ? {
        outcome: session.sessionResult.outcome,
        feedback: clampText(session.sessionResult.feedback, 1000),
        detailNote: clampText(session.sessionResult.detailNote, 1000),
        summaryLine: clampText(session.sessionResult.summaryLine, 1000),
        correctOptionId: session.sessionResult.correctOptionId
          ? clampText(session.sessionResult.correctOptionId, 120)
          : null,
      }
    : undefined;
  try {
    const sessionData: Record<string, unknown> = {
      sessionId,
      ownerId: uid,
      learnerId: sanitizeId(session.learnerId, 'learner'),
      sessionType: session.sessionType,
      objectiveId: session.objectiveId ? sanitizeId(session.objectiveId, 'none') : '',
      stage: clampText(session.stage, 40),
      status: session.status,
      currentIndex: clampNumber(session.currentIndex, 0, 200),
      draftInput: clampText(session.draftInput ?? '', 2000),
      hintsRevealed: clampNumber(session.hintsRevealed ?? 0, 0, 10),
      diagnosticAnswers,
      diagnosticTaskRefs,
      activeQuestionId: clampText(session.activeQuestionId ?? '', 120),
      activeTaskVersionId: clampText(session.activeTaskVersionId ?? '', 120),
      sessionExposedQuestionIds: (session.sessionExposedQuestionIds ?? []).slice(0, 100).map((id) => clampText(id, 120)),
      sessionVariantFamilyIds: (session.sessionVariantFamilyIds ?? []).slice(0, 100).map((id) => clampText(id, 120)),
      sessionFormats: (session.sessionFormats ?? []).slice(0, 100).map((format) => clampText(format, 40)),
      retries: clampNumber(session.retries ?? 0, 0, 100),
      uncertaintyCount: clampNumber(session.uncertaintyCount ?? 0, 0, 100),
      deliveredAt: clampText(session.deliveredAt ?? '', 40),
      showBreakPrompt: Boolean(session.showBreakPrompt),
      revealedHints: (session.revealedHints ?? []).slice(0, 4).map((hint) => ({
        level: clampNumber(hint.level, 0, 3),
        text: clampText(hint.text, 500),
        wasFallback: Boolean(hint.wasFallback),
      })),
      practisedCount: clampNumber(session.practisedCount ?? 0, 0, 200),
      independentTriesCount: clampNumber(session.independentTriesCount ?? 0, 0, 200),
      skippedCount: clampNumber(session.skippedCount ?? 0, 0, 200),
      startedAt: clampText(session.startedAt, 40),
      updatedAt: serverTimestamp(),
    };
    if (sessionResult) sessionData.sessionResult = sessionResult;
    await setDoc(doc(db, 'learningSessions', sessionId), sessionData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCloudLearningSession(
  uidRaw: string,
  sessionIdRaw: string,
): Promise<LearningSession | null> {
  const uid = sanitizeId(uidRaw, 'user');
  const sessionId = sanitizeId(sessionIdRaw, 'sess');
  const path = `learningSessions/${sessionId}`;
  try {
    const snapshot = await getDoc(doc(db, 'learningSessions', sessionId));
    if (!snapshot.exists()) return null;
    const data = snapshot.data();
    if (data.ownerId !== uid || !isRestorableLearningSessionRecord(data.sessionType, data.stage, data.status)) return null;
    const updatedAt = data.updatedAt?.toDate
      ? data.updatedAt.toDate().toISOString()
      : new Date().toISOString();
    return mapLearningSessionSnapshot(sessionId, data, updatedAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadCloudPausedSessions(
  uidRaw: string,
  learnerIdRaw: string,
): Promise<LearningSession[]> {
  const uid = sanitizeId(uidRaw, 'user');
  const learnerId = sanitizeId(learnerIdRaw, 'learner');
  const path = 'learningSessions';
  try {
    // Filter by owner in Firestore so the query is compatible with owner-scoped rules.
    // Learner/status filtering is done locally to avoid requiring a composite index.
    const snap = await getDocs(
      query(collection(db, 'learningSessions'), where('ownerId', '==', uid), limit(100)),
    );
    const sessions: LearningSession[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (
        data.ownerId !== uid ||
        data.learnerId !== learnerId ||
        data.status !== 'paused' ||
        !isRestorableLearningSessionRecord(data.sessionType, data.stage, data.status)
      ) return;
      const updatedAt = data.updatedAt?.toDate
        ? data.updatedAt.toDate().toISOString()
        : new Date().toISOString();
      sessions.push({
        ...mapLearningSessionSnapshot(docSnap.id, data, updatedAt),
        learnerId,
        status: 'paused',
      });
    });
    return sessions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 12);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteCloudLearningSession(sessionIdRaw: string): Promise<void> {
  const sessionId = sanitizeId(sessionIdRaw, 'sess');
  const path = `learningSessions/${sessionId}`;
  try {
    await deleteDoc(doc(db, 'learningSessions', sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudConsentRecord(
  uidRaw: string,
  consent: ConsentRecord,
): Promise<void> {
  const uid = sanitizeId(uidRaw, 'user');
  const consentId = sanitizeId(consent.consentId, 'consent');
  const path = `consentRecords/${consentId}`;
  try {
    await setDoc(doc(db, 'consentRecords', consentId), {
      consentId,
      ownerId: uid,
      learnerId: sanitizeId(consent.learnerId, 'learner'),
      coreLearningConsent: consent.coreLearningConsent,
      aiSimulationNoticeAccepted: consent.aiSimulationNoticeAccepted,
      contextStatus: consent.contextStatus,
      policyVersion: clampText(consent.policyVersion, 40),
      status: consent.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudAIProvenance(
  uidRaw: string,
  record: AIProvenanceRecord,
): Promise<void> {
  const uid = sanitizeId(uidRaw, 'user');
  const requestId = sanitizeId(record.requestId, 'req');
  const path = `aiProvenanceLogs/${requestId}`;
  try {
    await setDoc(doc(db, 'aiProvenanceLogs', requestId), {
      requestId,
      ownerId: uid,
      schemaVersion: record.schemaVersion,
      correlationId: clampText(record.correlationId, 80),
      taskVersionId: clampText(record.taskVersionId, 80),
      hintLevel: clampNumber(record.hintLevel, 0, 4),
      providerId: record.providerId,
      status: record.status,
      fallbackUsed: record.fallbackUsed,
      validationOutcome: record.validationOutcome,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveCloudCustomDraftTask(
  reviewerUidRaw: string,
  task: CustomDraftTask,
): Promise<void> {
  const authorId = sanitizeId(reviewerUidRaw, 'reviewer');
  const taskId = sanitizeId(task.id, 'draft');
  const path = `customDraftTasks/${taskId}`;
  try {
    await setDoc(doc(db, 'customDraftTasks', taskId), {
      id: taskId,
      objectiveId: sanitizeId(task.objectiveId, 'obj'),
      title: clampText(task.title, 120),
      prompt: clampText(task.prompt, 500),
      interactionType: task.interactionType,
      canonicalAnswer: clampText(task.canonicalAnswer, 60),
      status: 'draft',
      authorId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveCloudContentReview(
  reviewerUidRaw: string,
  reviewerEmail: string,
  payload: {
    objectiveId: string;
    status: ContentLifecycleStatus;
    notes: string;
    misconceptionFlag: boolean;
    noMoeClaimVerified: boolean;
  },
): Promise<void> {
  const reviewerId = sanitizeId(reviewerUidRaw, 'reviewer');
  const objId = sanitizeId(payload.objectiveId, 'obj');
  const reviewId = sanitizeId(`rev_${objId}`, 'rev');
  const path = `contentReviews/${reviewId}`;
  try {
    const ref = doc(db, 'contentReviews', reviewId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        status: payload.status,
        notes: clampText(payload.notes, MAX_REVIEW_NOTE_LENGTH),
        misconceptionFlag: payload.misconceptionFlag,
        noMoeClaimVerified: payload.noMoeClaimVerified,
        reviewerId,
        reviewerEmail: clampText(reviewerEmail, MAX_EMAIL_LENGTH),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        reviewId,
        objectiveId: objId,
        status: payload.status,
        notes: clampText(payload.notes, MAX_REVIEW_NOTE_LENGTH),
        misconceptionFlag: payload.misconceptionFlag,
        noMoeClaimVerified: payload.noMoeClaimVerified,
        reviewerId,
        reviewerEmail: clampText(reviewerEmail, MAX_EMAIL_LENGTH),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudAdaptiveConfig(
  adminUidRaw: string,
  config: AdaptiveConfig,
): Promise<void> {
  const uid = sanitizeId(adminUidRaw, 'admin');
  const path = 'platformSettings/adaptiveConfig';
  try {
    await setDoc(doc(db, 'platformSettings', 'adaptiveConfig'), {
      independentWeight: clampNumber(config.independentWeight, 0.5, 1.0),
      hintPenalty: clampNumber(config.hintPenalty, 0, 0.5),
      consolidatingThreshold: clampNumber(config.consolidatingThreshold, 0.4, 0.9),
      demonstratedThreshold: clampNumber(config.demonstratedThreshold, 0.65, 1.0),
      spacedReviewDays: clampNumber(config.spacedReviewDays, 1, 30),
      enforceNoSelfRating: config.enforceNoSelfRating,
      showSimulatedAiLabel: config.showSimulatedAiLabel,
      showNoMoeDisclaimer: config.showNoMoeDisclaimer,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function writeCloudAuditLog(
  actorUidRaw: string,
  actorRole: UserRole,
  action: string,
  targetId: string,
  summary: string,
): Promise<void> {
  const logId = sanitizeId(`log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, 'log');
  const path = `auditLogs/${logId}`;
  try {
    await setDoc(doc(db, 'auditLogs', logId), {
      logId,
      actorId: sanitizeId(actorUidRaw, 'actor'),
      actorRole,
      action: clampText(action, 100),
      targetId: clampText(targetId, 128),
      summary: clampText(summary, MAX_AUDIT_SUMMARY_LENGTH),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
