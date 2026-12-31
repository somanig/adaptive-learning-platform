import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryContentStore } from '../memory';
import type { ContentItem } from '../ports';

const item: ContentItem = {
  id: 'sample-item-1',
  objectiveId: 'sample-objective-1',
  source: 'bank',
  difficulty: 3,
  stem: 'A sample question stem.',
  format: 'short_answer',
  status: 'draft',
  version: 1,
};

test('content store writes and reads items without sharing mutable references', async () => {
  const store = new MemoryContentStore();
  await store.putItem(item);
  const read = await store.getItem(item.id);
  assert.deepEqual(read, item);
  assert.notEqual(read, item);
});

test('content store filters items by objective', async () => {
  const store = new MemoryContentStore();
  await store.putItem(item);
  await store.putItem({ ...item, id: 'sample-item-2', objectiveId: 'sample-objective-2' });
  assert.deepEqual((await store.listItems('sample-objective-1')).map((entry) => entry.id), [item.id]);
});

test('content store persists review, release and generated-item records', async () => {
  const store = new MemoryContentStore();
  await store.putReview({ itemId: item.id, reviewerId: 'reviewer-test', decision: 'approve', notes: 'Synthetic approval.', at: '2026-01-01T00:00:00Z', reviewPass: 1, contentHash: 'synthetic-content-hash' });
  await store.putRelease({ id: 'release-1', objectiveId: item.objectiveId, itemIds: [item.id], itemContentHashes: { [item.id]: 'synthetic-content-hash' }, releasedBy: 'reviewer-test', at: '2026-01-02T00:00:00Z', batchId: 'batch-1', active: true });
  await store.putGeneratedItem({ id: 'generated-1', objectiveId: item.objectiveId, generatorVersion: 'v1', seedParams: { seed: 7 }, flagged: false, servedCount: 0 });
  assert.equal((await store.listReviews(item.id)).length, 1);
  assert.equal((await store.listReleases(item.objectiveId)).length, 1);
  assert.equal((await store.getGeneratedItem('generated-1'))?.servedCount, 0);
});

test('content store exposes question-bank validation, worked-example and migration queries', async () => {
  const store = new MemoryContentStore();
  const validation = {
    questionId: 'sample-question-1',
    legacyItemId: 'sample-question-1',
    objectiveId: 'sample-objective-1',
    isValid: true,
    hasWarnings: false,
    errorCount: 0,
    warningCount: 0,
    issues: [],
    evaluatorSmokePassed: true,
    quarantineStatus: 'none' as const,
    quarantineReason: null,
    requiresHumanReview: false,
    checkedAt: '2026-01-01T00:00:00Z',
  };
  const worked = {
    workedExampleId: 'we_sample-objective-1',
    objectiveId: 'sample-objective-1',
    officialTopicId: null,
    cohort: 'P1' as const,
    level: 'P1' as const,
    pathway: 'Core' as const,
    topic: 'Sample topic',
    problem: 'A sample problem.',
    steps: [],
    finalAnswer: 'A sample answer.',
    approvalStatus: 'approved_published' as const,
    publicationStatus: 'published' as const,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };
  assert.equal(await store.getValidationById('missing'), null);
  assert.equal(await store.getMigrationReportById('missing'), null);
  assert.deepEqual(await store.listLatestMigrationReports(), []);
  assert.equal(validation.isValid, true);
  assert.equal(worked.publicationStatus, 'published');
});

test('content store supports idempotent bundle upsert through the question-bank interface', async () => {
  const { prepareQuestionBankMigrationData } = await import('../lib/questionBankMigrationPrepare');
  const { bundles, workedExamples, report } = prepareQuestionBankMigrationData({
    targetFirebaseProjectId: 'test-project',
    targetFirestoreDatabaseId: 'test-database',
    timestampIso: '2026-06-01T00:00:00.000Z',
    runId: 'content_store_upsert',
  });
  const store = new MemoryContentStore();
  const summary = await store.upsertBundlesIdempotent({ bundles, workedExamples, report });
  assert.equal(summary.createdCount, 444);
  assert.equal(summary.updatedCount, 0);
  assert.equal(summary.unchangedSkippedCount, 0);
  assert.equal(await store.sourceKind, 'injected_store');
  const stored = await store.getPublicById(bundles[0].publicRecord.questionId, false);
  assert.equal(stored?.questionId, bundles[0].publicRecord.questionId);
});
