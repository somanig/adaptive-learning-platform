import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryContentStore } from '../memory';
import {
  decideItemReview,
  getCheckSessionItem,
  getReviewQueue,
  releaseObjective,
  submitItemForReview,
} from '../reviewRelease';
import type { ContentActor, ReviewReleaseOptions } from '../reviewRelease';
import type { ContentItem } from '../ports';

const reviewer: ContentActor = { id: 'reviewer-synthetic-1', role: 'reviewer' };
const secondReviewer: ContentActor = { id: 'reviewer-synthetic-2', role: 'reviewer' };
const admin: ContentActor = { id: 'admin-synthetic-1', role: 'admin' };
const student: ContentActor = { id: 'student-synthetic-1', role: 'student' };
const clock: ReviewReleaseOptions = {
  now: () => new Date('2026-12-31T12:00:00.000Z'),
  createId: () => 'release-synthetic-1',
};

function item(id: string, status: ContentItem['status'] = 'draft'): ContentItem {
  return {
    id,
    objectiveId: 'objective-synthetic-1',
    source: 'bank',
    difficulty: 3,
    stem: 'Synthetic question stem.',
    format: 'numeric',
    status,
    version: 1,
  };
}

async function seed(store: MemoryContentStore, ids: string[]): Promise<void> {
  for (const id of ids) await store.putItem(item(id));
}

test('draft item moves through review, approval and objective release', async () => {
  const store = new MemoryContentStore();
  await seed(store, ['item-synthetic-a', 'item-synthetic-b']);
  const submitted = await submitItemForReview(store, 'item-synthetic-a', reviewer);
  assert.equal(submitted.ok, true);
  assert.equal(submitted.item?.status, 'in_review');
  assert.equal((await getReviewQueue(store)).length, 1);

  const approved = await decideItemReview(store, 'item-synthetic-a', 'approve', 'Synthetic approval.', reviewer, clock);
  assert.equal(approved.ok, true);
  assert.equal(approved.review?.reviewerId, reviewer.id);
  assert.equal(approved.review?.decision, 'approve');
  assert.equal(approved.review?.at, '2026-12-31T12:00:00.000Z');
  assert.equal(approved.item?.status, 'approved');

  const blocked = await releaseObjective(store, 'objective-synthetic-1', admin, clock);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.status, 409);

  await submitItemForReview(store, 'item-synthetic-b', reviewer);
  await decideItemReview(store, 'item-synthetic-b', 'approve', 'Synthetic approval.', reviewer, clock);
  const released = await releaseObjective(store, 'objective-synthetic-1', admin, clock);
  assert.equal(released.ok, true);
  assert.equal(released.release?.releasedBy, admin.id);
  assert.equal(released.release?.at, '2026-12-31T12:00:00.000Z');
  assert.deepEqual(released.release?.itemIds, ['item-synthetic-a', 'item-synthetic-b']);
  assert.equal((await store.getItem('item-synthetic-a'))?.status, 'released');
});

test('review submission and decisions from non-reviewers are refused', async () => {
  const store = new MemoryContentStore();
  await seed(store, ['item-synthetic-a']);
  assert.equal((await submitItemForReview(store, 'item-synthetic-a', student)).status, 403);
  await submitItemForReview(store, 'item-synthetic-a', reviewer);
  assert.equal((await decideItemReview(store, 'item-synthetic-a', 'approve', '', student, clock)).status, 403);
});

test('second sign-off on the same item is refused', async () => {
  const store = new MemoryContentStore();
  await seed(store, ['item-synthetic-a']);
  await submitItemForReview(store, 'item-synthetic-a', reviewer);
  assert.equal((await decideItemReview(store, 'item-synthetic-a', 'approve', '', reviewer, clock)).ok, true);
  assert.equal((await decideItemReview(store, 'item-synthetic-a', 'approve', '', secondReviewer, clock)).status, 409);
  assert.equal((await store.listReviews('item-synthetic-a')).length, 1);
});

test('release is refused while any required item lacks an approval', async () => {
  const store = new MemoryContentStore();
  await seed(store, ['item-synthetic-a', 'item-synthetic-b']);
  await submitItemForReview(store, 'item-synthetic-a', reviewer);
  await decideItemReview(store, 'item-synthetic-a', 'approve', '', reviewer, clock);
  const result = await releaseObjective(store, 'objective-synthetic-1', admin, clock);
  assert.equal(result.ok, false);
  assert.equal(result.status, 409);
  assert.equal((await store.listReleases()).length, 0);
});

test('check session refuses draft, retired and unreleased items, and serves released bank items', async () => {
  const store = new MemoryContentStore();
  await seed(store, ['draft-item']);
  await store.putItem(item('retired-item', 'retired'));
  await store.putItem(item('approved-unreleased-item', 'approved'));
  for (const id of ['draft-item', 'retired-item', 'approved-unreleased-item']) {
    assert.equal((await getCheckSessionItem(store, id)).ok, false);
  }
  await store.putReview({ itemId: 'approved-unreleased-item', reviewerId: reviewer.id, decision: 'approve', notes: '', at: '2026-12-31T12:00:00.000Z' });
  await submitItemForReview(store, 'draft-item', reviewer);
  await decideItemReview(store, 'draft-item', 'approve', '', reviewer, clock);
  const released = await releaseObjective(store, 'objective-synthetic-1', admin, clock);
  assert.equal(released.ok, true);
  const served = await getCheckSessionItem(store, 'draft-item');
  assert.equal(served.ok, true);
  assert.equal(served.item?.id, 'draft-item');
});

test('generated content cannot be submitted or served as a check-bank item', async () => {
  const store = new MemoryContentStore();
  await store.putItem({ ...item('generated-item'), source: 'generated' });
  assert.equal((await submitItemForReview(store, 'generated-item', reviewer)).status, 409);
  assert.equal((await getCheckSessionItem(store, 'generated-item')).ok, false);
});
