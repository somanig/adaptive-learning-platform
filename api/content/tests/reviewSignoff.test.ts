import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryContentStore } from '../memory';
import {
  decideItemReview,
  signOffPassingItems,
  submitItemForReview,
} from '../reviewSignoff';
import { getReviewQueue } from '../reviewQueue';
import {
  admin,
  fixedOptions,
  reviewer,
  reviewerTwo,
  seedBankItem,
  student,
} from './reviewReleaseFixtures';

test('reviewer can submit a draft bank item and the queue records the submit event', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'signoff-submit');
  const result = await submitItemForReview(store, 'signoff-submit', reviewer, fixedOptions('submit'));
  assert.equal(result.ok, true);
  assert.equal(result.item?.status, 'in_review');
  const events = await store.listReviewEvents('objective-synthetic-1');
  assert.equal(events.length, 1);
  assert.equal(events[0].action, 'submit');
  assert.equal(events[0].actorId, reviewer.id);
});

test('administrator has the same reviewer permission as the prototype reviewer guard', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'signoff-admin');
  const result = await submitItemForReview(store, 'signoff-admin', admin, fixedOptions('admin-submit'));
  assert.equal(result.ok, true);
});

test('student and guardian roles are refused for queue submission and decisions', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'signoff-role');
  assert.equal((await submitItemForReview(store, 'signoff-role', student)).status, 403);
  assert.equal((await submitItemForReview(store, 'signoff-role', { id: 'guardian-synthetic-1', role: 'guardian' })).status, 403);
  await submitItemForReview(store, 'signoff-role', reviewer, fixedOptions('role-submit'));
  assert.equal((await decideItemReview(store, 'signoff-role', 'approve', 'Synthetic note.', student)).status, 403);
  assert.equal((await decideItemReview(
    store,
    'signoff-role',
    'approve',
    'Synthetic note.',
    { id: 'guardian-synthetic-1', role: 'guardian' },
  )).status, 403);
});

test('submission rejects invalid identifiers, missing items, generated items and wrong states', async () => {
  const store = new MemoryContentStore();
  assert.equal((await submitItemForReview(store, '../bad', reviewer)).status, 400);
  assert.equal((await submitItemForReview(store, 'not-present', reviewer)).status, 404);
  await store.putItem({
    id: 'signoff-generated',
    objectiveId: 'objective-synthetic-1',
    source: 'generated',
    difficulty: 2,
    stem: 'Synthetic generated item.',
    format: 'numeric',
    status: 'draft',
    version: 1,
  });
  assert.equal((await submitItemForReview(store, 'signoff-generated', reviewer)).status, 409);
  await seedBankItem(store, 'signoff-wrong-state', 'objective-synthetic-1', 'approved');
  assert.equal((await submitItemForReview(store, 'signoff-wrong-state', reviewer)).status, 409);
});

test('decision requires reviewer or admin, a pending item and a bounded non-empty comment', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'signoff-validation');
  assert.equal((await decideItemReview(store, 'signoff-validation', 'approve', 'Synthetic note.', reviewer)).status, 409);
  await submitItemForReview(store, 'signoff-validation', reviewer, fixedOptions('validation-submit'));
  assert.equal((await decideItemReview(store, 'signoff-validation', 'approve', '', reviewer)).status, 400);
  assert.equal((await decideItemReview(store, 'signoff-validation', 'approve', 'x'.repeat(501), reviewer)).status, 400);
  assert.equal((await decideItemReview(store, 'signoff-validation', 'invalid' as never, 'Synthetic note.', reviewer)).status, 400);
  assert.equal((await decideItemReview(store, 'signoff-validation', 'approve', 'Synthetic note.', admin, fixedOptions('validation-admin'))).ok, true);
});

test('sign-off stores reviewer, decision, time, content hash and review pass', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'signoff-record');
  await submitItemForReview(store, 'signoff-record', reviewer, fixedOptions('record-submit'));
  const result = await decideItemReview(
    store,
    'signoff-record',
    'approve',
    'Synthetic approval comment.',
    reviewer,
    fixedOptions('record-decision'),
  );
  assert.equal(result.ok, true);
  assert.equal(result.review?.reviewerId, reviewer.id);
  assert.equal(result.review?.decision, 'approve');
  assert.equal(result.review?.notes, 'Synthetic approval comment.');
  assert.equal(result.review?.at, '2026-12-31T12:00:00.000Z');
  assert.equal(result.review?.reviewPass, 1);
  assert.equal(result.review?.contentHash?.length, 64);
  assert.equal(result.item?.status, 'approved');
});

test('second sign-off on the same item and content pass is refused', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'signoff-once');
  await submitItemForReview(store, 'signoff-once', reviewer, fixedOptions('once-submit'));
  const first = await decideItemReview(
    store,
    'signoff-once',
    'approve',
    'Synthetic approval.',
    reviewer,
    fixedOptions('once-first'),
  );
  assert.equal(first.ok, true);
  await store.putItem({ ...(await store.getItem('signoff-once'))!, status: 'in_review' });
  const second = await decideItemReview(
    store,
    'signoff-once',
    'reject',
    'Synthetic second decision.',
    reviewerTwo,
    fixedOptions('once-second'),
  );
  assert.equal(second.ok, false);
  assert.equal(second.status, 409);
  assert.equal((await store.listReviews('signoff-once')).length, 1);
});

test('stale expected content hash refuses the sign-off without writing a review', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'signoff-stale');
  await submitItemForReview(store, 'signoff-stale', reviewer, fixedOptions('stale-submit'));
  const result = await decideItemReview(
    store,
    'signoff-stale',
    'approve',
    'Synthetic approval.',
    reviewer,
    { ...fixedOptions('stale-decision'), expectedContentHash: 'wrong-hash' },
  );
  assert.equal(result.status, 409);
  assert.equal((await store.listReviews('signoff-stale')).length, 0);
});

test('reject decisions return the item to draft and block the release gate', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'signoff-reject');
  await submitItemForReview(store, 'signoff-reject', reviewer, fixedOptions('reject-submit'));
  const result = await decideItemReview(
    store,
    'signoff-reject',
    'reject',
    'Synthetic changes required.',
    reviewer,
    fixedOptions('reject-decision'),
  );
  assert.equal(result.item?.status, 'draft');
  assert.equal(result.review?.decision, 'reject');
  const queue = await getReviewQueue(store, 'objective-synthetic-1');
  assert.ok(queue);
  assert.equal(queue.summary.rejected, 1);
  assert.equal(queue.gate.canRelease, false);
});

test('audit events never copy reviewer comments or learner data', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'signoff-private-note');
  await submitItemForReview(store, 'signoff-private-note', reviewer, fixedOptions('private-submit'));
  await decideItemReview(
    store,
    'signoff-private-note',
    'approve',
    'Synthetic learner context must remain in the review record only.',
    reviewer,
    fixedOptions('private-decision'),
  );
  const events = await store.listReviewEvents('objective-synthetic-1');
  const serialized = JSON.stringify(events);
  assert.equal(serialized.includes('Synthetic learner context'), false);
  assert.equal(serialized.includes('canonicalAnswer'), false);
  assert.equal(serialized.includes('stem'), false);
  assert.ok(events.every((entry) => entry.actorId === reviewer.id));
});

test('batch sign-off approves passing items, skips failed items and records metadata-only events', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'batch-good', 'batch-objective');
  await seedBankItem(store, 'batch-bad', 'batch-objective');
  await seedBankItem(store, 'batch-retired', 'batch-objective', 'retired');
  const bad = await store.getPublicById('batch-bad', true);
  assert.ok(bad);
  const confidential = await store.getConfidentialById('batch-bad');
  const validation = await store.getValidationById('batch-bad');
  const versions = await store.listVersionsByQuestionId('batch-bad');
  assert.ok(confidential && validation && versions.length > 0);
  const badPublic = { ...bad, quarantineStatus: 'quarantined_hint_leak' as const };
  await store.upsertBundlesIdempotent({
    bundles: [{
      publicRecord: badPublic,
      confidentialRecord: confidential,
      validationRecord: validation,
      versionRecord: {
        ...versions[0],
        versionDocId: 'version-batch-bad-quarantine',
        publicSnapshot: badPublic,
        confidentialSnapshot: confidential,
      },
    }],
    workedExamples: [],
    report: (await store.listLatestMigrationReports(1))[0],
  });
  const result = await signOffPassingItems(
    store,
    'batch-objective',
    reviewer,
    'Synthetic batch approval.',
    fixedOptions('batch'),
  );
  assert.equal(result.ok, true);
  assert.equal(result.approved, 1);
  assert.equal(result.skipped, 2);
  assert.equal((await store.getItem('batch-good'))?.status, 'approved');
  assert.equal((await store.getItem('batch-bad'))?.status, 'draft');
  assert.equal((await store.getItem('batch-retired'))?.status, 'retired');
  const events = await store.listReviewEvents('batch-objective');
  assert.equal(events.filter((entry) => entry.action === 'batch_signoff').length, 1);
  assert.equal(JSON.stringify(events).includes('Synthetic batch approval.'), false);
});

test('batch sign-off refuses empty or overlong comments and non-reviewers', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'batch-validation', 'batch-validation-objective');
  assert.equal((await signOffPassingItems(store, 'batch-validation-objective', reviewer, '')).status, 400);
  assert.equal((await signOffPassingItems(store, 'batch-validation-objective', reviewer, 'x'.repeat(501))).status, 400);
  assert.equal((await signOffPassingItems(store, 'batch-validation-objective', student, 'Synthetic comment.')).status, 403);
  assert.equal((await signOffPassingItems(store, 'missing-objective', reviewer, 'Synthetic comment.')).status, 404);
});

test('batch sign-off skips an item already approved for the current content hash', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'batch-already', 'batch-already-objective');
  const first = await signOffPassingItems(
    store,
    'batch-already-objective',
    reviewer,
    'Synthetic first batch.',
    fixedOptions('batch-first'),
  );
  const second = await signOffPassingItems(
    store,
    'batch-already-objective',
    reviewerTwo,
    'Synthetic second batch.',
    fixedOptions('batch-second'),
  );
  assert.equal(first.approved, 1);
  assert.equal(second.approved, 0);
  assert.equal(second.skipped, 1);
  assert.equal((await store.listReviews('batch-already')).length, 1);
});
