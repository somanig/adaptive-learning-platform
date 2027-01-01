import type {
  EvaluationResult,
  EvidenceInterpretation,
  EvidenceRecord,
  HintLevel,
  InteractionType,
  PracticeItem,
  PracticeMethod,
  ResponseEvent,
  StudentResponse,
  TaskPurpose,
} from '../content/types/domain';
import type { StudentDeliveredQuestion } from '../content/types/questionBank';
export interface EvidenceBundleInput {
  sessionId: string;
  idempotencyKey: string;
  objectiveId: string;
  item: PracticeItem;
  deliveredQuestion?: StudentDeliveredQuestion;
  mode: 'guided' | 'independent' | 'diagnostic' | 'transfer' | 'retention';
  practiceMethod?: PracticeMethod;
  rawInput: string;
  outcome: 'correct' | 'incorrect' | 'skipped' | 'invalid_format' | 'partial';
  score: number;
  normalizedValue: string;
  feedback: string;
  isSkipped: boolean;
  isInvalidFormat: boolean;
  hintsUsed?: number;
  hintLevelUsed: HintLevel;
  retries?: number;
  deliveredAt?: string;
  evaluatorVersion?: string;
  evaluatorId?: string;
  misconceptionCode: string;
  ruleVersion: string;
  nowIso?: string;
}
export interface EvidenceBundle {
  response: StudentResponse;
  events: ResponseEvent[];
  evaluation: EvaluationResult;
  evidence: EvidenceRecord;
  interpretation: EvidenceInterpretation;
}
export function build6LayerEvidenceBundle(params: EvidenceBundleInput): EvidenceBundle {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const suffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const responseId = `resp_${suffix}`;
  const evaluationId = `eval_${suffix}`;
  const evidenceId = `ev_${suffix}`;
  const q = params.deliveredQuestion;
  const purpose: TaskPurpose = q?.purpose ?? params.item.purpose;
  const evaluatorVersion = params.evaluatorVersion ?? params.item.evaluator.evaluatorVersion;
  const evaluatorId = params.evaluatorId ?? params.item.evaluator.evaluatorId;
  const hintsUsedCount = Math.max(0, params.hintsUsed ?? (params.hintLevelUsed > 0 ? 1 : 0));
  const retriesCount = Math.max(0, params.retries ?? 0);
  const effectiveDeliveredAt = params.deliveredAt ?? q?.deliveredAt;
  const questionId = q?.questionId ?? params.item.id;
  const questionVersion = q?.questionVersion;
  const officialTopicId = q?.officialTopicId;
  const cohort = q?.cohort;
  const difficulty = q?.difficulty ?? params.item.difficulty;
  const difficultyVersion = q?.difficultyVersion;
  const response: StudentResponse = {
    responseId,
    idempotencyKey: params.idempotencyKey,
    sessionId: params.sessionId,
    objectiveId: params.objectiveId,
    taskId: questionId,
    taskVersionId: q?.taskVersionId ?? params.item.taskVersionId,
    questionId,
    questionVersion,
    officialTopicId,
    cohort,
    difficulty,
    difficultyVersion,
    deliveredAt: effectiveDeliveredAt,
    retries: retriesCount,
    evaluatorVersion,
    mode: params.mode,
    interactionType: (q?.format ?? params.item.interactionType) as InteractionType,
    rawInput: params.rawInput,
    isSkipped: params.isSkipped,
    isInvalidFormat: params.isInvalidFormat,
    createdAt: nowIso,
  };
  const events: ResponseEvent[] = [];
  if (params.isSkipped) {
    events.push({ eventId: `evt_skip_${suffix}`, responseId, sessionId: params.sessionId, eventType: 'skipped', createdAt: nowIso });
  } else if (params.isInvalidFormat) {
    events.push({ eventId: `evt_inv_${suffix}`, responseId, sessionId: params.sessionId, eventType: 'invalid_input', createdAt: nowIso });
  }
  const evaluation: EvaluationResult = {
    evaluationId,
    responseId,
    evaluatorId,
    evaluatorVersion,
    outcome: params.outcome,
    score: params.score,
    normalizedValue: params.normalizedValue,
    feedback: params.feedback,
    misconceptionCode: params.misconceptionCode,
    createdAt: nowIso,
  };
  const variantFamilyId = q?.variantFamilyId ?? params.item.variantFamilyId;
  const isIndependent =
    (params.mode === 'independent' || params.mode === 'transfer' || params.mode === 'retention') &&
    hintsUsedCount === 0 && params.hintLevelUsed === 0 && !params.isSkipped;
  const evidence: EvidenceRecord = {
    practiceMethod: params.practiceMethod,
    evidenceId,
    responseId,
    evaluationId,
    objectiveId: params.objectiveId,
    questionId,
    questionVersion,
    officialTopicId,
    cohort,
    difficulty,
    difficultyVersion,
    deliveredAt: effectiveDeliveredAt,
    retries: retriesCount,
    hintUsage: { count: hintsUsedCount, maxLevel: params.hintLevelUsed },
    variantFamilyId,
    evidenceGroupId: `${params.sessionId}:${variantFamilyId}`,
    purpose,
    independenceFlag: isIndependent,
    supportLevel: params.hintLevelUsed,
    correct: params.outcome === 'correct',
    isSkipped: params.isSkipped,
    slpDimensions: q?.slpDimensions ?? params.item.slpDimensions,
    createdAt: nowIso,
  };
  const interpretation: EvidenceInterpretation = {
    interpretationId: `interp_${suffix}`,
    evidenceId,
    objectiveId: params.objectiveId,
    slpDimension: (q?.slpDimensions ?? params.item.slpDimensions)[0] ?? 'conceptual_understanding',
    provisionalHypothesis: params.isSkipped
      ? 'Item skipped neutrally — no negative inference recorded.'
      : params.outcome === 'correct'
        ? evidence.independenceFlag
          ? 'Independent correct response supports objective readiness.'
          : 'Supported correct response — continue fading hints gently.'
        : params.misconceptionCode
          ? `Provisional reasoning pattern hypothesis (${params.misconceptionCode}). Confirm with varied tasks.`
          : 'Incorrect attempt logged as provisional evidence; avoid single-answer judgements.',
    misconceptionCode: params.misconceptionCode || undefined,
    internalConfidence: evidence.independenceFlag ? 'moderate' : 'low',
    ruleVersion: params.ruleVersion,
    createdAt: nowIso,
  };
  return { response, events, evaluation, evidence, interpretation };
}
