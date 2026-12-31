import type { DifficultyBand } from '../content/types/questionBank';
export interface AdaptiveAttemptEvidence {
  outcome: string;
  difficulty: number;
}
export function chooseAdaptiveDifficulty(
  history: readonly AdaptiveAttemptEvidence[],
  fallbackDifficulty = 1,
): number {
  const clamp = (value: number): number => Math.max(1, Math.min(10, Math.round(value)));
  const scored = history
    .filter(
      (attempt) =>
        (attempt.outcome === 'correct' || attempt.outcome === 'incorrect') &&
        Number.isFinite(attempt.difficulty) &&
        attempt.difficulty >= 1 &&
        attempt.difficulty <= 10,
    )
    .slice(0, 5);
  const current = clamp(scored[0]?.difficulty ?? fallbackDifficulty);
  if (scored.length < 3) return current;
  const correctRate =
    scored.filter((attempt) => attempt.outcome === 'correct').length / scored.length;
  if (correctRate >= 0.8) return clamp(current + 1);
  if (correctRate <= 0.4) return clamp(current - 1);
  return current;
}
export function difficultyBandForLevel(level: number): DifficultyBand {
  const clamped = Math.max(1, Math.min(10, Math.round(level)));
  if (clamped <= 3) return 'foundational';
  if (clamped <= 7) return 'standard';
  return 'stretch';
}
