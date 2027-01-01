const DAY_MS = 24 * 60 * 60 * 1000;

export interface DailyBadge {
  id: string;
  title: string;
  detail: string;
  earned: boolean;
  earnedOn: string | null;
}

interface BadgeRule {
  id: string;
  title: string;
  detail: string;
  kind: 'tasks' | 'streak';
  threshold: number;
}

/**
 * Simple badges for finishing the daily task. They mark effort over time and
 * never compare one child with another, so there is no rank or ability badge.
 */
export const DAILY_BADGE_RULES: readonly BadgeRule[] = [
  { id: 'first-daily-task', title: 'First daily task', detail: 'Finish your first daily task.', kind: 'tasks', threshold: 1 },
  { id: 'three-days-running', title: 'Three days running', detail: 'Finish your daily task three days in a row.', kind: 'streak', threshold: 3 },
  { id: 'full-week', title: 'A full week', detail: 'Finish your daily task seven days in a row.', kind: 'streak', threshold: 7 },
  { id: 'ten-daily-tasks', title: 'Ten daily tasks', detail: 'Finish ten daily tasks.', kind: 'tasks', threshold: 10 },
];

function dayAfter(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10);
}

export function computeDailyBadges(completionDates: readonly string[], today: string): DailyBadge[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error('today must be a YYYY-MM-DD date.');
  const dates = [...new Set(completionDates)]
    .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today)
    .sort();

  const earnedOn = new Map<string, string>();
  let tasks = 0;
  let run = 0;
  let previous: string | null = null;
  for (const date of dates) {
    tasks += 1;
    run = previous !== null && dayAfter(previous) === date ? run + 1 : 1;
    previous = date;
    for (const rule of DAILY_BADGE_RULES) {
      if (earnedOn.has(rule.id)) continue;
      const reached = rule.kind === 'tasks' ? tasks >= rule.threshold : run >= rule.threshold;
      if (reached) earnedOn.set(rule.id, date);
    }
  }

  return DAILY_BADGE_RULES.map((rule) => ({
    id: rule.id,
    title: rule.title,
    detail: rule.detail,
    earned: earnedOn.has(rule.id),
    earnedOn: earnedOn.get(rule.id) ?? null,
  }));
}
