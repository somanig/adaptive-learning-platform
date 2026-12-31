import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryContentStore } from '../memory';
import type { ContentRelease, ContentReleaseAudit, ItemReview, ReviewEvent } from '../ports';
import { seedBankItem } from './reviewReleaseFixtures';

function review(itemId: string, pass = 1): ItemReview {
  return {
    itemId,
    reviewerId: 'reviewer-synthetic-1',
    decision: 'approve',
    notes: 'Synthetic approval.',
    at: '2026-12-31T12:00:00.000Z',
    reviewPass: pass,
    contentHash: 'hash-' + pass,
  };
}

function event(id: string, objectiveId: string): ReviewEvent {
  return {
    id,
    objectiveId,
    itemId: null,
    actorId: 'reviewer-synthetic-1',
    action: 'signoff',
    at: '2026-12-31T12:00:00.000Z',
    details: { decision: 'approve', reviewPass: 1 },
  };
}

function release(id: string, objectiveId: string): ContentRelease {
  return {
    id,
    objectiveId,
    itemIds: ['store-item'],
    itemContentHashes: { 'store-item': 'hash-1' },
    releasedBy: 'admin-synthetic-1',
    at: '2026-12-31T12:00:00.000Z',
    batchId: 'batch-' + id,
    active: true,
  };
}

function audit(id: string, objectiveId: string): ContentReleaseAudit {
  return {
    id,
    batchId: 'batch-' + id,
    action: 'release',
    objectiveId,
    actorId: 'admin-synthetic-1',
    at: '2026-12-31T12:00:00.000Z',
    itemCount: 1,
    approvedCount: 1,
    note: null,
  };
}

test('putReviewIfAbsent enforces one decision per item and review pass', async () => {
  const store = new MemoryContentStore();
  assert.equal(await store.putReviewIfAbsent(review('store-item')), true);
  assert.equal(await store.putReviewIfAbsent(review('store-item')), false);
  assert.equal(await store.putReviewIfAbsent(review('store-item', 2)), true);
  assert.equal((await store.listReviews('store-item')).length, 2);
});

test('upsertReviewForPass follows the prototype same-pass replacement behaviour', async () => {
  const store = new MemoryContentStore();
  await store.upsertReviewForPass(review('store-upsert'));
  const replacement = {
    ...review('store-upsert'),
    reviewerId: 'reviewer-synthetic-2',
    decision: 'reject' as const,
    notes: 'Synthetic revised decision.',
  };
  const saved = await store.upsertReviewForPass(replacement);
  assert.equal(saved.reviewerId, 'reviewer-synthetic-2');
  assert.equal((await store.listReviews('store-upsert')).length, 1);
  assert.equal((await store.listReviews('store-upsert'))[0].decision, 'reject');
});

test('review event listing is objective-scoped, ordered and returns copies', async () => {
  const store = new MemoryContentStore();
  await store.appendReviewEvent({ ...event('event-b', 'objective-b'), at: '2026-12-31T12:02:00.000Z' });
  await store.appendReviewEvent({ ...event('event-a', 'objective-a'), at: '2026-12-31T12:01:00.000Z' });
  const all = await store.listReviewEvents();
  assert.deepEqual(all.map((entry) => entry.id), ['event-a', 'event-b']);
  assert.deepEqual((await store.listReviewEvents('objective-a')).map((entry) => entry.id), ['event-a']);
  all[0] = { ...all[0], details: { ...all[0].details, decision: 'mutated' } };
  assert.equal((await store.listReviewEvents('objective-a'))[0].details.decision, 'approve');
});

test('release batch commits records, audit and item statuses together', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'store-item', 'store-objective', 'approved');
  await store.commitReleaseBatch(
    [release('release-store', 'store-objective')],
    [audit('audit-store', 'store-objective')],
    [{ ...(await store.getItem('store-item'))!, status: 'released' }],
  );
  assert.equal((await store.getItem('store-item'))?.status, 'released');
  assert.equal((await store.listReleases('store-objective')).length, 1);
  assert.equal((await store.listReleaseAudits('store-objective')).length, 1);
});

test('release audit listing is objective-scoped and ordered', async () => {
  const store = new MemoryContentStore();
  await store.appendReleaseAudit(audit('audit-b', 'objective-b'));
  await store.appendReleaseAudit(audit('audit-a', 'objective-a'));
  assert.deepEqual((await store.listReleaseAudits()).map((entry) => entry.id), ['audit-a', 'audit-b']);
  assert.deepEqual((await store.listReleaseAudits('objective-b')).map((entry) => entry.id), ['audit-b']);
});

test('withdrawal batch marks releases inactive and stores withdrawal events', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'store-withdraw', 'store-withdraw-objective', 'approved');
  await store.commitReleaseBatch(
    [release('release-withdraw', 'store-withdraw-objective')],
    [audit('audit-before-withdraw', 'store-withdraw-objective')],
    [{ ...(await store.getItem('store-withdraw'))!, status: 'released' }],
  );
  await store.commitWithdrawalBatch(
    ['release-withdraw'],
    [{
      ...audit('audit-withdraw', 'store-withdraw-objective'),
      action: 'withdraw',
      note: null,
    }],
    [{ ...(await store.getItem('store-withdraw'))!, status: 'approved' }],
    [{
      id: 'withdraw-event',
      objectiveId: 'store-withdraw-objective',
      itemId: null,
      actorId: 'admin-synthetic-1',
      action: 'withdraw',
      at: '2026-12-31T12:05:00.000Z',
      details: { itemCount: 1 },
    }],
  );
  assert.equal((await store.listReleases('store-withdraw-objective'))[0].active, false);
  assert.equal((await store.getItem('store-withdraw'))?.status, 'approved');
  assert.equal((await store.listReleaseAudits('store-withdraw-objective')).length, 2);
  assert.equal((await store.listReviewEvents('store-withdraw-objective'))[0].action, 'withdraw');
});
