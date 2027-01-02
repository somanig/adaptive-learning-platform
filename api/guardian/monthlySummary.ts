import type { LearningState } from '../content/types/domain';
import { studentFacingStateLabel } from '../learning';
import { GuardianError } from './errors';
import { resolveMonthWindow } from './monthlyWindow';
import type { MonthlyGoal, MonthlySummary, MonthlyTopic, MonthlyWorkSource } from './monthlySummaryPorts';
import type {
  ConsentScope,
  GuardianActor,
  GuardianClock,
  GuardianStore,
  LearnerMasteryRecord,
  LearnerSession,
  PracticeAttemptRecord,
} from './ports';
import { assertGuardianRole } from './roles';
import { requireText } from './validation';

// The parent's monthly plan, built only from that child's own saved work:
// strengths, gaps and next goals in plain words. Nothing here ranks the child
// against anyone else, shows a typed answer, or exposes an ability score.

const MAX_LISTED = 3;
const MIN_QUESTIONS_TO_RATE = 4;
const HIGH_ACCURACY = 0.8;
const LOW_ACCURACY = 0.5;
const SINGAPORE_OFFSET_MS = 8 * 60 * 60 * 1000;
const SUMMARY_CONSENT_SCOPES: readonly ConsentScope[] = ['analytics', 'all'];
const UNKNOWN_TITLE = 'Another topic from this month';

const KNOWN_STATES: readonly LearningState[] = [
  'not_assessed',
  'evidence_gathering',
  'in_progress',
  'developing_with_support',
  'approaching_independent',
  'demonstrated_independently',
  'retention_check_due',
  'refresh_needed',
];

const WEAK_STATES: readonly LearningState[] = ['developing_with_support', 'refresh_needed', 'retention_check_due'];
const STRONG_STATES: readonly LearningState[] = ['approaching_independent', 'demonstrated_independently'];

interface TopicTally {
  objectiveId: string;
  questions: number;
  correct: number;
  lastAtMs: number;
}

function knownState(raw: string): LearningState | null {
  return KNOWN_STATES.find((state) => state === raw) ?? null;
}

function dayKeyOf(isoTimestamp: string): string | null {
  const parsed = Date.parse(isoTimestamp);
  if (!Number.isFinite(parsed)) return null;
  return new Date(parsed + SINGAPORE_OFFSET_MS).toISOString().slice(0, 10);
}

function accuracyOf(tally: TopicTally): number {
  return tally.questions === 0 ? 0 : tally.correct / tally.questions;
}

function accuracyWord(tally: TopicTally): string {
  const accuracy = accuracyOf(tally);
  if (accuracy >= HIGH_ACCURACY) return 'Great progress';
  if (accuracy >= LOW_ACCURACY) return 'Practising';
  return 'Needs another look';
}

function topicWord(tally: TopicTally, mastery: LearnerMasteryRecord | undefined): string {
  const state = mastery ? knownState(mastery.state) : null;
  if (state && WEAK_STATES.includes(state)) return studentFacingStateLabel(state);
  if (state && STRONG_STATES.includes(state) && accuracyOf(tally) >= LOW_ACCURACY) {
    return studentFacingStateLabel(state);
  }
  return accuracyWord(tally);
}

// An attempt names a session, and the session names the objective, so the month
// is grouped through that join. An attempt whose session is unknown still counts
// in the activity totals; it just cannot be attributed to a topic.
function objectiveBySession(sessions: readonly LearnerSession[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const session of sessions) {
    if (session.objectiveId) map.set(session.id, session.objectiveId);
  }
  return map;
}

function tallyAttempts(
  attempts: readonly PracticeAttemptRecord[],
  objectiveFor: ReadonlyMap<string, string>,
  fromMs: number,
  untilMs: number,
): Map<string, TopicTally> {
  const tallies = new Map<string, TopicTally>();
  for (const attempt of attempts) {
    const atMs = Date.parse(attempt.at);
    if (!Number.isFinite(atMs) || atMs < fromMs || atMs >= untilMs) continue;
    const objectiveId = objectiveFor.get(attempt.sessionId);
    if (!objectiveId) continue;
    const current = tallies.get(objectiveId) ?? {
      objectiveId,
      questions: 0,
      correct: 0,
      lastAtMs: 0,
    };
    current.questions += 1;
    if (attempt.correct) current.correct += 1;
    current.lastAtMs = Math.max(current.lastAtMs, atMs);
    tallies.set(objectiveId, current);
  }
  return tallies;
}

function countActiveDays(attempts: readonly PracticeAttemptRecord[], fromMs: number, untilMs: number): number {
  const days = new Set<string>();
  for (const attempt of attempts) {
    const atMs = Date.parse(attempt.at);
    if (!Number.isFinite(atMs) || atMs < fromMs || atMs >= untilMs) continue;
    const key = dayKeyOf(attempt.at);
    if (key) days.add(key);
  }
  return days.size;
}

async function titleResolver(source: MonthlyWorkSource): Promise<(objectiveId: string) => Promise<string>> {
  const cache = new Map<string, string>();
  return async (objectiveId: string): Promise<string> => {
    const cached = cache.get(objectiveId);
    if (cached) return cached;
    const raw = await source.objectiveTitle(objectiveId);
    const title = typeof raw === 'string' && raw.trim() ? raw.trim() : UNKNOWN_TITLE;
    cache.set(objectiveId, title);
    return title;
  };
}

function describe(
  tally: TopicTally,
  mastery: LearnerMasteryRecord | undefined,
  title: string,
): MonthlyTopic {
  return {
    objectiveId: tally.objectiveId,
    title,
    questions: tally.questions,
    correct: tally.correct,
    accuracyPercent: Math.round(accuracyOf(tally) * 100),
    word: topicWord(tally, mastery),
  };
}

function goalForGap(topic: MonthlyTopic): MonthlyGoal {
  const earned = topic.accuracyPercent ?? 0;
  const target = Math.min(10, Math.max(4, Math.round(earned / 10) + 3));
  return {
    objectiveId: topic.objectiveId,
    title: topic.title,
    goal: `Practise ${topic.title}: aim for ${target} right out of 10 next month.`,
  };
}

function goalForStrength(topic: MonthlyTopic): MonthlyGoal {
  return {
    objectiveId: topic.objectiveId,
    title: topic.title,
    goal: `Keep ${topic.title} strong with 10 quick questions every two weeks.`,
  };
}

function plural(count: number, word: string): string {
  return count === 1 ? `${count} ${word}` : `${count} ${word}s`;
}

function summaryLineFor(
  monthLabel: string,
  activity: MonthlySummary['activity'],
  strengths: readonly MonthlyTopic[],
  gaps: readonly MonthlyTopic[],
): string {
  if (activity.questions === 0) {
    return `No questions were saved for ${monthLabel} yet. A couple of short practice sessions will start the next plan.`;
  }
  const parts = [
    `In ${monthLabel}, ${plural(activity.questions, 'question')} were saved across ${plural(activity.days, 'day')}.`,
  ];
  if (strengths[0]) parts.push(`Best progress: ${strengths[0].title}.`);
  if (gaps[0]) parts.push(`Next focus: ${gaps[0].title}.`);
  return parts.join(' ');
}

/**
 * Builds one parent-facing monthly summary for a linked child. Only an active
 * guardian link with an active analytics consent may read it, and only that
 * child's records are read.
 */
export async function buildMonthlySummary(
  store: GuardianStore,
  source: MonthlyWorkSource,
  actor: GuardianActor,
  input: { learnerId: unknown; month?: unknown },
  clock: GuardianClock = () => new Date(),
): Promise<MonthlySummary> {
  assertGuardianRole(actor);
  const learnerId = requireText(input.learnerId, 'learnerId');
  const link = await store.getActiveLink(actor.userId, learnerId);
  if (!link) {
    throw new GuardianError('link_required', 403, 'No active guardian link for this child.');
  }
  const consents = await Promise.all(
    SUMMARY_CONSENT_SCOPES.map((scope) => store.findActiveConsent(learnerId, actor.userId, scope)),
  );
  if (consents.every((consent) => consent === null)) {
    throw new GuardianError('consent_required', 403, 'A current consent for progress reports is required.');
  }
  const now = clock();
  const window = resolveMonthWindow(input.month, now);
  const fromMs = Date.parse(window.fromIso);
  const untilMs = Date.parse(window.untilIso);

  const [attempts, mastery, sessions] = await Promise.all([
    source.listPracticeAttempts(learnerId),
    source.listMastery(learnerId),
    source.listSessions(learnerId),
  ]);

  const tallies = tallyAttempts(attempts, objectiveBySession(sessions), fromMs, untilMs);
  const masteryByObjective = new Map(mastery.map((record) => [record.objectiveId, record]));
  const titleFor = await titleResolver(source);
  const inWindowAttempts = attempts.filter((attempt) => {
    const atMs = Date.parse(attempt.at);
    return Number.isFinite(atMs) && atMs >= fromMs && atMs < untilMs;
  });
  const activity = {
    questions: inWindowAttempts.length,
    correct: inWindowAttempts.filter((attempt) => attempt.correct).length,
    days: countActiveDays(attempts, fromMs, untilMs),
    sessions: sessions.filter((session) => {
      const startedMs = Date.parse(session.startedAt);
      return Number.isFinite(startedMs) && startedMs >= fromMs && startedMs < untilMs;
    }).length,
  };

  const rated = [...tallies.values()].filter((tally) => tally.questions >= MIN_QUESTIONS_TO_RATE);
  const strengthTallies = rated
    .filter((tally) => accuracyOf(tally) >= HIGH_ACCURACY)
    .sort((left, right) => accuracyOf(right) - accuracyOf(left) || right.questions - left.questions);
  const gapTallies = rated
    .filter((tally) => accuracyOf(tally) <= LOW_ACCURACY)
    .sort((left, right) => accuracyOf(left) - accuracyOf(right) || right.questions - left.questions);

  const strengths: MonthlyTopic[] = [];
  for (const tally of strengthTallies.slice(0, MAX_LISTED)) {
    strengths.push(describe(tally, masteryByObjective.get(tally.objectiveId), await titleFor(tally.objectiveId)));
  }
  const gaps: MonthlyTopic[] = [];
  for (const tally of gapTallies.slice(0, MAX_LISTED)) {
    gaps.push(describe(tally, masteryByObjective.get(tally.objectiveId), await titleFor(tally.objectiveId)));
  }

  const nextGoals: MonthlyGoal[] = [
    ...gaps.slice(0, 2).map(goalForGap),
    ...strengths.slice(0, MAX_LISTED - Math.min(gaps.length, 2)).map(goalForStrength),
  ].slice(0, MAX_LISTED);

  return {
    learnerId,
    monthKey: window.key,
    monthLabel: window.label,
    fromIso: window.fromIso,
    untilIso: window.untilIso,
    isEmpty: activity.questions === 0,
    activity,
    strengths,
    gaps,
    nextGoals,
    summaryLine: summaryLineFor(window.label, activity, strengths, gaps),
  };
}
