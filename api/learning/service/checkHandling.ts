import type { ContentStore } from '../../content/ports';
import type { CheckSessionResult } from '../../content/reviewRelease';
import { getCheckSessionItem } from '../../content/reviewRelease';

/** Reads one released check-session question. Fails closed for drafts and generated items. */
export async function getCheckSessionQuestion(
  contentStore: ContentStore,
  itemId: string,
): Promise<CheckSessionResult> {
  return getCheckSessionItem(contentStore, itemId);
}

/** Requires a released bank question before a check attempt or check item can proceed. */
export async function requireCheckSessionQuestion(
  contentStore: ContentStore,
  itemId: string,
): Promise<CheckSessionResult> {
  const result = await getCheckSessionItem(contentStore, itemId);
  if (!result.ok || !result.item || !result.publicRecord) {
    throw new Error(result.error ?? 'Only released bank items can be used in check sessions.');
  }
  return result;
}
