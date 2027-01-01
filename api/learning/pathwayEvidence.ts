import type { AttemptEvidence } from './ports';
import { canConfirmMastery } from './rules';
import type { PathwayEvidenceRule, PathwayObjectiveState } from './pathwayPlan';

// One step, one question: does the saved evidence meet this step's rule?
// A practice answer can move a route along, but only a released bank check can
// finish a step that claims independence.

export type PathwayEvidence = {
  attempts: readonly AttemptEvidence[];
  mastery: readonly PathwayObjectiveState[];
  nowIso: string;
};

export type StepEvidenceVerdict = {
  met: boolean;
  reason: string;
};

function countsAsCorrect(attempt: AttemptEvidence, objectiveId: string): boolean {
  return (
    attempt.objectiveId === objectiveId &&
    attempt.correct === true &&
    attempt.skipped !== true &&
    attempt.isInvalidFormat !== true &&
    attempt.isUnavailable !== true
  );
}

export function countCorrectAttempts(
  attempts: readonly AttemptEvidence[],
  objectiveId: string,
): number {
  return attempts.filter((attempt) => countsAsCorrect(attempt, objectiveId)).length;
}

function confirmingAttempts(
  attempts: readonly AttemptEvidence[],
  objectiveId: string,
): AttemptEvidence[] {
  return attempts.filter(
    (attempt) => attempt.objectiveId === objectiveId && canConfirmMastery(attempt),
  );
}

export function evaluateStepRule(
  rule: PathwayEvidenceRule,
  evidence: PathwayEvidence,
): StepEvidenceVerdict {
  if (rule.kind === 'practice_volume') {
    const correct = countCorrectAttempts(evidence.attempts, rule.objectiveId);
    return {
      met: correct >= rule.requiredCorrect,
      reason: `${correct} of ${rule.requiredCorrect} correct answers saved for this objective.`,
    };
  }
  if (rule.kind === 'confirm_mastery') {
    const confirming = confirmingAttempts(evidence.attempts, rule.objectiveId);
    return {
      met: confirming.length > 0,
      reason:
        confirming.length > 0
          ? 'A released bank check answered for this objective.'
          : 'This step needs a correct answer in a check session on a released bank question.',
    };
  }
  const due = Date.parse(rule.dueAt);
  const passed = confirmingAttempts(evidence.attempts, rule.objectiveId).some((attempt) => {
    const at = Date.parse(attempt.at);
    return !Number.isNaN(at) && !Number.isNaN(due) && at > due;
  });
  return {
    met: passed,
    reason: passed
      ? 'A released bank check answered after the revisit came due.'
      : `This step needs a released bank check answered after ${rule.dueAt}.`,
  };
}
