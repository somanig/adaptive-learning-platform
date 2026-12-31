import assert from 'node:assert/strict';
import test from 'node:test';
import { prepareQuestionBankMigrationData } from '../lib/questionBankMigrationPrepare';
import { MemoryContentStore } from '../memory';
import { QuestionBankRepository } from '../questionBankRepository';
import { getServerStaticFallbackCorpus } from '../staticFallback';
import { isQuestionEligibleForStudentDelivery } from '../lib/questionBankPolicy';
import type { PublicQuestionRecord } from '../types/questionBank';

const target = {
  targetFirebaseProjectId: 'test-project',
  targetFirestoreDatabaseId: 'test-database',
};

test('repository excludes unapproved P6 technical-preview questions from delivery', async () => {
  const generatedObjectives = getServerStaticFallbackCorpus().publicRecords.filter((record) =>
    record.objectiveId.startsWith('p6s_bank_'),
  );
  assert.equal(generatedObjectives.length, 0);

  const repository = new QuestionBankRepository();
  const delivered = await repository.queryPublicQuestions({
    objectiveId: 'p6s_bank_p6_algebra_simplify',
    cohort: 'P6_Standard',
    purpose: 'guided_practice',
    limit: 5,
  });
  assert.equal(delivered.items.length, 0);
});

test('repository evaluation returns only opaque matching misconception recheck indexes', async () => {
  const { bundles, workedExamples, report } = prepareQuestionBankMigrationData({
    ...target,
    timestampIso: '2026-06-01T00:00:00.000Z',
    runId: 'repository_misconception_test',
  });
  const store = new MemoryContentStore();
  await store.upsertBundlesIdempotent({ bundles, workedExamples, report });

  const independent = bundles.find(
    (bundle) =>
      bundle.publicRecord.purpose === 'independent_check' &&
      isQuestionEligibleForStudentDelivery(bundle.publicRecord) &&
      bundle.confidentialRecord.misconceptionIds.length > 0,
  );
  assert.ok(independent, 'Expected a synthetic independent-check task with a misconception mapping');
  const confidential = independent.confidentialRecord;
  const mappedCode = confidential.misconceptionIds[0];
  const unrelatedCode = 'synthetic_unrelated_hypothesis';

  const repository = new QuestionBankRepository({ store });
  const matched = await repository.evaluateQuestionSubmission({
    questionId: independent.publicRecord.questionId,
    rawInput: confidential.evaluator.canonicalAnswer,
    isSkipped: false,
    misconceptionCodesToRecheck: [mappedCode, unrelatedCode],
  });
  assert.ok(matched);
  assert.equal(matched.outcome, 'correct');
  assert.equal(matched.source, 'injected_store');
  assert.deepEqual(matched.resolvedMisconceptionIndexes, [0]);
  assert.equal(Object.hasOwn(matched, 'resolvedMisconceptionCodes'), false);

  const incorrect = await repository.evaluateQuestionSubmission({
    questionId: independent.publicRecord.questionId,
    rawInput: '__deliberately_incorrect_synthetic_response__',
    isSkipped: false,
    misconceptionCodesToRecheck: [mappedCode],
  });
  assert.ok(incorrect);
  assert.notEqual(incorrect.outcome, 'correct');
  assert.deepEqual(incorrect.resolvedMisconceptionIndexes, []);

  const guided = bundles.find(
    (bundle) =>
      bundle.publicRecord.purpose === 'guided_practice' &&
      isQuestionEligibleForStudentDelivery(bundle.publicRecord) &&
      bundle.confidentialRecord.misconceptionIds.length > 0,
  );
  assert.ok(guided, 'Expected a synthetic guided-practice task with a misconception mapping');
  const guidedResult = await repository.evaluateQuestionSubmission({
    questionId: guided.publicRecord.questionId,
    rawInput: guided.confidentialRecord.evaluator.canonicalAnswer,
    isSkipped: false,
    misconceptionCodesToRecheck: guided.confidentialRecord.misconceptionIds,
  });
  assert.ok(guidedResult);
  assert.equal(guidedResult.outcome, 'correct');
  assert.deepEqual(guidedResult.resolvedMisconceptionIndexes, []);

  const fallbackRepository = new QuestionBankRepository();
  const staticResult = await fallbackRepository.evaluateQuestionSubmission({
    questionId: 'p1_nb_i1',
    rawInput: '2',
    isSkipped: false,
  });
  assert.ok(staticResult);
  assert.equal(staticResult.source, 'static_fallback');
  assert.deepEqual(staticResult.resolvedMisconceptionIndexes, []);
});

test('repository serves stored bundles through ContentStore and isolates student fields', async () => {
  const { bundles, workedExamples, report } = prepareQuestionBankMigrationData({
    ...target,
    timestampIso: '2026-06-01T00:00:00.000Z',
    runId: 'repository_store_test',
  });
  const store = new MemoryContentStore();
  await store.upsertBundlesIdempotent({ bundles, workedExamples, report });
  const repository = new QuestionBankRepository({ store });

  const page = await repository.queryPublicQuestions(
    { cohort: 'P5_Foundation', includeUnpublished: true, limit: 25 },
    true,
  );
  assert.equal(page.source, 'injected_store');
  assert.equal(page.totalMatched, 82);
  assert.ok(page.nextCursor);
  assert.ok(page.hasMore);

  const detail = await repository.getConfidentialQuestionDetail('p1_nb_i1');
  assert.equal(detail.source, 'injected_store');
  assert.ok(detail.publicRecord);
  assert.ok(detail.confidentialRecord);
  assert.ok(detail.validationRecord);
  assert.equal(detail.versions.length, 1);

  const validationPage = await repository.queryValidationRecords({ onlyWarnings: true, limit: 50 });
  assert.ok(validationPage);
  assert.ok(validationPage.items.every((item) => item.hasWarnings));

  const workedPage = await repository.queryWorkedExamples({ limit: 5 });
  assert.equal(workedPage.source, 'injected_store');
  assert.equal(workedPage.items.length, 5);

  const latest = await repository.listLatestMigrationReports(10);
  assert.ok(latest);
  assert.equal(latest.length, 1);
  assert.equal(latest[0].runId, 'repository_store_test');

  const evaluated = await repository.evaluateQuestionSubmission({
    questionId: 'p1_nb_i1',
    rawInput: '2',
    isSkipped: false,
  });
  assert.ok(evaluated);
  assert.equal(evaluated.outcome, 'correct');
  assert.equal(evaluated.source, 'injected_store');
});

test('repository enforces published, active and non-quarantined records across memory and static paths', async () => {
  const { bundles, workedExamples, report } = prepareQuestionBankMigrationData({
    ...target,
    timestampIso: '2026-06-01T00:00:00.000Z',
    runId: 'repository_safety_test',
  });
  const memStore = new MemoryContentStore();
  await memStore.upsertBundlesIdempotent({ bundles, workedExamples, report });

  const rawMap = (
    memStore as unknown as { publicMap: Map<string, PublicQuestionRecord> }
  ).publicMap;
  for (const tamperedId of ['p4_ang_g1', 'p5s_rat_g1', 'p3_rf_i1']) {
    const orig = rawMap.get(tamperedId);
    assert.ok(orig);
    rawMap.set(tamperedId, {
      ...orig,
      publicationStatus: 'published',
      isActive: true,
      quarantineStatus: tamperedId === 'p4_ang_g1' ? 'none' : orig.quarantineStatus,
    });
  }

  const serverRepoMem = new QuestionBankRepository({ store: memStore });
  const serverRepoStatic = new QuestionBankRepository();

  for (const [label, sRepo] of [
    ['in_memory', serverRepoMem],
    ['static_fallback', serverRepoStatic],
  ] as const) {
    const allPublished: PublicQuestionRecord[] = [];
    let cursor: string | null = null;
    const expectedTotal =
      label === 'static_fallback'
        ? getServerStaticFallbackCorpus().publicRecords.filter((question) =>
            isQuestionEligibleForStudentDelivery(question),
          ).length
        : 43;
    let pageCount = 0;
    while (true) {
      const page = await sRepo.queryPublicQuestions({ limit: 50, cursor }, false);
      allPublished.push(...page.items);
      pageCount += 1;
      if (!page.hasMore) break;
      assert.ok(page.nextCursor, `${label} must provide a cursor while more results exist`);
      assert.notEqual(page.nextCursor, cursor, `${label} cursor must advance`);
      cursor = page.nextCursor;
      assert.ok(pageCount <= 1000, `${label} pagination exceeded the safety bound`);
    }

    assert.equal(
      allPublished.length,
      expectedTotal,
      `${label} must return the complete published result set across all pages`,
    );
    for (const q of allPublished) {
      assert.equal(q.publicationStatus, 'published', `${label}:${q.questionId}`);
      assert.equal(q.isActive, true, `${label}:${q.questionId}`);
      assert.equal(q.quarantineStatus, 'none', `${label}:${q.questionId}`);
    }

    for (const qId of ['p4_ang_g1', 'p5s_rat_g1', 'p3_rf_i1']) {
      const lookup = await sRepo.getPublicQuestionById(qId, false);
      assert.equal(lookup.item, null, `${label} must block direct lookup for quarantined ${qId}`);
    }
  }
});

test('static fallback query and worked-example listing work when no store is configured', async () => {
  const repository = new QuestionBankRepository();
  const page = await repository.queryPublicQuestions({ cohort: 'P4', limit: 50 }, false);
  assert.equal(page.source, 'static_fallback');
  assert.equal(page.items.length, 7);
  assert.ok(!page.items.some((q) => q.questionId === 'p4_ang_g1'));
  assert.ok(page.items.every((q) => q.level === 'P4'));

  const worked = await repository.queryWorkedExamples({ limit: 2 }, false);
  assert.equal(worked.source, 'static_fallback');
  assert.equal(worked.items.length, 2);
  assert.equal(worked.hasMore, true);
});
