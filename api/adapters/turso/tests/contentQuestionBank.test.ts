import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import type { QuestionBankMigrationReport } from '../../../content/types/questionBank';
import { normalizeQuestionBankQuery } from '../../../content/lib/repositoryQuery';
import { cloneBundle } from '../../../content/tests/reviewReleaseFixtures';
import { TursoContentStore } from '../content';
import { openTestDatabase, type TestDatabase } from './tursoTestDb';

let db: TestDatabase;
let store: TursoContentStore;

before(async () => {
  db = await openTestDatabase();
  store = new TursoContentStore(db.sql);
});

after(() => db.close());

function makeReport(runId: string): QuestionBankMigrationReport {
  return {
    runId,
    dryRun: false,
    executedAt: '2026-12-31T09:00:00.000Z',
    schemaVersion: '1.0.0',
    targetFirebaseProjectId: null,
    targetFirestoreDatabaseId: null,
    storageTarget: 'injected_store',
    counts: {
      totalObjectivesScanned: 1, totalOfficialTopicsCovered: 1, totalQuestionsExtracted: 0,
      totalGuidedQuestions: 0, totalIndependentQuestions: 0, totalTransferQuestions: 0,
      totalRetentionQuestions: 0, workedExamplesCountSeparate: 0, validQuestionsCount: 0,
      invalidQuestionsCount: 0, questionsWithWarningsCount: 0, quarantinedQuestionsCount: 0,
      publishedStudentSafeCount: 0, duplicateSourceItemIdGroupsCount: 0, exactContentDuplicatesCount: 0,
      nearDuplicatePromptsCount: 0, legacyFlaggedObjectivesCount: 0, createdCount: 0,
      updatedCount: 0, unchangedSkippedCount: 0,
    },
    byCohort: {}, byPurpose: {}, byFormat: {}, byApprovalStatus: {}, byPublicationStatus: {},
    byQuarantineStatus: {},
    hintAuditSummary: {
      totalHintLeakWarnings: 0, genuineLeakCount: 0, falsePositiveCount: 0,
      ambiguousHumanReviewCount: 0, quarantinedQuestionIds: [], humanReviewRequiredQuestionIds: [],
    },
    duplicateSourceItemIds: [], exactContentDuplicates: [], nearDuplicatePrompts: [],
    flaggedLegacyRecords: [], invalidRecords: [], warningRecordsSummary: [],
    reconciliation: {
      sourceCountMatchesMigratedCount: true, allSourceObjectivesAccountedFor: true,
      allContentHashesVerified: true, mismatches: [],
    },
  };
}

test('question bank bundles are created once, skipped when unchanged and versioned on change', async () => {
  const bundleA = cloneBundle('qb-synthetic-1', 'objective-synthetic-1');
  const bundleB = cloneBundle('qb-synthetic-2', 'objective-synthetic-1');
  bundleB.publicRecord.objectiveId = 'objective-synthetic-2';
  const report = makeReport('run-synthetic-1');

  const first = await store.upsertBundlesIdempotent({ bundles: [bundleA, bundleB], workedExamples: [], report });
  assert.deepEqual(first, { createdCount: 2, updatedCount: 0, unchangedSkippedCount: 0, workedExamplesWrittenCount: 0 });

  const second = await store.upsertBundlesIdempotent({ bundles: [bundleA, bundleB], workedExamples: [], report });
  assert.deepEqual(second, { createdCount: 0, updatedCount: 0, unchangedSkippedCount: 2, workedExamplesWrittenCount: 0 });

  const changed = cloneBundle('qb-synthetic-1', 'objective-synthetic-1');
  changed.publicRecord.stem = 'A changed synthetic stem.';
  changed.publicRecord.updatedAt = '2026-12-31T10:00:00.000Z';
  const third = await store.upsertBundlesIdempotent({ bundles: [changed], workedExamples: [], report });
  assert.deepEqual(third, { createdCount: 0, updatedCount: 1, unchangedSkippedCount: 0, workedExamplesWrittenCount: 0 });

  const stored = await store.getPublicById('qb-synthetic-1', true);
  assert.equal(stored?.stem, 'A changed synthetic stem.');
  const versions = await store.listVersionsByQuestionId('qb-synthetic-1');
  assert.equal(versions.length, 2);
  assert.equal((await store.getConfidentialById('qb-synthetic-1'))?.questionId, 'qb-synthetic-1');
  assert.equal((await store.getValidationById('qb-synthetic-1'))?.questionId, 'qb-synthetic-1');

  const savedReport = await store.getMigrationReportById('run-synthetic-1');
  assert.equal(savedReport?.counts.updatedCount, 1);
  assert.equal((await store.listLatestMigrationReports(5)).length, 1);
});

test('public question query filters and paginates with a stable cursor', async () => {
  const filter = normalizeQuestionBankQuery({ limit: 1, objectiveId: 'objective-synthetic-1' }, false);
  const firstPage = await store.queryPublic(filter, false);
  assert.equal(firstPage.items.length, 1);
  assert.equal(firstPage.totalMatched, 1);
  assert.equal(firstPage.hasMore, false);
  assert.equal(firstPage.nextCursor, null);

  const all = normalizeQuestionBankQuery({ limit: 1 }, false);
  const pageOne = await store.queryPublic(all, false);
  assert.equal(pageOne.items.length, 1);
  assert.equal(pageOne.hasMore, true);
  assert.ok(pageOne.nextCursor);
  const pageTwo = await store.queryPublic({ ...all, cursor: pageOne.nextCursor }, false);
  assert.equal(pageTwo.items.length, 1);
  assert.notEqual(pageTwo.items[0]?.questionId, pageOne.items[0]?.questionId);
  assert.equal(pageTwo.hasMore, false);
  assert.equal(pageOne.totalMatched, 2);

  const unpublishedOnly = normalizeQuestionBankQuery({ includeUnpublished: true }, true);
  const withUnpublished = await store.queryPublic(unpublishedOnly, true);
  assert.equal(withUnpublished.items.length, 2);
});
