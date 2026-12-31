import type { PracticeStore } from './ports';
import { computeDailyStreak, computePoints } from './scoring';

export type LearnerPracticeSummary = {
  learnerId: string;
  sessionsCount: number;
  attemptsCount: number;
  correctCount: number;
  incorrectCount: number;
  points: number;
  streakDays: number;
};

export async function summarizeLearnerPractice(
  store: PracticeStore,
  learnerId: string,
  now: Date = new Date(),
): Promise<LearnerPracticeSummary> {
  const [sessions, attempts] = await Promise.all([
    store.listSessionsByLearner(learnerId),
    store.listAttemptsByLearner(learnerId),
  ]);

  let correctCount = 0;
  let incorrectCount = 0;
  for (const attempt of attempts) {
    if (attempt.outcome === 'correct') correctCount += 1;
    else if (attempt.outcome === 'incorrect') incorrectCount += 1;
  }

  return {
    learnerId,
    sessionsCount: sessions.length,
    attemptsCount: attempts.length,
    correctCount,
    incorrectCount,
    points: computePoints(attempts),
    streakDays: computeDailyStreak(attempts, now),
  };
}
