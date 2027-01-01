import { streakEndingOn, toSingaporeDate } from './pointsStreak';
import type { PracticeAttempt } from './ports';

/** The Singapore calendar date of a moment. Singapore stays at UTC+8 all year. */
export function singaporeToday(now: Date): string {
  if (!Number.isFinite(now.getTime())) throw new Error('now must be a valid date.');
  const date = toSingaporeDate(now.toISOString());
  if (!date) throw new Error('now must be a valid date.');
  return date;
}

function assertTargetQuestions(targetQuestions: number): void {
  if (!Number.isInteger(targetQuestions) || targetQuestions < 0) {
    throw new Error('targetQuestions must be a whole number of at least 0.');
  }
}

/** Answered questions per Singapore date. A skipped answer is not work done. */
export function answeredCountsBySingaporeDate(
  attempts: readonly PracticeAttempt[],
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const attempt of attempts) {
    if (attempt.outcome !== 'correct' && attempt.outcome !== 'incorrect') continue;
    const date = toSingaporeDate(attempt.at);
    if (!date) continue;
    counts.set(date, (counts.get(date) ?? 0) + 1);
  }
  return counts;
}

/** Dates that met the daily target, oldest first. */
export function dailyCompletionDates(
  attempts: readonly PracticeAttempt[],
  targetQuestions: number,
): string[] {
  assertTargetQuestions(targetQuestions);
  if (targetQuestions === 0) return [];
  return [...answeredCountsBySingaporeDate(attempts).entries()]
    .filter(([, count]) => count >= targetQuestions)
    .map(([date]) => date)
    .sort();
}

export interface DailyProgress {
  today: string;
  answeredToday: number;
  completedToday: boolean;
  completionDates: string[];
  streakDays: number;
}

/**
 * Reads daily progress from the learner's own answered attempts. A day counts
 * when it reached the target, so the streak never rewards a single tap.
 */
export function dailyProgress(
  attempts: readonly PracticeAttempt[],
  now: Date,
  targetQuestions: number,
): DailyProgress {
  assertTargetQuestions(targetQuestions);
  const today = singaporeToday(now);
  const counts = answeredCountsBySingaporeDate(attempts);
  const completionDates = targetQuestions === 0
    ? []
    : [...counts.entries()]
        .filter(([, count]) => count >= targetQuestions)
        .map(([date]) => date)
        .sort();
  const answeredToday = counts.get(today) ?? 0;
  return {
    today,
    answeredToday,
    completedToday: targetQuestions > 0 && answeredToday >= targetQuestions,
    completionDates,
    streakDays: streakEndingOn(completionDates, today),
  };
}
