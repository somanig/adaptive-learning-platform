export const P6_QUESTION_PURPOSES = [
  'guided_practice', 'independent_check', 'transfer', 'retention_check',
] as const;

// Existing 80-item batches remain valid. New batches target 16–20 items
// per topic and level, with 4–5 distinct items for each evidence purpose.
export function isValidPurposeDistribution(counts: Readonly<Record<string, number>>): boolean {
  const values = P6_QUESTION_PURPOSES.map((purpose) => counts[purpose] ?? 0);
  if (values.some((count) => !Number.isInteger(count) || count < 0)) return false;
  return values.every((count) => count === 20) ||
    values.every((count) => count >= 4 && count <= 5);
}
