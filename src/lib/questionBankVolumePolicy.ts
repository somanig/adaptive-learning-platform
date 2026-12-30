export const P6_QUESTION_PURPOSES = [
  'guided_practice', 'independent_check', 'transfer', 'retention_check',
] as const;

// Legacy authoring batches contain 20 candidates per purpose (80 total). The
// runtime compiler selects five per purpose from those candidates. New batches
// can author 4–5 questions per purpose directly (16–20 total).
export function isValidPurposeDistribution(counts: Readonly<Record<string, number>>): boolean {
  const values = P6_QUESTION_PURPOSES.map((purpose) => counts[purpose] ?? 0);
  if (values.some((count) => !Number.isInteger(count) || count < 0)) return false;
  return values.every((count) => count === 20) ||
    values.every((count) => count >= 4 && count <= 5);
}

/**
 * Compile one P6 topic/internal-level authoring batch into its student-delivery
 * set. Legacy 80-item batches are reduced to five per purpose by selecting one
 * from each four-question subtopic block. New 16–20-item batches are retained.
 */
export function selectP6RuntimeQuestions<T extends { purpose: string }>(candidates: readonly T[]): T[] {
  const counts = Object.fromEntries(P6_QUESTION_PURPOSES.map((purpose) => [
    purpose, candidates.filter((question) => question.purpose === purpose).length,
  ]));
  if (!isValidPurposeDistribution(counts)) {
    throw new Error('P6 runtime selection requires either 20 legacy candidates or 4–5 runtime questions per purpose.');
  }
  const legacyBatch = P6_QUESTION_PURPOSES.every((purpose) => counts[purpose] === 20);
  return P6_QUESTION_PURPOSES.flatMap((purpose) => {
    const group = candidates.filter((question) => question.purpose === purpose);
    return legacyBatch ? group.filter((_, index) => index % 4 === 0) : group;
  });
}
