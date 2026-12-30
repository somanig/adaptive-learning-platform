const explicitFolderAliases: Readonly<Record<string, string>> = {
  'p6s-fraction-division': 'sg-math-p6-fraction-divide',
};

export interface P6SourceBatchIdentity {
  microTopicId?: string;
  internalDifficultyLevel?: number;
}

/** Normalize source-folder aliases to the stable official topic ID used by the catalogue. */
export function canonicalizeP6TopicId(value: string): string {
  return value.startsWith('sg-math-') ? value : `sg-math-${value}`;
}

/**
 * A legacy-named folder can itself be the only canonical source batch folder.
 * Recognize that state without pretending a field-level comparison occurred.
 */
export function isCanonicalSourceAlias(
  legacyFolderId: string,
  canonicalTopicId: string,
  batches: P6SourceBatchIdentity[],
): boolean {
  const mappedFolderTopic = explicitFolderAliases[legacyFolderId] ?? canonicalizeP6TopicId(legacyFolderId);
  if (!batches.length || mappedFolderTopic !== canonicalTopicId) return false;
  const levels = batches.map((batch) => batch.internalDifficultyLevel);
  return batches.every((batch) =>
    typeof batch.microTopicId === 'string' && canonicalizeP6TopicId(batch.microTopicId) === canonicalTopicId
  ) && levels.length === 10 &&
    levels.every((level) => Number.isInteger(level) && Number(level) >= 1 && Number(level) <= 10) &&
    new Set(levels).size === 10;
}
