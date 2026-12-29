import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isValidPurposeDistribution, P6_QUESTION_PURPOSES } from '../src/lib/questionBankVolumePolicy';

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
