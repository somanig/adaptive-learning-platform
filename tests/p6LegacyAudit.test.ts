import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canonicalizeP6TopicId, isCanonicalSourceAlias } from '../scripts/p6LegacyAudit';

test('normalizes legacy P6 source folder IDs to canonical catalogue IDs', () => {
  assert.equal(canonicalizeP6TopicId('p6-algebra-simplify'), 'sg-math-p6-algebra-simplify');
  assert.equal(canonicalizeP6TopicId('sg-math-p6-algebra-simplify'), 'sg-math-p6-algebra-simplify');
});

test('recognizes a complete ten-level legacy-named folder as the current canonical source alias', () => {
  const batches = Array.from({ length: 10 }, (_, index) => ({
    microTopicId: 'p6-algebra-simplify',
    internalDifficultyLevel: index + 1,
  }));
  assert.equal(isCanonicalSourceAlias('p6-algebra-simplify', 'sg-math-p6-algebra-simplify', batches), true);
  const fractionAlias = batches.map((batch) => ({ ...batch, microTopicId: 'sg-math-p6-fraction-divide' }));
  assert.equal(isCanonicalSourceAlias('p6s-fraction-division', 'sg-math-p6-fraction-divide', fractionAlias), true);
  assert.equal(isCanonicalSourceAlias('p6s-fraction-division', 'sg-math-p6-algebra-simplify', fractionAlias), false);
});

test('does not misclassify incomplete, mixed-topic or duplicate-level folders as canonical aliases', () => {
  const complete = Array.from({ length: 10 }, (_, index) => ({
    microTopicId: 'p6-algebra-simplify',
    internalDifficultyLevel: index + 1,
  }));
  assert.equal(isCanonicalSourceAlias('p6-algebra-simplify', 'sg-math-p6-algebra-simplify', complete.slice(0, 9)), false);
  assert.equal(isCanonicalSourceAlias('p6-algebra-simplify', 'sg-math-p6-algebra-simplify', complete.map((batch, index) => ({
    ...batch,
    internalDifficultyLevel: index === 9 ? 9 : batch.internalDifficultyLevel,
  }))), false);
  assert.equal(isCanonicalSourceAlias('p6-algebra-simplify', 'sg-math-p6-algebra-simplify', complete.map((batch, index) => ({
    ...batch,
    microTopicId: index === 9 ? 'p6-algebra-unknown' : batch.microTopicId,
  }))), false);
});
