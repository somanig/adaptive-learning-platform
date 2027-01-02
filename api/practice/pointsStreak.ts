import type { PracticeAttempt } from './ports';

const SGT_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface PointsAttempt {
  id?: string;
  outcome: string;
  created_at: string;
}

/** Convert UTC or offset-aware timestamps into a Singapore calendar date. */
export function toSingaporeDate(timestamp: string): string | null {
  const trimmed = timestamp.trim();
  if (!trimmed) return null;
  const normalized = /^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2}$/.test(trimmed)
    ? `${trimmed.replace(' ', 'T')}Z`
    : trimmed;
  const ms = Date.parse(normalized);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms + SGT_OFFSET_MS).toISOString().slice(0, 10);
}

/** Awards 10 for correct, 4 for incorrect and 0 for skipped; each id counts once. */
export function computePoints(rows: readonly PointsAttempt[]): number {
  const seen = new Set<string>();
  let points = 0;
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i]!;
    const key = row.id ?? `idx-${i}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (row.outcome === 'correct') points += 10;
    else if (row.outcome === 'incorrect') points += 4;
  }
  return points;
}

/**
 * Consecutive Singapore dates that end today, or yesterday when today has no
 * activity yet, so a run stays alive until the day ends.
 */
export function streakEndingOn(dates: readonly string[], todaySgt: string): number {
  const todayMs = Date.parse(`${todaySgt}T00:00:00Z`);
  if (!Number.isFinite(todayMs)) throw new Error('todaySgt must be a YYYY-MM-DD date.');
  const active = new Set(dates);
  let cursorMs: number;
  if (active.has(todaySgt)) cursorMs = todayMs;
  else if (active.has(new Date(todayMs - DAY_MS).toISOString().slice(0, 10))) cursorMs = todayMs - DAY_MS;
  else return 0;

  let streak = 0;
  while (active.has(new Date(cursorMs).toISOString().slice(0, 10))) {
    streak += 1;
    cursorMs -= DAY_MS;
  }
  return streak;
}

export function computeDailyStreak(rows: readonly PointsAttempt[], now: Date = new Date()): number {
  if (!Number.isFinite(now.getTime())) throw new Error('now must be a valid date.');
  const activeDates = new Set<string>();
  for (const row of rows) {
    if (row.outcome !== 'correct' && row.outcome !== 'incorrect') continue;
    const date = toSingaporeDate(row.created_at);
    if (date) activeDates.add(date);
  }
  if (activeDates.size === 0) return 0;

  const todaySgt = new Date(now.getTime() + SGT_OFFSET_MS).toISOString().slice(0, 10);
  return streakEndingOn([...activeDates], todaySgt);
}

export function pointsForAttempts(attempts: readonly PracticeAttempt[]): number {
  return computePoints(attempts.map((attempt) => ({
    id: attempt.id, outcome: attempt.outcome, created_at: attempt.at,
  })));
}
export function streakForAttempts(attempts: readonly PracticeAttempt[], now: Date = new Date()): number {
  return computeDailyStreak(attempts.map((attempt) => ({
    id: attempt.id, outcome: attempt.outcome, created_at: attempt.at,
  })), now);
}
