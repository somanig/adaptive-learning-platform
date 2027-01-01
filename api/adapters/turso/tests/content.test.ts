import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import type {
  ContentItem,
  ContentRelease,
  ContentReleaseAudit,
  ItemReview,
  QuestionReport,
  ReviewEvent,
} from '../../../content/ports';
import { TursoContentStore } from '../content';
import { openTestDatabase, type TestDatabase } from './tursoTestDb';

let db: TestDatabase;
let store: TursoContentStore;

before(async () => {
  db = await openTestDatabase();
  store = new TursoContentStore(db.sql);
});

after(() => db.close());

function makeItem(overrides: Partial<ContentItem> = {}): ContentItem {
  return {
    id: 'item-synthetic-1',
    objectiveId: 'objective-synthetic-1',
    source: 'bank',
    difficulty: 3,
    stem: 'What is 2 + 3?',
    format: 'numeric',
    status: 'draft',
    version: 1,
    ...overrides,
  };
}

function makeReview(overrides: Partial<ItemReview> = {}): ItemReview {
  return {
    itemId: 'item-synthetic-1',
    reviewerId: 'reviewer-synthetic-1',
    decision: 'approve',
    notes: 'Looks correct.',
    at: '2026-12-31T10:00:00.000Z',
    reviewPass: 1,
    contentHash: 'hash-synthetic-1',
    ...overrides,
  };
}

function makeRelease(overrides: Partial<ContentRelease> = {}): ContentRelease {
  return {
    id: 'release-synthetic-1',
    objectiveId: 'objective-synthetic-1',
    itemIds: ['item-synthetic-1'],
    itemContentHashes: { 'item-synthetic-1': 'hash-synthetic-1' },
    releasedBy: 'admin-synthetic-1',
    at: '2026-12-31T11:00:00.000Z',
    batchId: 'batch-synthetic-1',
    active: true,
    ...overrides,
  };
}

test('items and reviews round-trip through the real content tables', async () => {
  await store.putItem(makeItem());
  await store.putItem(makeItem({ status: 'in_review', objectiveId: 'objective-synthetic-2', version: 2 }));
  const loaded = await store.getItem('item-synthetic-1');
  assert.deepEqual(loaded, makeItem({ status: 'in_review', objectiveId: 'objective-synthetic-2', version: 2 }));
  const all = await store.listItems();
  assert.equal(all.length, 1);
  const scoped = await store.listItems('objective-synthetic-1');
  assert.equal(scoped.length, 0);
  const other = await store.listItems('objective-synthetic-2');
  assert.equal(other.length, 1);

  const first = makeReview();
  const second = makeReview({ reviewPass: 2, reviewerId: 'reviewer-synthetic-2', notes: 'Second pass.' });
  assert.equal(await store.putReviewIfAbsent(first), true);
  assert.equal(await store.putReviewIfAbsent(first), false);
  await store.putReview(second);
  const reviews = await store.listReviews('item-synthetic-1');
  assert.deepEqual(reviews, [first, second]);
});

test('review events, releases, audits and withdrawals persist in order', async () => {
  const event: ReviewEvent = {
    id: 'event-synthetic-1',
    objectiveId: 'objective-synthetic-2',
    itemId: 'item-synthetic-1',
    actorId: 'reviewer-synthetic-1',
    action: 'signoff',
    at: '2026-12-31T10:05:00.000Z',
    details: { decision: 'approve', reviewPass: 1, batch: false },
  };
  await store.appendReviewEvent(event);
  const events = await store.listReviewEvents('objective-synthetic-2');
  assert.deepEqual(events, [event]);

  const release = makeRelease();
  await store.putRelease(release);
  const releases = await store.listReleases('objective-synthetic-1');
  assert.equal(releases.length, 1);
  assert.equal(releases[0]?.active, true);
  assert.equal(releases[0]?.batchId, 'batch-synthetic-1');
  assert.deepEqual(releases[0]?.itemContentHashes, release.itemContentHashes);
  assert.equal(typeof releases[0]?.writeSequence, 'number');

  const auditOne: ContentReleaseAudit = {
    id: 'audit-synthetic-1',
    batchId: 'batch-synthetic-1',
    action: 'release',
    objectiveId: 'objective-synthetic-1',
    actorId: 'admin-synthetic-1',
    at: '2026-12-31T11:00:00.000Z',
    itemCount: 1,
    approvedCount: 1,
    note: null,
  };
  const auditTwo: ContentReleaseAudit = {
    ...auditOne,
    id: 'audit-synthetic-2',
    action: 'withdraw',
    at: '2026-12-31T12:00:00.000Z',
    note: 'Withdrawn for review.',
  };
  await store.commitWithdrawalBatch(
    ['release-synthetic-1'],
    [auditTwo],
    [makeItem({ status: 'in_review' })],
    [{ ...event, id: 'event-synthetic-2', action: 'withdraw', at: '2026-12-31T12:00:00.000Z', details: { reason: 'review' } }],
  );
  const afterWithdraw = await store.listReleases('objective-synthetic-1');
  assert.equal(afterWithdraw[0]?.active, false);
  const audits = await store.listReleaseAudits('objective-synthetic-1');
  assert.deepEqual(audits.map((audit) => audit.id), ['audit-synthetic-2']);
  assert.equal((await store.getItem('item-synthetic-1'))?.status, 'in_review');
  assert.equal((await store.listReviewEvents('objective-synthetic-2')).length, 2);

  await store.appendReleaseAudit(auditOne);
  assert.deepEqual((await store.listReleaseAudits()).map((audit) => audit.id), ['audit-synthetic-2', 'audit-synthetic-1']);
});

test('generated items round-trip with boolean and parameter fields', async () => {
  const generated = {
    id: 'generated-synthetic-1',
    objectiveId: 'objective-synthetic-1',
    generatorVersion: 'template-v1',
    seedParams: { seed: 7, difficulty: 3, variant: 'a', flagged: false },
    flagged: true,
    servedCount: 4,
  };
  await store.putGeneratedItem(generated);
  assert.deepEqual(await store.getGeneratedItem('generated-synthetic-1'), generated);
  assert.equal((await store.listGeneratedItems('objective-synthetic-1')).length, 1);
  assert.equal((await store.listGeneratedItems('objective-other')).length, 0);
});

test('question reports are insert-once and read back without a learner id', async () => {
  const report: QuestionReport = {
    id: 'report-hash-synthetic-1',
    itemId: 'item-synthetic-1',
    objectiveId: 'objective-synthetic-1',
    reason: 'wrong_answer',
    status: 'open',
    at: '2026-12-31T10:00:00.000Z',
  };
  assert.equal(await store.putQuestionReportIfAbsent(report), true);
  assert.equal(await store.putQuestionReportIfAbsent({ ...report, reason: 'unclear_question' }), false);
  assert.deepEqual(await store.getQuestionReport(report.id), report);
  assert.equal(await store.getQuestionReport('report-hash-missing'), null);

  const reasons: QuestionReport['reason'][] = [
    'unclear_question',
    'typo_or_broken',
    'not_the_topic',
    'unsafe_or_unkind',
  ];
  for (const [index, reason] of reasons.entries()) {
    await store.putQuestionReportIfAbsent({
      ...report,
      id: `report-hash-${reason}`,
      itemId: `item-synthetic-${index + 2}`,
      reason,
      at: '2026-12-30T10:00:00.000Z',
    });
  }
  const queue = await store.listQuestionReports();
  assert.equal(queue.length, 5);
  assert.equal(queue[0]?.id, report.id);
  assert.deepEqual(
    queue.slice(1).map((entry) => entry.reason).sort(),
    [...reasons].sort(),
  );
  assert.deepEqual(Object.keys(queue[0] ?? {}).sort(), ['at', 'id', 'itemId', 'objectiveId', 'reason', 'status']);
});
