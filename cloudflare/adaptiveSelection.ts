export interface AdaptiveAttemptEvidence {
  outcome: string;
  difficulty: number;
}

/**
 * Return the next internal difficulty (1–10) from recent scored evidence.
 * Fewer than three scored responses keep the learner at the latest observed
 * difficulty. Skips are not scored evidence and never lower the target.
 */
export function chooseAdaptiveDifficulty(
  history: readonly AdaptiveAttemptEvidence[],
  fallbackDifficulty = 1,
): number {
  const clamp = (value: number) => Math.max(1, Math.min(10, Math.round(value)));
  const scored = history.filter((attempt) =>
    (attempt.outcome === 'correct' || attempt.outcome === 'incorrect') &&
    Number.isFinite(attempt.difficulty) && attempt.difficulty >= 1 && attempt.difficulty <= 10,
  ).slice(0, 5);
  const current = clamp(scored[0]?.difficulty ?? fallbackDifficulty);
  if (scored.length < 3) return current;

  const correctRate = scored.filter((attempt) => attempt.outcome === 'correct').length / scored.length;
  if (correctRate >= 0.8) return clamp(current + 1);
  if (correctRate <= 0.4) return clamp(current - 1);
  return current;
}
