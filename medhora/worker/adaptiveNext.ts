import type { LearningState } from '../../api/content/types/domain';
import { studentFacingStateLabel } from '../../api/learning/labels';

// The engine's choice of what to practise next, with the reason stored beside the
// pick so a parent can read why the work came up. Rules run in a fixed order:
// a due review, then an objective with recent mistakes, then something new, then
// keeping a secure objective fresh. The screen never invents the reason text.

export type AdaptiveRuleId = 'revisit_due' | 'needs_work' | 'new_objective' | 'keep_strong';

export type ObjectiveEvidence = {
  curriculumId: string;
  subject: string;
  topic: string;
  code: string;
  title: string;
  attempts: number;
  correct: number;
  lastAttemptAt: string | null;
  masteryState: LearningState | null;
  nextReviewAt: string | null;
};

export type AdaptivePick = {
  curriculumId: string;
  subject: string;
  topic: string;
  code: string;
  title: string;
  ruleId: AdaptiveRuleId;
  reason: string;
  parentReason: string;
  masteryLabel: string | null;
};

const NEEDS_WORK_ACCURACY = 0.6;

function accuracy(evidence: ObjectiveEvidence): number {
  return evidence.attempts === 0 ? 0 : evidence.correct / evidence.attempts;
}

function earliest(first: string | null, second: string | null): string | null {
  if (!first) return second;
  if (!second) return first;
  return first < second ? first : second;
}

function pick(evidence: ObjectiveEvidence, ruleId: AdaptiveRuleId): AdaptivePick {
  const label = evidence.masteryState ? studentFacingStateLabel(evidence.masteryState) : null;
  const base = {
    curriculumId: evidence.curriculumId,
    subject: evidence.subject,
    topic: evidence.topic,
    code: evidence.code,
    title: evidence.title,
    ruleId,
    masteryLabel: label,
  };
  if (ruleId === 'revisit_due') {
    return {
      ...base,
      reason: `Let's bring back ${evidence.topic}. It is ready for another look.`,
      parentReason: `A review of ${evidence.code} was due on ${evidence.nextReviewAt}, so the engine picked it first.`,
    };
  }
  if (ruleId === 'needs_work') {
    return {
      ...base,
      reason: `Let's try ${evidence.topic} again. You got ${evidence.correct} of ${evidence.attempts} right last time.`,
      parentReason: `Recent answers on ${evidence.code} were ${evidence.correct} of ${evidence.attempts}, so the engine returns to it before adding new work.`,
    };
  }
  if (ruleId === 'new_objective') {
    return {
      ...base,
      reason: `Something new today: ${evidence.topic}.`,
      parentReason: `There is no practice saved for ${evidence.code} yet, so it comes next in curriculum order.`,
    };
  }
  return {
    ...base,
    reason: `Keep ${evidence.topic} strong with a quick reminder.`,
    parentReason: `${evidence.code} is going well and was last practised on ${evidence.lastAttemptAt}, so the engine keeps it fresh with one reminder.`,
  };
}

export function chooseNextObjective(
  evidence: readonly ObjectiveEvidence[],
  nowIso: string,
): AdaptivePick | null {
  if (evidence.length === 0) return null;

  const dueReviews = evidence
    .filter((item) => item.nextReviewAt !== null && item.nextReviewAt <= nowIso)
    .sort((left, right) => (left.nextReviewAt! < right.nextReviewAt! ? -1 : 1) || left.code.localeCompare(right.code));
  if (dueReviews.length > 0) return pick(dueReviews[0]!, 'revisit_due');

  const needsWork = evidence
    .filter((item) => item.attempts > 0 && accuracy(item) < NEEDS_WORK_ACCURACY)
    .sort((left, right) => accuracy(left) - accuracy(right)
      || right.attempts - left.attempts
      || left.code.localeCompare(right.code));
  if (needsWork.length > 0) return pick(needsWork[0]!, 'needs_work');

  const unseen = evidence
    .filter((item) => item.attempts === 0 && item.masteryState === null)
    .sort((left, right) => left.code.localeCompare(right.code));
  if (unseen.length > 0) return pick(unseen[0]!, 'new_objective');

  const steady = evidence
    .filter((item) => item.attempts > 0 && item.lastAttemptAt !== null)
    .sort((left, right) => earliest(left.lastAttemptAt, right.lastAttemptAt) === left.lastAttemptAt ? -1 : 1);
  if (steady.length > 0) return pick(steady[0]!, 'keep_strong');

  return pick(evidence[0]!, 'new_objective');
}
