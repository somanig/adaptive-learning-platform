import type {
  EvidenceConfidence,
  HintLevel,
  LearningState,
  ObjectiveProgressRecord,
  PracticeMethod,
} from '../content/types/domain';
import { EMPTY_CRITERIA, createEmptyProgress, evaluateEvidenceCriteria } from './progress';
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_RULE_VERSION = 'slp-ws02-v0.7-qualitative';
export interface StateUpdateInput {
  existing: ObjectiveProgressRecord | undefined;
  objectiveId: string;
  mode: 'guided' | 'independent' | 'diagnostic' | 'transfer' | 'retention';
  correct: boolean;
  isSkipped?: boolean;
  isInvalidFormat?: boolean;
  isUnavailable?: boolean;
  hintsUsed: number;
  maxHintLevel?: HintLevel;
  retries?: number;
  misconceptionCode?: string;
  resolvesMisconceptionCodes?: string[];
  practiceMethod?: PracticeMethod;
  evidenceGroupId: string;
  spacedReviewDays?: number;
  ruleVersion?: string;
  nowIso?: string;
}
export function updateObjectiveLearningState(
  input: StateUpdateInput,
): ObjectiveProgressRecord {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const nowMs = Date.parse(nowIso);
  const ruleVersion = input.ruleVersion ?? DEFAULT_RULE_VERSION;
  const prev = input.existing
    ? {
        ...input.existing,
        criteria: input.existing.criteria ?? { ...EMPTY_CRITERIA },
        evidenceGroupIds: [...(input.existing.evidenceGroupIds ?? [])],
        practiceMethodsUsed: [...(input.existing.practiceMethodsUsed ?? [])],
        stateHistory: [...(input.existing.stateHistory ?? [])],
        misconceptionTags: [...(input.existing.misconceptionTags ?? [])],
        distinctEvidenceGroups:
          input.existing.distinctEvidenceGroups ??
          (input.existing.evidenceGroupIds?.length ?? 0),
        transferCorrect: input.existing.transferCorrect ?? 0,
        transferTotal: input.existing.transferTotal ?? 0,
        retentionCorrect: input.existing.retentionCorrect ?? 0,
        retentionTotal: input.existing.retentionTotal ?? 0,
        skippedCount: input.existing.skippedCount ?? 0,
        maxHintLevelUsed: input.existing.maxHintLevelUsed ?? 0,
        hasHistoricalDemonstration:
          input.existing.hasHistoricalDemonstration ??
          input.existing.status === 'demonstrated_independently',
        lastObservedAt:
          input.existing.lastObservedAt ?? input.existing.updatedAt ?? nowIso,
      }
    : createEmptyProgress(input.objectiveId, nowIso);
  if (input.isUnavailable) return prev;
  if (input.isSkipped || input.isInvalidFormat) {
    return {
      ...prev,
      skippedCount: prev.skippedCount + (input.isSkipped ? 1 : 0),
      lastObservedAt: nowIso,
      updatedAt: nowIso,
    };
  }
  const supportLevel: HintLevel =
    input.maxHintLevel ??
    (input.hintsUsed > 0 ? (Math.min(4, input.hintsUsed) as HintLevel) : 0);
  const isIndependentAttempt =
    (input.mode === 'independent' ||
      input.mode === 'transfer' ||
      input.mode === 'retention') &&
    input.hintsUsed === 0 &&
    supportLevel === 0;
  const groupSet = new Set(prev.evidenceGroupIds);
  if (!groupSet.has(input.evidenceGroupId)) groupSet.add(input.evidenceGroupId);
  const evidenceGroupIds = Array.from(groupSet);
  const practiceMethodsUsed = [...(prev.practiceMethodsUsed ?? [])];
  if (input.practiceMethod && !practiceMethodsUsed.includes(input.practiceMethod)) {
    practiceMethodsUsed.push(input.practiceMethod);
  }
  const isGuidedOrSupported =
    input.mode === 'guided' || (input.mode !== 'diagnostic' && !isIndependentAttempt);
  const guidedTotal = prev.guidedTotal + (isGuidedOrSupported ? 1 : 0);
  const guidedCorrect =
    prev.guidedCorrect + (isGuidedOrSupported && input.correct ? 1 : 0);
  const independentTotal =
    prev.independentTotal + (input.mode === 'independent' && isIndependentAttempt ? 1 : 0);
  const independentCorrect =
    prev.independentCorrect +
    (input.mode === 'independent' && isIndependentAttempt && input.correct ? 1 : 0);
  const transferTotal =
    prev.transferTotal + (input.mode === 'transfer' && isIndependentAttempt ? 1 : 0);
  const transferCorrect =
    prev.transferCorrect +
    (input.mode === 'transfer' && isIndependentAttempt && input.correct ? 1 : 0);
  const retentionTotal =
    prev.retentionTotal + (input.mode === 'retention' && isIndependentAttempt ? 1 : 0);
  const retentionCorrect =
    prev.retentionCorrect +
    (input.mode === 'retention' && isIndependentAttempt && input.correct ? 1 : 0);
  const attempts = prev.attempts + 1;
  const hintsUsed = prev.hintsUsed + Math.max(0, input.hintsUsed);
  const maxHintLevelUsed = Math.max(prev.maxHintLevelUsed, supportLevel) as HintLevel;
  const tagSet = new Set(prev.misconceptionTags);
  if (!input.correct && input.misconceptionCode) {
    tagSet.add(input.misconceptionCode);
  } else if (
    input.correct &&
    isIndependentAttempt &&
    input.resolvesMisconceptionCodes?.length
  ) {
    for (const code of input.resolvesMisconceptionCodes) {
      if (typeof code === 'string' && code.length > 0) tagSet.delete(code);
    }
  }
  const misconceptionTags = Array.from(tagSet).slice(0, 8);
  const intermediate: ObjectiveProgressRecord = {
    ...prev,
    attempts,
    distinctEvidenceGroups: evidenceGroupIds.length,
    guidedCorrect,
    guidedTotal,
    independentCorrect,
    independentTotal,
    transferCorrect,
    transferTotal,
    retentionCorrect,
    retentionTotal,
    hintsUsed,
    maxHintLevelUsed,
    misconceptionTags,
    evidenceGroupIds,
    practiceMethodsUsed,
    lastObservedAt: nowIso,
    updatedAt: nowIso,
  };
  const criteria = evaluateEvidenceCriteria(intermediate);
  let nextState: LearningState = prev.status;
  let transitionReason = '';
  let nextReviewDueAt = prev.nextReviewDueAt;
  let hasHistoricalDemonstration = prev.hasHistoricalDemonstration;
  if (input.mode === 'retention' && prev.hasHistoricalDemonstration) {
    if (input.correct && isIndependentAttempt) {
      nextState = 'demonstrated_independently';
      const extendedDays = Math.min(
        30,
        Math.round((input.spacedReviewDays ?? 10) * 1.5),
      );
      nextReviewDueAt = new Date(nowMs + extendedDays * DAY_MS).toISOString();
      transitionReason = `Delayed retrieval confirmed independently; revisit extended to ~${extendedDays} days.`;
    } else if (input.correct && !isIndependentAttempt) {
      nextState = 'retention_check_due';
      transitionReason =
        'Supported retrieval succeeded; a later unassisted check remains scheduled.';
    } else {
      const hadPriorRetentionMiss =
        prev.retentionTotal >= 1 && prev.retentionCorrect < prev.retentionTotal;
      nextState = hadPriorRetentionMiss ? 'refresh_needed' : 'retention_check_due';
      transitionReason = hadPriorRetentionMiss
        ? 'Follow-up retention evidence suggests a brief refresher (prior demonstration preserved in history).'
        : 'Single uncertain revisit check noted; prior demonstration preserved pending follow-up.';
    }
  } else if (input.mode === 'diagnostic') {
    nextState =
      prev.status === 'not_assessed' || prev.status === 'evidence_gathering'
        ? 'evidence_gathering'
        : prev.status;
    transitionReason =
      'Diagnostic evidence is provisional and does not count as guided practice or independent verification.';
  } else if (
    input.correct &&
    supportLevel > 0 &&
    (input.mode === 'independent' || input.mode === 'transfer' || input.mode === 'retention')
  ) {
    const establishedState = [
      'approaching_independent',
      'demonstrated_independently',
      'retention_check_due',
      'refresh_needed',
    ].includes(prev.status);
    nextState = establishedState ? prev.status : 'developing_with_support';
    transitionReason =
      'Correct response used task-specific support; record it as supported performance, not independent verification.';
  } else if (prev.status === 'demonstrated_independently' && !isIndependentAttempt) {
    nextState = prev.status;
    transitionReason = 'Supported evidence does not revoke a prior independent demonstration.';
  } else if (
    criteria.sufficientEvidence &&
    criteria.independenceMet &&
    criteria.varietyMet &&
    criteria.coverageMet &&
    criteria.consistencyMet &&
    criteria.noUnresolvedContradiction &&
    (criteria.transferMet || evidenceGroupIds.length >= 3) &&
    input.correct &&
    isIndependentAttempt
  ) {
    nextState = 'demonstrated_independently';
    hasHistoricalDemonstration = true;
    nextReviewDueAt = new Date(
      nowMs + (input.spacedReviewDays ?? 10) * DAY_MS,
    ).toISOString();
    transitionReason =
      'Qualitative criteria met across varied independent evidence groups without unresolved contradictions.';
  } else if (
    independentTotal >= 1 &&
    independentCorrect >= 1 &&
    (guidedCorrect >= 1 || evidenceGroupIds.length >= 2)
  ) {
    nextState = 'approaching_independent';
    transitionReason =
      'Promising independent evidence observed; additional variety or transfer check recommended.';
  } else if (
    guidedTotal >= 1 &&
    guidedCorrect >= 1 &&
    (hintsUsed > 0 || input.mode === 'guided')
  ) {
    nextState = 'developing_with_support';
    transitionReason =
      'Demonstrates steps with guided scaffolding; gradually fade hints toward an independent check.';
  } else if (attempts >= 2 && !input.correct) {
    nextState = prev.hasHistoricalDemonstration ? 'refresh_needed' : 'in_progress';
    transitionReason =
      'Additional instruction or a visual model refresher is helpful before another independent check.';
  } else if (evidenceGroupIds.length >= 1) {
    nextState = prev.status === 'not_assessed' ? 'evidence_gathering' : 'in_progress';
    transitionReason = 'Evidence gathering in progress; additional varied responses needed.';
  }
  let confidence: EvidenceConfidence = 'low';
  if (
    evidenceGroupIds.length >= 3 &&
    independentTotal >= 2 &&
    criteria.consistencyMet &&
    criteria.noUnresolvedContradiction
  ) {
    confidence = 'strong';
  } else if (
    evidenceGroupIds.length >= 2 &&
    independentTotal >= 1 &&
    criteria.consistencyMet &&
    criteria.noUnresolvedContradiction
  ) {
    confidence = 'moderate';
  }
  const legacyScore =
    attempts === 0
      ? 0
      : Number(
          Math.min(
            1,
            Math.max(
              0.1,
              (guidedCorrect + independentCorrect * 1.5 + transferCorrect * 1.8) /
                (guidedTotal + independentTotal * 1.5 + transferTotal * 1.8 + 0.5),
            ),
          ).toFixed(2),
        );
  const stateHistory = [...prev.stateHistory];
  if (nextState !== prev.status || stateHistory.length === 0) {
    stateHistory.push({
      state: nextState,
      changedAt: nowIso,
      reason: transitionReason || `Updated from ${input.mode} evidence.`,
      ruleVersion,
      evidenceGroupIds: evidenceGroupIds.slice(-4),
    });
  }
  return {
    ...intermediate,
    status: nextState,
    confidence,
    criteria,
    hasHistoricalDemonstration,
    nextReviewDueAt,
    stateHistory: stateHistory.slice(-20),
    evidenceScore: legacyScore,
  };
}
