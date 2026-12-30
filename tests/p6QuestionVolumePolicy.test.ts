import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isValidPurposeDistribution, P6_QUESTION_PURPOSES, selectP6RuntimeQuestions } from '../src/lib/questionBankVolumePolicy';

const distribution = (counts: number[]) => Object.fromEntries(P6_QUESTION_PURPOSES.map((purpose, index) => [purpose, counts[index]]));

test('P6 preserves legacy batches and permits balanced new batches within the volume target', () => {
  assert.equal(isValidPurposeDistribution(distribution([20, 20, 20, 20])), true);
  assert.equal(isValidPurposeDistribution(distribution([4, 4, 4, 4])), true);
  assert.equal(isValidPurposeDistribution(distribution([5, 5, 5, 5])), true);
  assert.equal(isValidPurposeDistribution(distribution([4, 5, 4, 5])), true);
});

test('P6 rejects missing purposes, unbalanced batches and invalid counts', () => {
  assert.equal(isValidPurposeDistribution(distribution([5, 5, 5, 0])), false);
  assert.equal(isValidPurposeDistribution(distribution([20, 4, 4, 4])), false);
  assert.equal(isValidPurposeDistribution(distribution([4, 4, 4, 4.5])), false);
  assert.equal(isValidPurposeDistribution({}), false);
});

test('legacy 80-candidate batches compile to 20 runtime questions per internal level', () => {
  const candidates = P6_QUESTION_PURPOSES.flatMap((purpose) =>
    Array.from({ length: 20 }, (_, index) => ({ purpose, index })),
  );
  const selected = selectP6RuntimeQuestions(candidates);
  assert.equal(selected.length, 20);
  for (const purpose of P6_QUESTION_PURPOSES) {
    const group = selected.filter((question) => question.purpose === purpose);
    assert.equal(group.length, 5);
    assert.deepEqual(group.map((question) => question.index), [0, 4, 8, 12, 16]);
  }
});

test('new 16–20 candidate batches retain their balanced 4–5-per-purpose content', () => {
  for (const counts of [[4, 4, 4, 4], [5, 5, 5, 5], [4, 5, 4, 5]]) {
    const candidates = P6_QUESTION_PURPOSES.flatMap((purpose, index) =>
      Array.from({ length: counts[index] }, (_, item) => ({ purpose, item })),
    );
    assert.equal(selectP6RuntimeQuestions(candidates).length, counts.reduce((a, b) => a + b, 0));
  }
});
