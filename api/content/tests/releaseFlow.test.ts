import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryContentStore } from '../memory';
import { evaluateObjectiveReleaseGate, listObjectiveReleaseGates } from '../reviewQueue';
import {
  releaseObjective,
  releaseObjectives,
  withdrawObjective,
  withdrawObjectives,
} from '../reviewRelease';
import { decideItemReview, submitItemForReview } from '../reviewSignoff';
import {
  admin,
  fixedOptions,
  reviewer,
  seedBankItem,
  student,
} from './reviewReleaseFixtures';

async function approve(store: MemoryContentStore, itemId: string, prefix: string) {
  await submitItemForReview(store, itemId, reviewer, fixedOptions(prefix + '-submit'));
  return decideItemReview(
    store,
    itemId,
    'approve',
    'Synthetic approval.',
    reviewer,
    fixedOptions(prefix + '-approve'),
  );
}

test('objective release is refused while any required item lacks an approval', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'release-a', 'release-objective');
  await seedBankItem(store, 'release-b', 'release-objective');
  await approve(store, 'release-a', 'release-a');
  const result = await releaseObjective(store, 'release-objective', admin, fixedOptions('blocked-release'));
  assert.equal(result.ok, false);
  assert.equal(result.status, 409);
  assert.equal((await store.listReleases('release-objective')).length, 0);
  assert.equal((await store.listReleaseAudits('release-objective')).length, 0);
});

test('release is refused when an objective has no releasable bank items', async () => {
  const store = new MemoryContentStore();
  const empty = await releaseObjective(store, 'empty-objective', admin, fixedOptions('empty'));
  assert.equal(empty.ok, false);
  assert.equal(empty.status, 409);

  await seedBankItem(store, 'retired-only', 'retired-objective', 'retired');
  const retired = await releaseObjective(store, 'retired-objective', admin, fixedOptions('retired'));
  assert.equal(retired.ok, false);
  assert.equal(retired.status, 409);
  assert.equal((await store.listReleases('retired-objective')).length, 0);
});

test('only administrators can release an objective', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'release-role', 'release-role-objective');
  await approve(store, 'release-role', 'role-approve');
  assert.equal((await releaseObjective(store, 'release-role-objective', reviewer)).status, 403);
  assert.equal((await releaseObjective(store, 'release-role-objective', student)).status, 403);
});

test('successful release records actor, time, objective, item count and approved count', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'release-success-a', 'release-success');
  await seedBankItem(store, 'release-success-b', 'release-success');
  await seedBankItem(store, 'release-success-retired', 'release-success', 'retired');
  await approve(store, 'release-success-a', 'success-a');
  await approve(store, 'release-success-b', 'success-b');

  const result = await releaseObjective(store, 'release-success', admin, fixedOptions('release-success'));
  assert.equal(result.ok, true);
  assert.equal(result.release?.objectiveId, 'release-success');
  assert.equal(result.release?.releasedBy, admin.id);
  assert.equal(result.release?.at, '2026-12-31T12:00:00.000Z');
  assert.deepEqual(result.release?.itemIds, ['release-success-a', 'release-success-b']);
  assert.equal((await store.getItem('release-success-a'))?.status, 'released');
  assert.equal((await store.getItem('release-success-b'))?.status, 'released');
  assert.equal((await store.getItem('release-success-retired'))?.status, 'retired');

  const audits = await store.listReleaseAudits('release-success');
  assert.equal(audits.length, 1);
  assert.equal(audits[0].action, 'release');
  assert.equal(audits[0].actorId, admin.id);
  assert.equal(audits[0].at, '2026-12-31T12:00:00.000Z');
  assert.equal(audits[0].itemCount, 2);
  assert.equal(audits[0].approvedCount, 2);
  assert.equal(audits[0].batchId, result.release?.batchId);
});

test('a second release of an unchanged objective is allowed and audited again', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'release-repeat', 'release-repeat-objective');
  await approve(store, 'release-repeat', 'repeat-approve');

  const first = await releaseObjective(store, 'release-repeat-objective', admin, fixedOptions('repeat-first'));
  const second = await releaseObjective(store, 'release-repeat-objective', admin, fixedOptions('repeat-second'));
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  assert.notEqual(first.release?.id, second.release?.id);
  assert.notEqual(first.release?.batchId, second.release?.batchId);
  assert.equal((await store.listReleases('release-repeat-objective')).length, 2);
  assert.equal((await store.listReleaseAudits('release-repeat-objective')).length, 2);
});

test('batch release is atomic: one blocked objective prevents every release and audit', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'batch-ready-item', 'batch-ready-objective');
  await seedBankItem(store, 'batch-blocked-item', 'batch-blocked-objective');
  await approve(store, 'batch-ready-item', 'batch-ready');
  const result = await releaseObjectives(
    store,
    ['batch-ready-objective', 'batch-blocked-objective'],
    admin,
    fixedOptions('batch-release'),
  );
  assert.equal(result.ok, false);
  assert.equal(result.status, 409);
  assert.deepEqual(result.released, []);
  assert.equal(result.refused.length, 1);
  assert.equal(result.refused[0].objectiveId, 'batch-blocked-objective');
  assert.equal((await store.listReleases()).length, 0);
  assert.equal((await store.listReleaseAudits()).length, 0);
  assert.equal((await store.getItem('batch-ready-item'))?.status, 'approved');
});

test('batch release deduplicates objective IDs and writes one audit per released objective', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'batch-one', 'batch-objective-one');
  await seedBankItem(store, 'batch-two', 'batch-objective-two');
  await approve(store, 'batch-one', 'batch-one-approve');
  await approve(store, 'batch-two', 'batch-two-approve');
  const result = await releaseObjectives(
    store,
    ['batch-objective-one', 'batch-objective-one', 'batch-objective-two'],
    admin,
    fixedOptions('batch-good'),
  );
  assert.equal(result.ok, true);
  assert.deepEqual(result.released, ['batch-objective-one', 'batch-objective-two']);
  assert.equal((await store.listReleases()).length, 2);
  assert.equal((await store.listReleaseAudits()).length, 2);
});

test('batch release validates an empty, malformed or overlarge objective list', async () => {
  const store = new MemoryContentStore();
  assert.equal((await releaseObjectives(store, [], admin)).status, 400);
  assert.equal((await releaseObjectives(store, ['bad/objective'], admin)).status, 400);
  assert.equal((await releaseObjectives(store, Array.from({ length: 51 }, (_, index) => 'objective-' + index), admin)).status, 400);
});

test('release gate listing reflects released state after the release transaction', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'list-release-item', 'list-release-objective');
  await approve(store, 'list-release-item', 'list-release-approve');
  const before = await listObjectiveReleaseGates(store);
  assert.equal(before[0].released, false);
  await releaseObjective(store, 'list-release-objective', admin, fixedOptions('list-release'));
  const after = await listObjectiveReleaseGates(store);
  assert.equal(after[0].released, true);
  assert.equal(after[0].gate.canRelease, true);
});

test('withdrawal is refused for a missing or unreleased objective', async () => {
  const store = new MemoryContentStore();
  assert.equal((await withdrawObjective(store, 'missing-objective', admin, 'Synthetic reason.')).status, 409);
  await seedBankItem(store, 'withdraw-not-released', 'withdraw-objective');
  assert.equal((await withdrawObjective(store, 'withdraw-objective', admin, 'Synthetic reason.')).status, 409);
  assert.equal((await store.listReleaseAudits()).length, 0);
});

test('withdrawal requires an administrator and a bounded reason', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'withdraw-role', 'withdraw-role-objective');
  await approve(store, 'withdraw-role', 'withdraw-role-approve');
  await releaseObjective(store, 'withdraw-role-objective', admin, fixedOptions('withdraw-role-release'));
  assert.equal((await withdrawObjective(store, 'withdraw-role-objective', reviewer, 'Synthetic reason.')).status, 403);
  assert.equal((await withdrawObjective(store, 'withdraw-role-objective', admin, '')).status, 400);
  assert.equal((await withdrawObjective(store, 'withdraw-role-objective', admin, 'x'.repeat(1001))).status, 400);
});

test('withdrawal clears active release, returns items to approved and writes audit', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'withdraw-success', 'withdraw-success-objective');
  await approve(store, 'withdraw-success', 'withdraw-success-approve');
  await releaseObjective(store, 'withdraw-success-objective', admin, fixedOptions('withdraw-success-release'));
  await releaseObjective(store, 'withdraw-success-objective', admin, fixedOptions('withdraw-success-repeat'));
  const withdrawn = await withdrawObjective(
    store,
    'withdraw-success-objective',
    admin,
    'Synthetic release withdrawal reason.',
    fixedOptions('withdraw-success'),
  );
  assert.equal(withdrawn.ok, true);
  assert.deepEqual(withdrawn.withdrawn, ['withdraw-success-objective']);
  assert.equal((await store.getItem('withdraw-success'))?.status, 'approved');
  assert.equal((await store.listReleases('withdraw-success-objective')).filter((entry) => entry.active).length, 0);
  const audits = await store.listReleaseAudits('withdraw-success-objective');
  assert.equal(audits.length, 3);
  assert.equal(audits[2].action, 'withdraw');
  assert.equal(audits[2].actorId, admin.id);
  assert.equal(audits[2].itemCount, 1);
  assert.equal(audits[2].note, null);
  const events = await store.listReviewEvents('withdraw-success-objective');
  assert.ok(events.some((entry) => entry.action === 'withdraw'));
});

test('withdraw batch is all-or-none when one objective is not released', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'withdraw-ready', 'withdraw-ready-objective');
  await seedBankItem(store, 'withdraw-blocked', 'withdraw-blocked-objective');
  await approve(store, 'withdraw-ready', 'withdraw-ready-approve');
  await releaseObjective(store, 'withdraw-ready-objective', admin, fixedOptions('withdraw-ready-release'));
  const result = await withdrawObjectives(
    store,
    ['withdraw-ready-objective', 'withdraw-blocked-objective'],
    admin,
    'Synthetic withdrawal.',
    fixedOptions('withdraw-batch'),
  );
  assert.equal(result.ok, false);
  assert.equal(result.status, 409);
  assert.equal((await store.listReleaseAudits()).length, 1);
  assert.equal((await store.listReleases('withdraw-ready-objective')).filter((entry) => entry.active).length, 1);
});

test('release and withdrawal audit lines do not include learner or question content', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'audit-safe', 'audit-safe-objective');
  await approve(store, 'audit-safe', 'audit-safe-approve');
  await releaseObjective(store, 'audit-safe-objective', admin, fixedOptions('audit-safe-release'));
  await withdrawObjective(store, 'audit-safe-objective', admin, 'Synthetic reason.', fixedOptions('audit-safe-withdraw'));
  const audits = await store.listReleaseAudits('audit-safe-objective');
  const serialized = JSON.stringify(audits);
  assert.equal(serialized.includes('canonicalAnswer'), false);
  assert.equal(serialized.includes('Synthetic question'), false);
  assert.equal(serialized.includes('learner'), false);
  assert.ok(audits.every((entry) => entry.actorId === admin.id));
});
