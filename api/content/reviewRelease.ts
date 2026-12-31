import type {
  ContentItem,
  ContentRelease,
  ContentStore,
  ItemReview,
  ReviewDecision,
} from './ports';

export type ContentActorRole = 'student' | 'guardian' | 'reviewer' | 'admin';

export interface ContentActor {
  id: string;
  role: ContentActorRole;
}

export interface ReviewResult {
  ok: boolean;
  status: 200 | 400 | 403 | 404 | 409;
  error?: string;
  item?: ContentItem;
  review?: ItemReview;
}

export interface ReleaseResult {
  ok: boolean;
  status: 200 | 400 | 403 | 404 | 409;
  error?: string;
  release?: ContentRelease;
}

export interface CheckSessionResult {
  ok: boolean;
  status: 200 | 404 | 409;
  item?: ContentItem;
  error?: string;
}

export interface ReviewQueueEntry {
  item: ContentItem;
  reviews: readonly ItemReview[];
}

export interface ReviewReleaseOptions {
  now?: () => Date;
  createId?: () => string;
}

function timestamp(options: ReviewReleaseOptions): string {
  const value = (options.now ?? (() => new Date()))();
  if (!Number.isFinite(value.getTime())) throw new Error('Invalid clock value.');
  return value.toISOString();
}

function identifier(options: ReviewReleaseOptions): string {
  const value = (options.createId ?? (() => crypto.randomUUID()))();
  if (!value.trim()) throw new Error('Generated identifier must not be empty.');
  return value;
}

function validId(value: string): boolean {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 160;
}

function isReviewer(actor: ContentActor): boolean {
  return actor.role === 'reviewer';
}

function isReleaseActor(actor: ContentActor): boolean {
  return actor.role === 'admin';
}

function uniqueSorted(items: readonly ContentItem[]): ContentItem[] {
  return [...items].sort((left, right) => left.id.localeCompare(right.id));
}

/** Moves a draft item into the review queue. Only a reviewer may submit an item. */
export async function submitItemForReview(
  store: ContentStore,
  itemId: string,
  actor: ContentActor,
): Promise<ReviewResult> {
  if (!validId(itemId) || !validId(actor.id)) {
    return { ok: false, status: 400, error: 'A valid item and actor are required.' };
  }
  if (!isReviewer(actor)) {
    return { ok: false, status: 403, error: 'Reviewer access required.' };
  }
  const item = await store.getItem(itemId);
  if (!item) return { ok: false, status: 404, error: 'Content item not found.' };
  if (item.source !== 'bank') {
    return { ok: false, status: 409, error: 'Only bank items can enter the review queue.' };
  }
  if (item.status !== 'draft') {
    return { ok: false, status: 409, error: 'Only draft items can be submitted for review.' };
  }
  const updated: ContentItem = { ...item, status: 'in_review' };
  await store.putItem(updated);
  return { ok: true, status: 200, item: updated };
}

/** Saves one immutable reviewer decision for an item. A second sign-off is refused. */
export async function decideItemReview(
  store: ContentStore,
  itemId: string,
  decision: ReviewDecision,
  notes: string,
  actor: ContentActor,
  options: ReviewReleaseOptions = {},
): Promise<ReviewResult> {
  if (!validId(itemId) || !validId(actor.id)) {
    return { ok: false, status: 400, error: 'A valid item and actor are required.' };
  }
  if (!isReviewer(actor)) {
    return { ok: false, status: 403, error: 'Reviewer access required.' };
  }
  if (!['approve', 'reject', 'needs_changes'].includes(decision)) {
    return { ok: false, status: 400, error: 'Unsupported review decision.' };
  }
  if (typeof notes !== 'string' || notes.length > 1000) {
    return { ok: false, status: 400, error: 'Review notes must be 1000 characters or fewer.' };
  }
  const item = await store.getItem(itemId);
  if (!item) return { ok: false, status: 404, error: 'Content item not found.' };
  if (item.status !== 'in_review') {
    return { ok: false, status: 409, error: 'The item is not awaiting review.' };
  }
  if ((await store.listReviews(itemId)).length > 0) {
    return { ok: false, status: 409, error: 'A reviewer decision already exists for this item.' };
  }
  const review: ItemReview = {
    itemId,
    reviewerId: actor.id,
    decision,
    notes: notes.trim(),
    at: timestamp(options),
  };
  if (!(await store.putReviewIfAbsent(review))) {
    return { ok: false, status: 409, error: 'A reviewer decision already exists for this item.' };
  }
  const updated: ContentItem = {
    ...item,
    status: decision === 'approve' ? 'approved' : 'draft',
  };
  await store.putItem(updated);
  return { ok: true, status: 200, item: updated, review };
}

/** Lists pending items with their review history, without exposing learner data. */
export async function getReviewQueue(store: ContentStore, objectiveId?: string): Promise<ReviewQueueEntry[]> {
  const items = uniqueSorted(await store.listItems(objectiveId));
  const pending = items.filter((item) => item.status === 'in_review');
  return Promise.all(pending.map(async (item) => ({
    item,
    reviews: await store.listReviews(item.id),
  })));
}

/**
 * Releases every non-retired bank item for an objective as one immutable release
 * record. Every required item must have exactly one approval.
 */
export async function releaseObjective(
  store: ContentStore,
  objectiveId: string,
  actor: ContentActor,
  options: ReviewReleaseOptions = {},
): Promise<ReleaseResult> {
  if (!validId(objectiveId) || !validId(actor.id)) {
    return { ok: false, status: 400, error: 'A valid objective and actor are required.' };
  }
  if (!isReleaseActor(actor)) {
    return { ok: false, status: 403, error: 'Administrator access required.' };
  }
  const items = uniqueSorted(await store.listItems(objectiveId));
  const required = items.filter((item) => item.source === 'bank' && item.status !== 'retired');
  if (required.length === 0) {
    return { ok: false, status: 409, error: 'The objective has no releasable bank items.' };
  }
  for (const item of required) {
    if (item.status !== 'approved' && item.status !== 'released') {
      return {
        ok: false,
        status: 409,
        error: 'Every non-retired bank item must be approved before the objective can be released.',
      };
    }
    const reviews = await store.listReviews(item.id);
    if (reviews.length !== 1 || reviews[0].decision !== 'approve') {
      return {
        ok: false,
        status: 409,
        error: 'Every required item must have exactly one approval before release.',
      };
    }
  }
  const itemIds = required.map((item) => item.id);
  const release: ContentRelease = {
    id: identifier(options),
    objectiveId,
    itemIds,
    releasedBy: actor.id,
    at: timestamp(options),
  };
  await store.putRelease(release);
  for (const item of required) {
    if (item.status !== 'released') await store.putItem({ ...item, status: 'released' });
  }
  return { ok: true, status: 200, release };
}

/** Check sessions fail closed unless the requested bank item is in a release. */
export async function getCheckSessionItem(
  store: ContentStore,
  itemId: string,
): Promise<CheckSessionResult> {
  if (!validId(itemId)) return { ok: false, status: 404, error: 'Content item not found.' };
  const item = await store.getItem(itemId);
  if (!item) return { ok: false, status: 404, error: 'Content item not found.' };
  if (item.source !== 'bank' || item.status !== 'released') {
    return { ok: false, status: 409, error: 'Only released bank items can be served in check sessions.' };
  }
  const releases = await store.listReleases(item.objectiveId);
  const activeRelease = releases.find((release) => release.itemIds.includes(item.id));
  if (!activeRelease) {
    return { ok: false, status: 409, error: 'The item has no release record.' };
  }
  return { ok: true, status: 200, item };
}
