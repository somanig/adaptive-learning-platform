import type {
  ContentActor,
  ContentActorRole,
  ContentItem,
  ContentStore,
  ItemReview,
  ReviewDecision,
  ReviewEvent,
} from './ports';
import { evaluateQuestionReviewSource } from './reviewChecks';
import { getReviewQueue } from './reviewQueue';

export interface ReviewActor extends ContentActor {
  role: ContentActorRole;
}

export interface ReviewReleaseOptions {
  now?: () => Date;
  createId?: () => string;
}

export interface ReviewResult {
  ok: boolean;
  status: 200 | 400 | 403 | 404 | 409 | 503;
  error?: string;
  item?: ContentItem;
  review?: ItemReview;
  contentHash?: string;
  reviewPass?: number;
}

export interface BatchSignoffResult {
  ok: boolean;
  status: 200 | 400 | 403 | 404;
  error?: string;
  batchId?: string;
  approved: number;
  skipped: number;
}

const idPattern = /^[A-Za-z0-9_-]{1,128}$/;

function validId(value: string): boolean {
  return typeof value === 'string' && idPattern.test(value);
}

function canReview(actor: ReviewActor): boolean {
  return actor.role === 'reviewer' || actor.role === 'admin';
}

function nowIso(options: ReviewReleaseOptions): string {
  const value = (options.now ?? (() => new Date()))();
  if (!Number.isFinite(value.getTime())) throw new Error('Invalid clock value.');
  return value.toISOString();
}

function newId(options: ReviewReleaseOptions): string {
  const value = (options.createId ?? (() => crypto.randomUUID()))();
  if (!validId(value)) throw new Error('Generated identifier is invalid.');
  return value;
}

function event(
  options: ReviewReleaseOptions,
  objectiveId: string,
  itemId: string | null,
  actorId: string,
  action: ReviewEvent['action'],
  at: string,
  details: ReviewEvent['details'],
): ReviewEvent {
  return {
    id: newId(options),
    objectiveId,
    itemId,
    actorId,
    action,
    at,
    details,
  };
}

/** A reviewer or administrator can move a draft bank item into the queue. */
export async function submitItemForReview(
  store: ContentStore,
  itemId: string,
  actor: ReviewActor,
  options: ReviewReleaseOptions = {},
): Promise<ReviewResult> {
  if (!validId(itemId) || !validId(actor.id)) {
    return { ok: false, status: 400, error: 'A valid item and actor are required.' };
  }
  if (!canReview(actor)) {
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
  const at = nowIso(options);
  await store.putItem(updated);
  await store.appendReviewEvent(event(
    options,
    item.objectiveId,
    item.id,
    actor.id,
    'submit',
    at,
    { from: 'draft', to: 'in_review' },
  ));
  return { ok: true, status: 200, item: updated };
}

/**
 * Saves one effective sign-off for the current content pass. A second individual
 * decision is refused; the prototype batch path can update an existing rejection.
 */
export async function decideItemReview(
  store: ContentStore,
  itemId: string,
  decision: ReviewDecision,
  notes: string,
  actor: ReviewActor,
  options: ReviewReleaseOptions & { expectedContentHash?: string } = {},
): Promise<ReviewResult> {
  if (!validId(itemId) || !validId(actor.id)) {
    return { ok: false, status: 400, error: 'A valid item and actor are required.' };
  }
  if (!canReview(actor)) {
    return { ok: false, status: 403, error: 'Reviewer access required.' };
  }
  if (!['approve', 'reject', 'needs_changes'].includes(decision)) {
    return { ok: false, status: 400, error: 'Unsupported review decision.' };
  }
  const comment = notes.trim();
  if (!comment || comment.length > 500) {
    return { ok: false, status: 400, error: 'A short comment of 1 to 500 characters is required.' };
  }
  const item = await store.getItem(itemId);
  if (!item) return { ok: false, status: 404, error: 'Content item not found.' };
  if (item.source !== 'bank' || item.status !== 'in_review') {
    return { ok: false, status: 409, error: 'The item is not awaiting review.' };
  }

  const [publicRecord, confidentialRecord, validationRecord, reviews] = await Promise.all([
    store.getPublicById(itemId, true),
    store.getConfidentialById(itemId),
    store.getValidationById(itemId),
    store.listReviews(itemId),
  ]);
  const evaluation = await evaluateQuestionReviewSource({
    item,
    publicRecord,
    confidentialRecord,
    validationRecord,
    reviews,
  });
  if (evaluation.signoff) {
    return { ok: false, status: 409, error: 'A reviewer decision already exists for this content pass.' };
  }
  if (options.expectedContentHash !== undefined && options.expectedContentHash.length > 128) {
    return { ok: false, status: 400, error: 'Invalid content hash.' };
  }
  if (options.expectedContentHash && options.expectedContentHash !== evaluation.contentHash) {
    return { ok: false, status: 409, error: 'Question content changed. Reload and review the current text.' };
  }

  const at = nowIso(options);
  const review: ItemReview = {
    itemId,
    reviewerId: actor.id,
    decision,
    notes: comment,
    at,
    reviewPass: evaluation.reviewPass,
    contentHash: evaluation.contentHash,
  };
  const updated: ContentItem = {
    ...item,
    status: decision === 'approve' ? 'approved' : 'draft',
  };
  const reviewEvent = event(
    options,
    item.objectiveId,
    itemId,
    actor.id,
    'signoff',
    at,
    {
      decision,
      contentHash: evaluation.contentHash,
      reviewPass: evaluation.reviewPass,
    },
  );
  if (!(await store.putReviewIfAbsent(review))) {
    return { ok: false, status: 409, error: 'A reviewer decision already exists for this content pass.' };
  }
  await store.putItem(updated);
  await store.appendReviewEvent(reviewEvent);
  return {
    ok: true,
    status: 200,
    item: updated,
    review,
    contentHash: evaluation.contentHash,
    reviewPass: evaluation.reviewPass,
  };
}

/** Prototype batch sign-off: approve every item passing every check; skip the rest. */
export async function signOffPassingItems(
  store: ContentStore,
  objectiveId: string,
  actor: ReviewActor,
  comment: string,
  options: ReviewReleaseOptions = {},
): Promise<BatchSignoffResult> {
  if (!validId(objectiveId) || !validId(actor.id)) {
    return { ok: false, status: 400, error: 'A valid objective and actor are required.', approved: 0, skipped: 0 };
  }
  if (!canReview(actor)) {
    return { ok: false, status: 403, error: 'Reviewer access required.', approved: 0, skipped: 0 };
  }
  const notes = comment.trim();
  if (!notes || notes.length > 500) {
    return {
      ok: false,
      status: 400,
      error: 'A short comment of 1 to 500 characters is required.',
      approved: 0,
      skipped: 0,
    };
  }

  const queue = await getReviewQueue(store, objectiveId);
  if (!queue) {
    return { ok: false, status: 404, error: 'Objective not found.', approved: 0, skipped: 0 };
  }
  const passing = queue.questions.filter((question) =>
    question.status !== 'retired'
    && question.checks.every((entry) => entry.passed)
    && !(question.signoff?.decision === 'approve' && question.signoff.contentHash === question.contentHash),
  );
  const batchId = newId(options);
  const at = nowIso(options);
  const reviews: ItemReview[] = passing.map((question) => ({
    itemId: question.id,
    reviewerId: actor.id,
    decision: 'approve',
    notes,
    at,
    reviewPass: question.reviewPass,
    contentHash: question.contentHash,
  }));
  const events = passing.map((question) => event(
    options,
    objectiveId,
    question.id,
    actor.id,
    'batch_signoff',
    at,
    {
      batchId,
      decision: 'approve',
      contentHash: question.contentHash,
      reviewPass: question.reviewPass,
      batch: true,
    },
  ));
  const itemById = new Map((await store.listItems(objectiveId)).map((item) => [item.id, item]));
  const updatedItems = passing.flatMap((question) => {
    const item = itemById.get(question.id);
    return item ? [{ ...item, status: 'approved' as const }] : [];
  });

  await store.commitReviewBatch(reviews, events, updatedItems);
  return {
    ok: true,
    status: 200,
    batchId,
    approved: passing.length,
    skipped: queue.questions.length - passing.length,
  };
}

export type { ContentActorRole } from './ports';
