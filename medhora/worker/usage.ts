import type { Client } from '@libsql/client';

// TASK-084. Counts what the application itself records, once per week, and puts
// each number next to the weekly budget an administrator set for it. Provider
// quotas are listed separately: only Cloudflare, Turso and Firebase know their
// own usage, so inventing a number for them here would be worse than linking.

export type UsageLine = {
  counter: string;
  label: string;
  used: number | null;
  limit: number | null;
  percent: number | null;
  note?: string;
};

export type ProviderQuota = { name: string; quota: string; where: string };

export type UsageReport = {
  weekStart: string;
  weekEnd: string;
  generatedAt: string;
  lines: UsageLine[];
  providerQuotas: ProviderQuota[];
};

export const PROVIDER_QUOTAS: ProviderQuota[] = [
  { name: 'Cloudflare Workers', quota: '100,000 requests per day', where: 'Cloudflare dashboard → Workers & Pages → your Worker → Metrics' },
  { name: 'Turso', quota: '500M rows read and 10M rows written per month, 5GB storage', where: 'Turso dashboard → database → Usage' },
  { name: 'Firebase Authentication', quota: '50,000 monthly active users', where: 'Firebase console → Authentication → Usage' },
];

type Counter = { counter: string; label: string; table: string; column: string };

const COUNTERS: Counter[] = [
  { counter: 'practice_answers', label: 'Practice answers recorded', table: 'practice_attempts', column: 'created_at' },
  { counter: 'generated_questions', label: 'Questions served to students', table: 'practice_questions', column: 'created_at' },
  { counter: 'tutor_hints', label: 'Tutor hints requested', table: 'tutor_hint_calls', column: 'called_at' },
  { counter: 'story_reads', label: 'Story sessions touched', table: 'story_progress', column: 'updated_at' },
  { counter: 'chill_completions', label: 'Chill Corner activities finished', table: 'chill_completions', column: 'completed_at' },
  { counter: 'pet_care_actions', label: 'Pet care actions', table: 'pet_care_log', column: 'created_at' },
  { counter: 'points_awards', label: 'Points earned', table: 'points_ledger', column: 'created_at' },
  { counter: 'doubts', label: 'Doubts sent to reviewers', table: 'student_doubts', column: 'created_at' },
];

export type WeekWindow = { start: string; end: string };

export function weekWindow(now: Date): WeekWindow {
  const dayOffset = (now.getUTCDay() + 6) % 7;
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - dayOffset));
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  return { start: start.toISOString(), end: end.toISOString() };
}

export function percentOf(used: number, limit: number | null): number | null {
  if (limit === null || limit <= 0) return null;
  return Math.round((used / limit) * 100);
}

// datetime() normalises both SQLite's `YYYY-MM-DD HH:MM:SS` defaults and ISO
// strings written by the application, so a week boundary cannot fall between
// two clock formats and silently drop rows.
async function countInWeek(db: Client, counter: Counter, week: WeekWindow): Promise<number | null> {
  try {
    const result = await db.execute({
      sql: `SELECT COUNT(*) AS n FROM ${counter.table} WHERE datetime(${counter.column}) >= datetime(?) AND datetime(${counter.column}) < datetime(?)`,
      args: [week.start, week.end],
    });
    return Number(result.rows[0]?.n ?? 0);
  } catch {
    return null;
  }
}

export async function readLimits(db: Client): Promise<Map<string, number | null>> {
  const limits = new Map<string, number | null>();
  try {
    const result = await db.execute('SELECT counter, weekly_limit FROM usage_limits');
    for (const row of result.rows) {
      const raw = row.weekly_limit;
      limits.set(String(row.counter), raw === null || raw === undefined ? null : Number(raw));
    }
  } catch {
    return limits;
  }
  return limits;
}

export async function weeklyUsageReport(db: Client, now: Date): Promise<UsageReport> {
  const week = weekWindow(now);
  const limits = await readLimits(db);
  const lines: UsageLine[] = [];
  for (const counter of COUNTERS) {
    const used = await countInWeek(db, counter, week);
    const limit = limits.has(counter.counter) ? (limits.get(counter.counter) ?? null) : null;
    const line: UsageLine = {
      counter: counter.counter,
      label: counter.label,
      used,
      limit,
      percent: used === null ? null : percentOf(used, limit),
    };
    if (used === null) line.note = 'Not counted yet: the table is not available.';
    else if (limit === null) line.note = 'No weekly budget set, so this is a trend only.';
    lines.push(line);
  }
  lines.sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1) || a.label.localeCompare(b.label));
  return {
    weekStart: week.start,
    weekEnd: week.end,
    generatedAt: now.toISOString(),
    lines,
    providerQuotas: PROVIDER_QUOTAS,
  };
}
