import type { LearnerMasteryRecord, LearnerSession, PracticeAttemptRecord } from '../guardian/ports';
import { resolveMonthWindow } from '../guardian/monthlyWindow';

// TASK-085: the pilot impact report, a month of use and the learning gain that
// came with it. It counts made-up learner ids only: no name, no email, no answer
// text ever reaches the report. Gain is a state change into independent
// demonstration inside the month, read from each record's own history, so a
// learner who was already independent before the month is not counted twice.

const SINGAPORE_OFFSET_MS = 8 * 60 * 60 * 1000;

export interface ImpactLearner {
  learnerId: string;
  sessions: readonly LearnerSession[];
  attempts: readonly PracticeAttemptRecord[];
  mastery: readonly LearnerMasteryRecord[];
}

export interface LearnerImpact {
  learnerId: string;
  sessions: number;
  questions: number;
  correct: number;
  days: number;
  objectivesDemonstrated: number;
}

export interface ImpactReport {
  monthKey: string;
  monthLabel: string;
  fromIso: string;
  untilIso: string;
  learners: number;
  learnersActive: number;
  learnersWithGain: number;
  sessions: number;
  questions: number;
  correct: number;
  accuracyPercent: number | null;
  objectivesDemonstrated: number;
  perLearner: LearnerImpact[];
  lines: string[];
}

function singaporeDay(iso: string): string {
  return new Date(Date.parse(iso) + SINGAPORE_OFFSET_MS).toISOString().slice(0, 10);
}

function within(iso: string, fromIso: string, untilIso: string): boolean {
  return iso >= fromIso && iso < untilIso;
}

/** Objectives that reached independent demonstration inside the month. */
export function demonstratedInMonth(
  record: LearnerMasteryRecord,
  fromIso: string,
  untilIso: string,
): boolean {
  let progress: { stateHistory?: { state: string; changedAt: string }[] } | null = null;
  try {
    progress = JSON.parse(record.progressJson) as { stateHistory?: { state: string; changedAt: string }[] };
  } catch {
    return false;
  }
  const history = progress?.stateHistory ?? [];
  return history.some(
    (entry) => entry.state === 'demonstrated_independently' && within(entry.changedAt, fromIso, untilIso),
  );
}

export function buildImpactReport(
  month: unknown,
  learners: readonly ImpactLearner[],
  now: Date,
): ImpactReport {
  const window = resolveMonthWindow(month, now);
  const perLearner: LearnerImpact[] = [];
  let objectivesDemonstrated = 0;

  for (const learner of learners) {
    const attempts = learner.attempts.filter((attempt) => within(attempt.at, window.fromIso, window.untilIso));
    const sessions = learner.sessions.filter((session) => within(session.startedAt, window.fromIso, window.untilIso));
    const days = new Set(attempts.map((attempt) => singaporeDay(attempt.at))).size;
    const demonstrated = learner.mastery.filter((record) =>
      demonstratedInMonth(record, window.fromIso, window.untilIso),
    ).length;
    objectivesDemonstrated += demonstrated;
    perLearner.push({
      learnerId: learner.learnerId,
      sessions: sessions.length,
      questions: attempts.length,
      correct: attempts.filter((attempt) => attempt.correct).length,
      days,
      objectivesDemonstrated: demonstrated,
    });
  }

  const questions = perLearner.reduce((total, entry) => total + entry.questions, 0);
  const correct = perLearner.reduce((total, entry) => total + entry.correct, 0);
  const active = perLearner.filter((entry) => entry.questions > 0 || entry.sessions > 0);
  const withGain = perLearner.filter((entry) => entry.objectivesDemonstrated > 0);

  const lines = [
    `Pilot impact, ${window.label}`,
    '',
    `Learners with activity: ${active.length} of ${perLearner.length}`,
    `Questions answered: ${questions}`,
    `Correct answers: ${correct}`,
    `Sessions: ${perLearner.reduce((total, entry) => total + entry.sessions, 0)}`,
    `Objectives demonstrated independently: ${objectivesDemonstrated}`,
    `Learners with at least one new demonstration: ${withGain.length}`,
  ];

  return {
    monthKey: window.key,
    monthLabel: window.label,
    fromIso: window.fromIso,
    untilIso: window.untilIso,
    learners: perLearner.length,
    learnersActive: active.length,
    learnersWithGain: withGain.length,
    sessions: perLearner.reduce((total, entry) => total + entry.sessions, 0),
    questions,
    correct,
    accuracyPercent: questions === 0 ? null : Math.round((correct / questions) * 1000) / 10,
    objectivesDemonstrated,
    perLearner,
    lines,
  };
}
