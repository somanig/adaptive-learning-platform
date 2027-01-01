import type { Client } from '@libsql/client/web';

const TOPIC_WINDOW_DAYS = 30;

export type WeeklyActivity = {
  start: string;
  label: string;
  attempts: number;
  activeDays: number;
};

export type SubjectBreakdown = {
  subject: string;
  attempts: number;
  correct: number;
  incorrect: number;
  topicsPractised: number;
  accuracy: number | null;
  lastAttemptAt: string;
};

export type TopicBreakdown = {
  subject: string;
  strand: string;
  topic: string;
  attempts: number;
  correct: number;
  incorrect: number;
  accuracy: number | null;
  activeDays: number;
  lastAttemptAt: string;
};

export type RecentActivity = {
  attemptId: string;
  subject: string;
  topic: string;
  outcome: string;
  createdAt: string;
};

export type ChildLearningSummary = {
  attempts: number;
  correct: number;
  incorrect: number;
  topicsPractised: number;
  lastActive: string | null;
  activityDaysLast7: number;
  activityDaysLast28: number;
  activityByDay: { day: string; attempts: number }[];
  weeklyActivity: WeeklyActivity[];
  subjectBreakdown: SubjectBreakdown[];
  topicBreakdown: TopicBreakdown[];
  recentActivity: RecentActivity[];
  loginHistory: string[];
  topicWindowDays: number;
};

type Row = Record<string, unknown>;

function numberValue(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function textValue(value: unknown, fallback: string): string {
  return value === null || value === undefined || value === '' ? fallback : String(value);
}

function accuracyOf(correct: number, incorrect: number): number | null {
  const scored = correct + incorrect;
  return scored ? Math.round((correct / scored) * 100) : null;
}

function utcDay(date: Date): Date {
  const copy = new Date(date);
  copy.setUTCHours(0, 0, 0, 0);
  return copy;
}

function shiftDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function buildActivity(
  days: { day: string; attempts: number }[],
  now = new Date(),
): {
  activityByDay: { day: string; attempts: number }[];
  weeklyActivity: WeeklyActivity[];
  activityDaysLast7: number;
  activityDaysLast28: number;
} {
  const counts = new Map(days.map((day) => [day.day, day.attempts] as const));
  const today = utcDay(now);

  const activityByDay = Array.from({ length: 7 }, (_, index) => {
    const date = shiftDays(today, index - 6);
    return { day: dayKey(date), attempts: counts.get(dayKey(date)) ?? 0 };
  });

  const weeklyActivity = Array.from({ length: 4 }, (_, index) => {
    const weeksAgo = 3 - index;
    const end = shiftDays(today, -weeksAgo * 7);
    const start = shiftDays(end, -6);
    let attempts = 0;
    let activeDays = 0;
    for (let offset = 0; offset < 7; offset += 1) {
      const count = counts.get(dayKey(shiftDays(start, offset))) ?? 0;
      attempts += count;
      if (count > 0) activeDays += 1;
    }
    return {
      start: dayKey(start),
      label: weeksAgo === 0 ? 'This week' : weeksAgo === 1 ? 'Last week' : `${weeksAgo} weeks ago`,
      attempts,
      activeDays,
    };
  });

  return {
    activityByDay,
    weeklyActivity,
    activityDaysLast7: weeklyActivity[3]?.activeDays ?? 0,
    activityDaysLast28: days.filter((day) => day.attempts > 0).length,
  };
}

export async function loadChildLearningSummary(
  db: Client,
  learnerId: string,
  now = new Date(),
): Promise<ChildLearningSummary> {
  const [counts, subjects, topics, recent, daily, logins] = await Promise.all([
    db.execute({
      sql: `SELECT COUNT(*) AS attempts,
        SUM(CASE WHEN p.outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
        SUM(CASE WHEN p.outcome = 'incorrect' THEN 1 ELSE 0 END) AS incorrect,
        COUNT(DISTINCT COALESCE(c.topic, p.curriculum_id)) AS topics_practised,
        MAX(p.created_at) AS last_active
        FROM practice_attempts p
        LEFT JOIN curriculum c ON c.id = p.curriculum_id
        WHERE p.uid = ?`,
      args: [learnerId],
    }),
    db.execute({
      sql: `SELECT COALESCE(c.subject, 'mathematics') AS subject,
        COUNT(*) AS attempts,
        SUM(CASE WHEN p.outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
        SUM(CASE WHEN p.outcome = 'incorrect' THEN 1 ELSE 0 END) AS incorrect,
        COUNT(DISTINCT COALESCE(c.topic, p.curriculum_id)) AS topics_practised,
        MAX(p.created_at) AS last_attempt_at
        FROM practice_attempts p
        LEFT JOIN curriculum c ON c.id = p.curriculum_id
        WHERE p.uid = ? AND p.outcome IN ('correct', 'incorrect')
          AND date(p.created_at) >= date('now', '-29 days')
        GROUP BY COALESCE(c.subject, 'mathematics')
        ORDER BY attempts DESC, subject`,
      args: [learnerId],
    }),
    db.execute({
      sql: `SELECT COALESCE(c.subject, 'mathematics') AS subject,
        COALESCE(c.content_strand, 'Other') AS strand,
        COALESCE(c.topic, p.curriculum_id) AS topic,
        COUNT(*) AS attempts,
        SUM(CASE WHEN p.outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
        SUM(CASE WHEN p.outcome = 'incorrect' THEN 1 ELSE 0 END) AS incorrect,
        COUNT(DISTINCT date(p.created_at)) AS active_days,
        MAX(p.created_at) AS last_attempt_at
        FROM practice_attempts p
        LEFT JOIN curriculum c ON c.id = p.curriculum_id
        WHERE p.uid = ? AND p.outcome IN ('correct', 'incorrect')
          AND date(p.created_at) >= date('now', '-29 days')
        GROUP BY COALESCE(c.subject, 'mathematics'), COALESCE(c.content_strand, 'Other'), COALESCE(c.topic, p.curriculum_id)
        ORDER BY last_attempt_at DESC, topic
        LIMIT 50`,
      args: [learnerId],
    }),
    db.execute({
      sql: `SELECT p.id AS attempt_id,
        COALESCE(c.subject, 'mathematics') AS subject,
        COALESCE(c.topic, p.curriculum_id) AS topic,
        p.outcome, p.created_at
        FROM practice_attempts p
        LEFT JOIN curriculum c ON c.id = p.curriculum_id
        WHERE p.uid = ?
        ORDER BY p.created_at DESC, p.id DESC LIMIT 8`,
      args: [learnerId],
    }),
    db.execute({
      sql: `SELECT date(created_at) AS day, COUNT(*) AS attempts
        FROM practice_attempts
        WHERE uid = ? AND date(created_at) >= date('now', '-27 days')
        GROUP BY date(created_at) ORDER BY day`,
      args: [learnerId],
    }),
    db.execute({
      sql: `SELECT signed_in_at FROM learner_login_activity
        WHERE learner_id = ? ORDER BY signed_in_at DESC LIMIT 10`,
      args: [learnerId],
    }),
  ]);

  const count = (counts.rows[0] ?? {}) as Row;
  const subjectBreakdown: SubjectBreakdown[] = subjects.rows.map((row) => {
    const correct = numberValue(row.correct);
    const incorrect = numberValue(row.incorrect);
    return {
      subject: textValue(row.subject, 'mathematics'),
      attempts: numberValue(row.attempts),
      correct,
      incorrect,
      topicsPractised: numberValue(row.topics_practised),
      accuracy: accuracyOf(correct, incorrect),
      lastAttemptAt: textValue(row.last_attempt_at, ''),
    };
  });

  const topicBreakdown: TopicBreakdown[] = topics.rows.map((row) => {
    const correct = numberValue(row.correct);
    const incorrect = numberValue(row.incorrect);
    return {
      subject: textValue(row.subject, 'mathematics'),
      strand: textValue(row.strand, 'Other'),
      topic: textValue(row.topic, 'Practice'),
      attempts: numberValue(row.attempts),
      correct,
      incorrect,
      accuracy: accuracyOf(correct, incorrect),
      activeDays: numberValue(row.active_days),
      lastAttemptAt: textValue(row.last_attempt_at, ''),
    };
  });

  const recentActivity: RecentActivity[] = recent.rows.map((row) => ({
    attemptId: textValue(row.attempt_id, ''),
    subject: textValue(row.subject, 'mathematics'),
    topic: textValue(row.topic, 'Practice'),
    outcome: textValue(row.outcome, 'unknown'),
    createdAt: textValue(row.created_at, ''),
  }));

  const activity = buildActivity(
    daily.rows.map((row) => ({
      day: textValue(row.day, ''),
      attempts: numberValue(row.attempts),
    })),
    now,
  );

  return {
    attempts: numberValue(count.attempts),
    correct: numberValue(count.correct),
    incorrect: numberValue(count.incorrect),
    topicsPractised: numberValue(count.topics_practised),
    lastActive: count.last_active === null || count.last_active === undefined ? null : String(count.last_active),
    activityDaysLast7: activity.activityDaysLast7,
    activityDaysLast28: activity.activityDaysLast28,
    activityByDay: activity.activityByDay,
    weeklyActivity: activity.weeklyActivity,
    subjectBreakdown,
    topicBreakdown,
    recentActivity,
    loginHistory: logins.rows.map((row) => String(row.signed_in_at)),
    topicWindowDays: TOPIC_WINDOW_DAYS,
  };
}
