import type { AttemptRecord } from './ports';

const SGT_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function toSingaporeDate(timestamp: string): string | null {
  const trimmed = timestamp.trim();
  if (!trimmed) return null;
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)
    ? `${trimmed.replace(' ', 'T')}Z`
    : trimmed;
  const ms = Date.parse(normalized);
  if (Number.isNaN(ms)) return null;
  return new Date(ms + SGT_OFFSET_MS).toISOString().slice(0, 10);
}

export function computePoints(attempts: readonly Pick<AttemptRecord, 'id' | 'outcome'>[]): number {
  const seen = new Set<string>();
  let points = 0;
  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i]!;
    if (seen.has(attempt.id)) continue;
    seen.add(attempt.id);
    if (attempt.outcome === 'correct') points += 10;
    else if (attempt.outcome === 'incorrect') points += 4;
  }
  return points;
}

export function computeDailyStreak(
  attempts: readonly Pick<AttemptRecord, 'outcome' | 'at'>[],
  now: Date = new Date(),
): number {
  const activeDates = new Set<string>();
  for (const attempt of attempts) {
    if (attempt.outcome !== 'correct' && attempt.outcome !== 'incorrect') continue;
    const date = toSingaporeDate(attempt.at);
    if (date) activeDates.add(date);
  }
  if (activeDates.size === 0) return 0;

  const todaySgt = new Date(now.getTime() + SGT_OFFSET_MS).toISOString().slice(0, 10);
  const yesterdaySgt = new Date(now.getTime() + SGT_OFFSET_MS - DAY_MS).toISOString().slice(0, 10);

  let cursorMs: number;
  if (activeDates.has(todaySgt)) {
    cursorMs = Date.parse(`${todaySgt}T00:00:00Z`);
  } else if (activeDates.has(yesterdaySgt)) {
    cursorMs = Date.parse(`${yesterdaySgt}T00:00:00Z`);
  } else {
    return 0;
  }

  let streak = 0;
  while (activeDates.has(new Date(cursorMs).toISOString().slice(0, 10))) {
    streak += 1;
    cursorMs -= DAY_MS;
  }
  return streak;
}
