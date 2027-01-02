import type { MonthlyGoal, MonthlySummary, MonthlyTopic } from './monthlySummaryPorts';

// TASK-078: the weekly parent summary, built from the monthly data the guardian
// module already keeps. It reuses the monthly read model instead of reading the
// child's tables again, and it never invents a per-week split it cannot see:
// numbers are labelled as month-to-date, and the week itself carries one praise,
// one thing to look at, and one goal.

const SINGAPORE_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const MONTH_NAMES: readonly string[] = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export interface WeekWindow {
  /** Monday of the week, as a date in Singapore time. */
  weekOf: string;
  fromIso: string;
  untilIso: string;
  label: string;
}

export interface WeeklyParentSummary {
  learnerId: string;
  weekOf: string;
  weekLabel: string;
  monthLabel: string;
  isEmpty: boolean;
  activity: { questions: number; correct: number; days: number; sessions: number };
  highlight: MonthlyTopic | null;
  needsLook: MonthlyTopic | null;
  nextGoal: MonthlyGoal | null;
  lines: string[];
}

function singaporeDate(iso: string): Date {
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) throw new RangeError('A valid timestamp is required.');
  return new Date(parsed + SINGAPORE_OFFSET_MS);
}

function mondayOf(date: Date): Date {
  const day = date.getUTCDay();
  const back = day === 0 ? 6 : day - 1;
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - back * DAY_MS);
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** The Monday-to-Sunday week, in Singapore time, that holds the given moment. */
export function weekWindowFor(momentIso: string): WeekWindow {
  const local = singaporeDate(momentIso);
  const monday = mondayOf(local);
  const from = new Date(monday.getTime() - SINGAPORE_OFFSET_MS);
  const until = new Date(from.getTime() + WEEK_MS);
  const day = monday.getUTCDate();
  const month = MONTH_NAMES[monday.getUTCMonth()] ?? 'Month';
  return {
    weekOf: isoDate(monday),
    fromIso: from.toISOString(),
    untilIso: until.toISOString(),
    label: `week of ${day} ${month} ${monday.getUTCFullYear()}`,
  };
}

function best(topic: MonthlyTopic | undefined): MonthlyTopic | null {
  if (!topic) return null;
  return {
    objectiveId: topic.objectiveId,
    title: topic.title,
    questions: topic.questions,
    correct: topic.correct,
    accuracyPercent: topic.accuracyPercent,
    word: topic.word,
  };
}

/**
 * Build the week's digest. The counts are the month so far, said out loud, so a
 * parent is never told a monthly number is a weekly one.
 */
export function buildWeeklyParentSummary(
  monthly: MonthlySummary,
  momentIso: string,
): WeeklyParentSummary {
  const window = weekWindowFor(momentIso);
  const highlight = best(monthly.strengths[0]);
  const needsLook = best(monthly.gaps[0]);
  const nextGoal = monthly.nextGoals[0] ?? null;
  const lines: string[] = [];

  if (monthly.isEmpty) {
    lines.push(`Nothing has been recorded in ${monthly.monthLabel} yet.`);
    lines.push('A short practice session this week is enough to start.');
  } else {
    lines.push(
      `This month so far: ${monthly.activity.questions} questions, ` +
        `${monthly.activity.days} ${monthly.activity.days === 1 ? 'day' : 'days'} of practice.`,
    );
    if (highlight) lines.push(`Worth praising: ${highlight.title} (${highlight.word.toLowerCase()}).`);
    if (needsLook) lines.push(`Worth a look together: ${needsLook.title} (${needsLook.word.toLowerCase()}).`);
    if (nextGoal) lines.push(`Next goal: ${nextGoal.goal}`);
  }

  return {
    learnerId: monthly.learnerId,
    weekOf: window.weekOf,
    weekLabel: window.label,
    monthLabel: monthly.monthLabel,
    isEmpty: monthly.isEmpty,
    activity: { ...monthly.activity },
    highlight,
    needsLook,
    nextGoal,
    lines,
  };
}
