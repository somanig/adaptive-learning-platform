/** A daily task is short on purpose: three objectives, three questions each. */
export const DAILY_FOCUS_LIMIT = 3;
export const DAILY_QUESTIONS_PER_FOCUS = 3;

export interface DailyFocusEvidence {
  objectiveId: string;
  /** Learning engine strength, 0 to 1. Only the engine writes it. */
  strength: number;
  lastSeen: string;
  nextReviewAt: string | null;
}

export type DailyFocusReason = 'revisit' | 'keep_practising' | 'first_steps';

export interface DailyFocus {
  objectiveId: string;
  reason: DailyFocusReason;
}

export interface DailyPlan {
  date: string;
  targetQuestions: number;
  focuses: DailyFocus[];
}

export interface DailyPlanInput {
  /** Singapore calendar date, YYYY-MM-DD. */
  date: string;
  nowIso?: string;
  evidence: readonly DailyFocusEvidence[];
  /** Objectives used when the learner has no mastery yet, taken from the curriculum. */
  starterObjectiveIds?: readonly string[];
  focusLimit?: number;
  questionsPerFocus?: number;
}

function revisitIsDue(evidence: DailyFocusEvidence, nowMs: number): boolean {
  if (evidence.nextReviewAt === null) return false;
  const due = Date.parse(evidence.nextReviewAt);
  return Number.isFinite(due) && due <= nowMs;
}

function strengthOf(evidence: DailyFocusEvidence): number {
  return Number.isFinite(evidence.strength) ? evidence.strength : 0;
}

// Revisits first, then the lowest strength, then the longest untouched. The
// objective id breaks ties so the same data always gives the same task.
function compareCandidates(nowMs: number) {
  return (left: DailyFocusEvidence, right: DailyFocusEvidence): number => {
    const dueOrder = Number(!revisitIsDue(left, nowMs)) - Number(!revisitIsDue(right, nowMs));
    if (dueOrder !== 0) return dueOrder;
    const strengthOrder = strengthOf(left) - strengthOf(right);
    if (strengthOrder !== 0) return strengthOrder;
    const seenOrder = left.lastSeen.localeCompare(right.lastSeen);
    if (seenOrder !== 0) return seenOrder;
    return left.objectiveId.localeCompare(right.objectiveId);
  };
}

/**
 * Builds one short daily task. The task is chosen from learning engine evidence
 * only, so it never ranks a child, and it never labels one as weak.
 */
export function buildDailyPlan(input: DailyPlanInput): DailyPlan {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error('date must be a YYYY-MM-DD calendar date.');
  }
  const focusLimit = input.focusLimit ?? DAILY_FOCUS_LIMIT;
  const questionsPerFocus = input.questionsPerFocus ?? DAILY_QUESTIONS_PER_FOCUS;
  if (!Number.isInteger(focusLimit) || focusLimit < 0) {
    throw new Error('focusLimit must be a whole number of at least 0.');
  }
  if (!Number.isInteger(questionsPerFocus) || questionsPerFocus < 1) {
    throw new Error('questionsPerFocus must be a whole number of at least 1.');
  }
  const nowMs = Date.parse(input.nowIso ?? `${input.date}T00:00:00.000Z`);
  if (!Number.isFinite(nowMs)) throw new Error('nowIso must be a valid timestamp.');

  const seen = new Set<string>();
  const candidates = input.evidence
    .filter((evidence) => {
      if (typeof evidence.objectiveId !== 'string' || !evidence.objectiveId) return false;
      if (seen.has(evidence.objectiveId)) return false;
      seen.add(evidence.objectiveId);
      return true;
    })
    .sort(compareCandidates(nowMs));

  let focuses: DailyFocus[] = candidates.slice(0, focusLimit).map((evidence) => ({
    objectiveId: evidence.objectiveId,
    reason: revisitIsDue(evidence, nowMs) ? 'revisit' : 'keep_practising',
  }));
  if (focuses.length === 0) {
    const starters = [...new Set(input.starterObjectiveIds ?? [])]
      .filter((objectiveId) => typeof objectiveId === 'string' && objectiveId.length > 0)
      .slice(0, focusLimit);
    focuses = starters.map((objectiveId) => ({ objectiveId, reason: 'first_steps' }));
  }

  return { date: input.date, targetQuestions: focuses.length * questionsPerFocus, focuses };
}
