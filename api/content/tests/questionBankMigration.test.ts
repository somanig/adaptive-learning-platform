import assert from 'node:assert/strict';
import test from 'node:test';
import { CURRICULUM_OBJECTIVES } from '../data/fullCurriculum';
import {
  prepareQuestionBankMigrationData,
  runQuestionBankMigration,
} from '../lib/questionBankMigration';
import { ContentStoreNotConfiguredError } from '../lib/questionBankMigration';
import { MemoryContentStore } from '../memory';
import {
  QuestionBankRepository,
} from '../questionBankRepository';

const target = {
  targetFirebaseProjectId: 'test-project',
  targetFirestoreDatabaseId: 'test-database',
};

test('dry-run migration reconciles objectives, 92 official topics, 444 questions and worked examples', () => {
  const { report, bundles, workedExamples } = prepareQuestionBankMigrationData({
    ...target,
    timestampIso: '2026-06-01T00:00:00.000Z',
    runId: 'test_dry_run_1',
  });

  assert.equal(report.dryRun, true);
  assert.equal(report.storageTarget, 'dry_run_only');
  assert.equal(report.targetFirebaseProjectId, 'test-project');
  assert.equal(report.targetFirestoreDatabaseId, 'test-database');

  assert.equal(report.counts.totalObjectivesScanned, CURRICULUM_OBJECTIVES.length);
  assert.equal(report.counts.totalOfficialTopicsCovered, 92);
  assert.equal(report.counts.totalQuestionsExtracted, 444);
  assert.equal(report.counts.totalGuidedQuestions, 162);
  assert.equal(report.counts.totalIndependentQuestions, 94);
  assert.equal(report.counts.totalTransferQuestions, 94);
  assert.equal(report.counts.totalRetentionQuestions, 94);
  assert.equal(report.counts.workedExamplesCountSeparate, CURRICULUM_OBJECTIVES.length);
  assert.equal(bundles.length, 444);
  assert.equal(workedExamples.length, CURRICULUM_OBJECTIVES.length);

  assert.equal(report.counts.invalidQuestionsCount, 0);
  assert.equal(report.counts.validQuestionsCount, 444);
  assert.equal(report.reconciliation.sourceCountMatchesMigratedCount, true);
  assert.equal(report.reconciliation.allSourceObjectivesAccountedFor, true);
  assert.equal(report.reconciliation.allContentHashesVerified, true);
  assert.equal(report.reconciliation.mismatches.length, 0);

  for (const bundle of bundles) {
    const d = bundle.publicRecord.difficulty;
    const axes = [
      d.numberComplexity,
      d.steps,
      d.abstraction,
      d.representation,
      d.contextFamiliarity,
      d.reasoningDemand,
      d.languageLoad,
      d.scaffolding,
      d.transferDemand,
    ];
    assert.ok(axes.every((v) => v >= 1 && v <= 4));
    assert.equal(bundle.publicRecord.difficultyVersion, 'ws02-9axis-v1');
    assert.ok(Number.isInteger(bundle.publicRecord.difficultyLevel));
    assert.ok((bundle.publicRecord.difficultyLevel ?? 0) >= 1);
    assert.ok((bundle.publicRecord.difficultyLevel ?? 0) <= 10);
  }
});

test('duplicate source IDs are disambiguated and legacy ratio objective is flagged', () => {
  const { report, bundles } = prepareQuestionBankMigrationData({
    ...target,
    timestampIso: '2026-06-01T00:00:00.000Z',
  });

  assert.equal(report.counts.duplicateSourceItemIdGroupsCount, 6);
  assert.deepEqual(
    report.duplicateSourceItemIds.map((g) => g.legacyItemId).sort(),
    ['p5f_ef_g1', 'p5f_ef_i1', 'p5s_tri_g1', 'p5s_tri_i1', 'p5s_tri_r1', 'p5s_tri_t1'],
  );

  const uniqueIds = new Set(bundles.map((b) => b.publicRecord.questionId));
  assert.equal(uniqueIds.size, 444);
  assert.ok(uniqueIds.has('p5f_equiv_frac__p5f_ef_g1'));
  assert.ok(uniqueIds.has('p5f_equiv_frac_ops__p5f_ef_g1'));
  assert.ok(uniqueIds.has('p5s_area_triangle__p5s_tri_g1'));
  assert.ok(uniqueIds.has('p5s_triangle_angles__p5s_tri_g1'));

  assert.equal(report.counts.legacyFlaggedObjectivesCount, 1);
  const ratioFlag = report.flaggedLegacyRecords.find(
    (f) => f.objectiveId === 'p5s_ratio_basics',
  );
  assert.ok(ratioFlag);
  assert.equal(ratioFlag.contentOrigin, 'legacy_demo_needs_remapping');
  assert.equal(ratioFlag.recommendedTargetCohort, 'P6_Standard');
  assert.equal(ratioFlag.recommendedTargetTopicId, 'moe25_p6s_ratio_1');
  assert.equal(ratioFlag.affectedQuestionIds.length, 4);
});

test('public question records strip answers, correctness flags, evaluator specs, L4 and reviewer notes', () => {
  const { bundles } = prepareQuestionBankMigrationData({
    ...target,
    timestampIso: '2026-06-01T00:00:00.000Z',
  });

  const forbiddenKeys = [
    'canonicalAnswer',
    'acceptedEquivalents',
    'isCorrect',
    'evaluator',
    'workedSolution',
    'reviewerNotes',
    'misconceptionHintsByCode',
    'duplicateMetadata',
    'L4',
  ];

  for (const bundle of bundles) {
    const pubJson = JSON.stringify(bundle.publicRecord);
    for (const key of forbiddenKeys) {
      assert.ok(!pubJson.includes(`"${key}"`), `Public record unexpectedly contains "${key}"`);
    }
    assert.ok(bundle.confidentialRecord.canonicalAnswer.length > 0);
    assert.ok(bundle.confidentialRecord.hintLadder.L4.length > 0);
    assert.ok(bundle.confidentialRecord.workedSolution.length > 0);
  }
});

test('idempotent migration creates 444 records and skips unchanged records on the second run', async () => {
  const store = new MemoryContentStore();

  const run1 = await runQuestionBankMigration({
    dryRun: false,
    store,
    ...target,
    timestampIso: '2026-06-01T10:00:00.000Z',
    runId: 'mig_run_1',
  });
  assert.equal(run1.report.dryRun, false);
  assert.equal(run1.report.storageTarget, 'injected_store');
  assert.equal(run1.report.counts.createdCount, 444);
  assert.equal(run1.report.counts.updatedCount, 0);
  assert.equal(run1.report.counts.unchangedSkippedCount, 0);
  assert.deepEqual(store.snapshotCounts(), {
    publicCount: 444,
    confidentialCount: 444,
    versionCount: 444,
    validationCount: 444,
    workedExamplesCount: CURRICULUM_OBJECTIVES.length,
    migrationsCount: 1,
  });

  const run2 = await runQuestionBankMigration({
    dryRun: false,
    store,
    ...target,
    timestampIso: '2026-06-01T10:05:00.000Z',
    runId: 'mig_run_2',
  });
  assert.equal(run2.report.counts.createdCount, 0);
  assert.equal(run2.report.counts.updatedCount, 0);
  assert.equal(run2.report.counts.unchangedSkippedCount, 444);
  assert.deepEqual(store.snapshotCounts(), {
    publicCount: 444,
    confidentialCount: 444,
    versionCount: 444,
    validationCount: 444,
    workedExamplesCount: CURRICULUM_OBJECTIVES.length,
    migrationsCount: 2,
  });
});

test('repository supports paginated cursor queries, published-only enforcement and static fallback', async () => {
  const store = new MemoryContentStore();
  await runQuestionBankMigration({
    dryRun: false,
    store,
    ...target,
    timestampIso: '2026-06-01T10:00:00.000Z',
    runId: 'mig_pagination',
  });

  const repo = new QuestionBankRepository({ store });

  const collectedIds: string[] = [];
  let cursor: string | null = null;
  for (let guard = 0; guard < 10; guard += 1) {
    const page = await repo.queryPublicQuestions(
      { cohort: 'P5_Foundation', includeUnpublished: true, limit: 25, cursor },
      true,
    );
    collectedIds.push(...page.items.map((q) => q.questionId));
    if (!page.hasMore) break;
    cursor = page.nextCursor;
  }
  assert.equal(collectedIds.length, 82);
  assert.equal(new Set(collectedIds).size, 82);

  const expectedRawApprovedCount = CURRICULUM_OBJECTIVES.filter(
    (o) => o.initialReviewStatus === 'approved_published',
  ).reduce(
    (acc, o) =>
      acc +
      o.guidedItems.length +
      o.independentItems.length +
      (o.transferItem ? 1 : 0) +
      (o.retentionItem ? 1 : 0),
    0,
  );
  const expectedSafePublishedCount = expectedRawApprovedCount - 1;
  const studentPage = await repo.queryPublicQuestions({ includeUnpublished: true, limit: 50 }, false);
  assert.equal(studentPage.totalMatched, expectedSafePublishedCount);
  assert.ok(
    studentPage.items.every(
      (q) =>
        q.publicationStatus === 'published' &&
        q.isActive &&
        q.quarantineStatus === 'none',
    ),
  );
  assert.equal(await repo.getPublicQuestionById('p4_ang_g1', false).then((r) => r.item), null);

  const fallbackRepo = new QuestionBankRepository();
  const fallbackRes = await fallbackRepo.queryPublicQuestions({ limit: 10 }, false);
  assert.equal(fallbackRes.source, 'static_fallback');
  assert.equal(fallbackRes.fallbackReason, 'firebase_admin_not_configured');
  assert.equal(fallbackRes.items.length, 10);
  assert.ok(fallbackRes.items.every((q) => q.publicationStatus === 'published'));

  await assert.rejects(
    () => runQuestionBankMigration({ dryRun: false, ...target }),
    ContentStoreNotConfiguredError,
  );
});
