import type { AdaptiveConfig, ObjectiveProgressRecord } from '../content/types/domain';
import { masteryStrength } from './masteryModel';
import { updateObjectiveLearningState } from './stateTransitions';
import type { AttemptEvidence, LearningMode, MasteryRecord } from './ports';
export function canConfirmMastery(attempt: AttemptEvidence): boolean {
  return (
    attempt.sessionKind === 'check' &&
    attempt.itemSource === 'bank' &&
    attempt.itemReleased === true
  );
}
export function modeForAttempt(attempt: AttemptEvidence): LearningMode {
  if (attempt.mode) return attempt.mode;
  if (attempt.sessionKind === 'diagnostic') return 'diagnostic';
  if (attempt.sessionKind === 'check') return 'independent';
  return 'guided';
}
function capUnconfirmedHistory(
  progress: ObjectiveProgressRecord,
): ObjectiveProgressRecord['stateHistory'] {
  const history = [...progress.stateHistory];
  const last = history[history.length - 1];
  if (last && last.state === 'demonstrated_independently') {
    history[history.length - 1] = {
      ...last,
      state: 'approaching_independent',
      reason:
        'Practice evidence supports approaching independence; a released check is needed to confirm mastery.',
    };
  }
  return history;
}
export function applyAttemptToProgress(
  existing: ObjectiveProgressRecord | undefined,
  attempt: AttemptEvidence,
  config: AdaptiveConfig,
  nowIso: string = attempt.at,
): ObjectiveProgressRecord {
  const updated = updateObjectiveLearningState({
    existing,
    objectiveId: attempt.objectiveId,
    mode: modeForAttempt(attempt),
    correct: attempt.correct,
    isSkipped: attempt.skipped,
    isInvalidFormat: attempt.isInvalidFormat,
    isUnavailable: attempt.isUnavailable,
    hintsUsed: attempt.hintsUsed,
    maxHintLevel: attempt.maxHintLevel,
    misconceptionCode: attempt.misconceptionCode,
    resolvesMisconceptionCodes: attempt.resolvesMisconceptionCodes,
    practiceMethod: attempt.practiceMethod,
    evidenceGroupId:
      attempt.evidenceGroupId ?? `${attempt.sessionKind}:${attempt.attemptId}`,
    spacedReviewDays: config.spacedReviewDays,
    ruleVersion: config.slpAlgorithmVersion,
    nowIso,
  });
  if (canConfirmMastery(attempt)) return updated;
  const alreadyConfirmed =
    existing?.status === 'demonstrated_independently' &&
    existing.hasHistoricalDemonstration === true;
  if (alreadyConfirmed) {
    return updated.nextReviewDueAt === existing?.nextReviewDueAt
      ? updated
      : { ...updated, nextReviewDueAt: existing?.nextReviewDueAt };
  }
  if (updated.status !== 'demonstrated_independently') return updated;
  return {
    ...updated,
    status: 'approaching_independent',
    hasHistoricalDemonstration: false,
    nextReviewDueAt: existing?.nextReviewDueAt,
    stateHistory: capUnconfirmedHistory(updated),
  };
}
export function createMasteryRecord(
  learnerId: string,
  objectiveId: string,
  progress: ObjectiveProgressRecord,
): MasteryRecord {
  return {
    learnerId,
    objectiveId,
    state: progress.status,
    evidenceCount: progress.attempts,
    lastSeen: progress.lastObservedAt,
    nextReviewAt: progress.nextReviewDueAt ?? null,
    strength: masteryStrength(progress),
    progress,
  };
}
