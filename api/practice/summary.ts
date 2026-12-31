import type { PracticeAttempt, PracticeStore, SessionKind } from './ports';
import { pointsForAttempts, streakForAttempts } from './pointsStreak';

export interface PracticeMetricsProvider {
  pointsFor(attempts: readonly PracticeAttempt[]): number;
  streakDaysFor(attempts: readonly PracticeAttempt[], now: Date): number;
}
export interface TopicAccuracy {
  objectiveId: string;
  correct: number;
  incorrect: number;
  accuracy: number | null;
}
export interface RecentPracticeAttempt {
  attemptId: string;
  objectiveId: string;
  outcome: PracticeAttempt['outcome'];
  createdAt: string;
}
export interface LearnerPracticeSummary {
  learnerId: string;
  sessionsCount: number;
  sessionsByKind: Record<SessionKind, number>;
  attemptsCount: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  topicsPractised: number;
  activityDaysLast7: number;
  activityDatesLast7: string[];
  lastActiveAt: string | null;
  points: number;
  streakDays: number;
  recentAttempts: RecentPracticeAttempt[];
  accuracyByTopic: TopicAccuracy[];
}
function utcDate(timestamp: string): string | null {
  const parsed = Date.parse(timestamp);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString().slice(0, 10) : null;
}
function validLearnerId(learnerId: string): void {
  if (typeof learnerId !== 'string' || !learnerId.trim()) throw new Error('learnerId is required.');
}
function accuracy(objectiveId: string, counts: { correct: number; incorrect: number }): TopicAccuracy {
  const total = counts.correct + counts.incorrect;
  return { objectiveId, correct: counts.correct, incorrect: counts.incorrect,
    accuracy: total ? Math.round(counts.correct / total * 100) : null };
}

/**
 * Supports the original injected metrics signature and a direct default signature:
 * summarizeLearnerPractice(store, learnerId, now?)
 * summarizeLearnerPractice(store, metrics, learnerId, now?)
 */
export async function summarizeLearnerPractice(
  store: PracticeStore,
  metricsOrLearnerId: PracticeMetricsProvider | string,
  learnerIdOrNow?: string | Date,
  nowArg: Date = new Date(),
): Promise<LearnerPracticeSummary> {
  const metrics = typeof metricsOrLearnerId === 'string' ? undefined : metricsOrLearnerId;
  const learnerId = typeof metricsOrLearnerId === 'string'
    ? metricsOrLearnerId
    : learnerIdOrNow as string;
  const now = typeof metricsOrLearnerId === 'string'
    ? (learnerIdOrNow instanceof Date ? learnerIdOrNow : new Date())
    : nowArg;
  validLearnerId(learnerId);
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new Error('now must be a valid date.');

  const [sessions, attempts] = await Promise.all([
    store.listSessionsByLearner(learnerId),
    store.listAttemptsByLearner(learnerId),
  ]);
  const objectiveBySession = new Map(sessions.map((session): [string, string] => [session.id, session.objectiveId]));
  const sessionsByKind: Record<SessionKind, number> = { practice: 0, check: 0, diagnostic: 0 };
  for (const session of sessions) sessionsByKind[session.kind] += 1;

  let correctCount = 0;
  let incorrectCount = 0;
  let skippedCount = 0;
  let lastActiveAt: string | null = null;
  const objectiveIds = new Set<string>();
  const activeDates = new Set<string>();
  const topicCounts = new Map<string, { correct: number; incorrect: number }>();

  for (const attempt of attempts) {
    const objectiveId = objectiveBySession.get(attempt.sessionId);
    if (objectiveId) objectiveIds.add(objectiveId);
    if (attempt.outcome === 'correct') correctCount += 1;
    else if (attempt.outcome === 'incorrect') incorrectCount += 1;
    else skippedCount += 1;
    if (lastActiveAt === null || Date.parse(attempt.at) > Date.parse(lastActiveAt)) lastActiveAt = attempt.at;
    const day = utcDate(attempt.at);
    if (day) activeDates.add(day);
    if (objectiveId && (attempt.outcome === 'correct' || attempt.outcome === 'incorrect')) {
      const counts = topicCounts.get(objectiveId) ?? { correct: 0, incorrect: 0 };
      if (attempt.outcome === 'correct') counts.correct += 1;
      else counts.incorrect += 1;
      topicCounts.set(objectiveId, counts);
    }
  }

  const today = now.toISOString().slice(0, 10);
  const cutoff = new Date(Date.parse(today + 'T00:00:00.000Z') - 6 * 86400000).toISOString().slice(0, 10);
  const activityDatesLast7 = [...activeDates].filter((day) => day >= cutoff && day <= today).sort();
  const accuracyByTopic = [...topicCounts.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([objectiveId, counts]) => accuracy(objectiveId, counts));
  const recentAttempts = [...attempts]
    .sort((left, right) => Date.parse(right.at) - Date.parse(left.at) || right.id.localeCompare(left.id))
    .slice(0, 10)
    .map((attempt) => ({
      attemptId: attempt.id, objectiveId: objectiveBySession.get(attempt.sessionId) ?? '',
      outcome: attempt.outcome, createdAt: attempt.at,
    }));

  return {
    learnerId, sessionsCount: sessions.length, sessionsByKind, attemptsCount: attempts.length,
    correctCount, incorrectCount, skippedCount, topicsPractised: objectiveIds.size,
    activityDaysLast7: activityDatesLast7.length, activityDatesLast7, lastActiveAt,
    points: metrics ? metrics.pointsFor(attempts) : pointsForAttempts(attempts),
    streakDays: metrics ? metrics.streakDaysFor(attempts, now) : streakForAttempts(attempts, now),
    recentAttempts, accuracyByTopic,
  };
}
