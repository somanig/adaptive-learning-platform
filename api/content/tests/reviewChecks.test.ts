import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryContentStore } from '../memory';
import {
  computeReviewContentHash,
  evaluateQuestionReviewChecks,
  evaluateQuestionReviewSource,
} from '../reviewChecks';
import type { ItemReview } from '../ports';
import { seedBankItem, updateBankStem } from './reviewReleaseFixtures';

async function sourceFor(store: MemoryContentStore, id: string) {
  const item = await store.getItem(id);
  const publicRecord = await store.getPublicById(id, true);
  const confidentialRecord = await store.getConfidentialById(id);
  const validationRecord = await store.getValidationById(id);
  const reviews = await store.listReviews(id);
  assert.ok(item);
  return { item, publicRecord, confidentialRecord, validationRecord, reviews };
}

test('all prototype question checks pass for a valid published synthetic bank item', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'check-valid');
  const source = await sourceFor(store, 'check-valid');
  const checks = evaluateQuestionReviewChecks(source);
  assert.equal(checks.length, 5);
  assert.ok(checks.every((entry) => entry.passed));
  assert.deepEqual(checks.map((entry) => entry.code), [
    'question_valid',
    'publication_status',
    'quarantine_clear',
    'human_review_clear',
    'valid_answer',
  ]);
});

test('missing public, confidential and validation records fail closed', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'check-missing');
  const item = await store.getItem('check-missing');
  assert.ok(item);
  const checks = evaluateQuestionReviewChecks({
    item,
    publicRecord: null,
    confidentialRecord: null,
    validationRecord: null,
  });
  assert.ok(checks.every((entry) => !entry.passed));
  assert.ok(checks.some((entry) => entry.code === 'publication_status'));
  assert.ok(checks.some((entry) => entry.code === 'valid_answer'));
});

test('invalid validation record blocks release checks', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'check-invalid');
  const source = await sourceFor(store, 'check-invalid');
  assert.ok(source.validationRecord);
  const checks = evaluateQuestionReviewChecks({
    ...source,
    validationRecord: { ...source.validationRecord, isValid: false },
  });
  assert.equal(checks.find((entry) => entry.code === 'question_valid')?.passed, false);
});

test('unpublished, quarantined and human-review flagged records fail their individual checks', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'check-policy');
  const source = await sourceFor(store, 'check-policy');
  assert.ok(source.publicRecord);

  const unpublished = evaluateQuestionReviewChecks({
    ...source,
    publicRecord: { ...source.publicRecord, publicationStatus: 'unpublished_draft' },
  });
  assert.equal(unpublished.find((entry) => entry.code === 'publication_status')?.passed, false);

  const quarantined = evaluateQuestionReviewChecks({
    ...source,
    publicRecord: { ...source.publicRecord, quarantineStatus: 'quarantined_hint_leak' },
  });
  assert.equal(quarantined.find((entry) => entry.code === 'quarantine_clear')?.passed, false);

  const flagged = evaluateQuestionReviewChecks({
    ...source,
    publicRecord: { ...source.publicRecord, requiresHumanReview: true },
  });
  assert.equal(flagged.find((entry) => entry.code === 'human_review_clear')?.passed, false);
});

test('answer self-check refuses a missing canonical answer and an invalid evaluator', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'check-answer');
  const source = await sourceFor(store, 'check-answer');
  assert.ok(source.confidentialRecord);

  const missingAnswer = evaluateQuestionReviewChecks({
    ...source,
    confidentialRecord: { ...source.confidentialRecord, canonicalAnswer: ' ' },
  });
  assert.equal(missingAnswer.find((entry) => entry.code === 'valid_answer')?.passed, false);

  const invalidEvaluator = evaluateQuestionReviewChecks({
    ...source,
    confidentialRecord: {
      ...source.confidentialRecord,
      evaluator: { ...source.confidentialRecord.evaluator, evaluatorType: 'not-a-real-evaluator' } as never,
    },
  });
  assert.equal(invalidEvaluator.find((entry) => entry.code === 'valid_answer')?.passed, false);
});

test('content hash is stable for the same snapshot and changes when reviewer-visible content changes', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'check-hash');
  const original = await sourceFor(store, 'check-hash');
  const first = await computeReviewContentHash(
    original.item,
    original.publicRecord,
    original.confidentialRecord,
    original.validationRecord,
  );
  const repeated = await computeReviewContentHash(
    original.item,
    original.publicRecord,
    original.confidentialRecord,
    original.validationRecord,
  );
  assert.equal(first, repeated);

  assert.ok(original.publicRecord);
  const changed = await computeReviewContentHash(
    original.item,
    { ...original.publicRecord, stem: original.publicRecord.stem + ' Edited.' },
    original.confidentialRecord,
    original.validationRecord,
  );
  assert.notEqual(changed, first);
});

test('a content edit starts a new review pass while preserving the previous decision', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'check-pass');
  const before = await sourceFor(store, 'check-pass');
  const first = await evaluateQuestionReviewSource(before);
  const historical: ItemReview = {
    itemId: 'check-pass',
    reviewerId: 'reviewer-synthetic-1',
    decision: 'approve',
    notes: 'Synthetic approval.',
    at: '2026-12-30T00:00:00.000Z',
    reviewPass: first.reviewPass,
    contentHash: first.contentHash,
  };
  await store.putReviewIfAbsent(historical);
  await updateBankStem(store, 'check-pass', 'Edited synthetic question stem.');
  const after = await sourceFor(store, 'check-pass');
  const next = await evaluateQuestionReviewSource(after);
  assert.equal(next.reviewPass, first.reviewPass + 1);
  assert.equal(next.signoff, null);
  assert.equal((await store.listReviews('check-pass')).length, 1);
});

test('review pass reuses the matching content hash even when older history exists', async () => {
  const store = new MemoryContentStore();
  await seedBankItem(store, 'check-pass-reuse');
  const source = await sourceFor(store, 'check-pass-reuse');
  const current = await evaluateQuestionReviewSource(source);
  const history: ItemReview = {
    itemId: 'check-pass-reuse',
    reviewerId: 'reviewer-synthetic-1',
    decision: 'reject',
    notes: 'Synthetic earlier rejection.',
    at: '2026-12-30T00:00:00.000Z',
    reviewPass: 1,
    contentHash: current.contentHash,
  };
  const later: ItemReview = {
    ...history,
    reviewPass: 2,
    contentHash: 'a'.repeat(64),
  };
  await store.putReviewIfAbsent(history);
  await store.putReviewIfAbsent(later);
  const refreshed = await evaluateQuestionReviewSource(await sourceFor(store, 'check-pass-reuse'));
  assert.equal(refreshed.reviewPass, 1);
  assert.equal(refreshed.signoff?.decision, 'reject');
});
