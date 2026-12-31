import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryContentStore } from '../memory';
import { QuestionBankRepository } from '../questionBankRepository';
import { getCheckSessionItem, releaseObjective } from '../reviewRelease';
import { decideItemReview, submitItemForReview } from '../reviewSignoff';
import { admin, fixedOptions, reviewer, seedBankItem, updateBankStem } from './reviewReleaseFixtures';

async function approveAndRelease(store: MemoryContentStore, itemId: string, objectiveId: string) {
  await submitItemForReview(store, itemId, reviewer, fixedOptions('check-submit'));
  const approval = await decideItemReview(
    store,
    itemId,
    'approve',
    'Synthetic approval.',
    reviewer,
    fixedOptions('check-approve'),
  );
  assert.equal(approval.ok, true);
  const release = await releaseObjective(store, objectiveId, admin, fixedOptions('check-release'));
  assert.equal(release.ok, true);
}

test('check session refuses a draft bank item', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'serve-draft');
  const result = await getCheckSessionItem(store, 'serve-draft');
  assert.equal(result.ok, false);
  assert.equal(result.status, 409);
});

test('check session refuses a retired bank item', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'serve-retired', 'serve-objective', 'retired');
  const result = await getCheckSessionItem(store, 'serve-retired');
  assert.equal(result.ok, false);
  assert.equal(result.status, 409);
});

test('check session refuses an approved but unreleased item', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'serve-approved', 'serve-objective');
  await submitItemForReview(store, 'serve-approved', reviewer, fixedOptions('serve-approve-submit'));
  await decideItemReview(
    store,
    'serve-approved',
    'approve',
    'Synthetic approval.',
    reviewer,
    fixedOptions('serve-approve-decision'),
  );
  const result = await getCheckSessionItem(store, 'serve-approved');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Only released bank items can be served in check sessions.');
});

test('check session refuses generated items even if their status is released', async () => {
  const store = new MemoryContentStore();
  await store.putItem({
    id: 'serve-generated',
    objectiveId: 'serve-objective',
    source: 'generated',
    difficulty: 3,
    stem: 'Synthetic generated item.',
    format: 'numeric',
    status: 'released',
    version: 1,
  });
  const result = await getCheckSessionItem(store, 'serve-generated');
  assert.equal(result.ok, false);
  assert.equal(result.status, 409);
});

test('check session serves a released, approved, published and non-quarantined bank item', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'serve-live', 'serve-live-objective');
  await approveAndRelease(store, 'serve-live', 'serve-live-objective');
  const result = await getCheckSessionItem(store, 'serve-live');
  assert.equal(result.ok, true);
  assert.equal(result.item?.id, 'serve-live');
  assert.equal(result.publicRecord?.questionId, 'serve-live');
  assert.equal(result.publicRecord?.publicationStatus, 'published');
  assert.equal(result.publicRecord?.quarantineStatus, 'none');
});

test('check session refuses a released item after its reviewed content changes', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'serve-changed', 'serve-changed-objective');
  await approveAndRelease(store, 'serve-changed', 'serve-changed-objective');
  assert.equal((await getCheckSessionItem(store, 'serve-changed')).ok, true);
  await updateBankStem(store, 'serve-changed', 'Edited synthetic content after release.');
  const result = await getCheckSessionItem(store, 'serve-changed');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'The item has no current approval.');
});

test('check session refuses a released item when the public record is inactive or quarantined', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'serve-policy', 'serve-policy-objective');
  await approveAndRelease(store, 'serve-policy', 'serve-policy-objective');
  const publicRecord = await store.getPublicById('serve-policy', true);
  const confidential = await store.getConfidentialById('serve-policy');
  const validation = await store.getValidationById('serve-policy');
  const versions = await store.listVersionsByQuestionId('serve-policy');
  assert.ok(publicRecord && confidential && validation && versions.length);
  const blockedPublic = {
    ...publicRecord,
    isActive: false,
    quarantineStatus: 'quarantined_hint_leak' as const,
  };
  await store.upsertBundlesIdempotent({
    bundles: [{
      publicRecord: blockedPublic,
      confidentialRecord: confidential,
      validationRecord: validation,
      versionRecord: {
        ...versions[0],
        versionDocId: 'version-serve-policy-blocked',
        publicSnapshot: blockedPublic,
        confidentialSnapshot: confidential,
      },
    }],
    workedExamples: [],
    report: (await store.listLatestMigrationReports(1))[0],
  });
  const result = await getCheckSessionItem(store, 'serve-policy');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'The public bank record is not eligible for student delivery.');
});

test('check session refuses an item with a missing or stale release record', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'serve-no-release', 'serve-no-release-objective');
  await submitItemForReview(store, 'serve-no-release', reviewer, fixedOptions('no-release-submit'));
  await decideItemReview(
    store,
    'serve-no-release',
    'approve',
    'Synthetic approval.',
    reviewer,
    fixedOptions('no-release-approve'),
  );
  await store.putItem({ ...(await store.getItem('serve-no-release'))!, status: 'released' });
  const result = await getCheckSessionItem(store, 'serve-no-release');
  assert.equal(result.ok, false);
  assert.ok(result.error?.includes('matching active objective release'));
});

test('withdrawal makes a previously released item unavailable to check sessions', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'serve-withdrawn', 'serve-withdrawn-objective');
  await approveAndRelease(store, 'serve-withdrawn', 'serve-withdrawn-objective');
  assert.equal((await getCheckSessionItem(store, 'serve-withdrawn')).ok, true);
  const { withdrawObjective } = await import('../reviewRelease');
  const result = await withdrawObjective(
    store,
    'serve-withdrawn-objective',
    admin,
    'Synthetic withdrawal.',
    fixedOptions('serve-withdraw'),
  );
  assert.equal(result.ok, true);
  assert.equal((await getCheckSessionItem(store, 'serve-withdrawn')).ok, false);
});

test('question-bank repository exposes the released-only check-session lookup', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'serve-repository', 'serve-repository-objective');
  const repository = new QuestionBankRepository({ store });
  assert.equal(await repository.getReleasedCheckSessionQuestion('serve-repository'), null);
  await approveAndRelease(store, 'serve-repository', 'serve-repository-objective');
  const delivered = await repository.getReleasedCheckSessionQuestion('serve-repository');
  assert.equal(delivered?.questionId, 'serve-repository');
});
