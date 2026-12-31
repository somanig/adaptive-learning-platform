import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateDeterministicAnswer, formatRational, gcd, normalizeRatioString,
  parseRational, rationalsEqual, simplifyRational,
} from '../mathEvaluator';
import type { EvaluatorSpec } from '../evaluatorTypes';

function spec(canonicalAnswer: string, overrides: Partial<EvaluatorSpec> = {}): EvaluatorSpec {
  return {
    evaluatorId: 'synthetic-evaluator', evaluatorVersion: '1',
    evaluatorType: 'deterministic_numeric', canonicalAnswer, ...overrides,
  };
}
test('reduces rational values and normalizes denominator signs', () => {
  assert.deepEqual(simplifyRational({ num: 6, den: -8 }), { num: -3, den: 4 });
  assert.deepEqual(simplifyRational({ num: 4, den: 0 }), { num: 0, den: 1 });
  assert.equal(gcd(18, 24), 6);
  assert.equal(formatRational({ num: 10, den: 5 }), '2');
  assert.equal(rationalsEqual({ num: 2, den: 4 }, { num: 1, den: 2 }), true);
});
test('parses integers, decimals, fractions, mixed numbers and percentages', () => {
  assert.deepEqual(parseRational('12'), { num: 12, den: 1 });
  assert.deepEqual(parseRational('0.25'), { num: 1, den: 4 });
  assert.deepEqual(parseRational('2/4'), { num: 1, den: 2 });
  assert.deepEqual(parseRational('1 1/2'), { num: 3, den: 2 });
  assert.deepEqual(parseRational('50%'), { num: 1, den: 2 });
  assert.deepEqual(parseRational('$1,200'), { num: 1200, den: 1 });
  assert.equal(parseRational('1/0'), null);
  assert.equal(parseRational('0.1234567'), null);
  assert.equal(parseRational(''), null);
});
test('parses a negative mixed number with the sign applied to the whole value', () => {
  assert.deepEqual(parseRational('-1 1/2'), { num: -3, den: 2 });
});
test('evaluates skipped and blank responses as distinct non-incorrect outcomes', () => {
  const evaluator = spec('5');
  assert.equal(evaluateDeterministicAnswer('', evaluator, true).outcome, 'skipped');
  assert.equal(evaluateDeterministicAnswer('', evaluator).outcome, 'invalid_format');
  assert.equal(evaluateDeterministicAnswer('   ', evaluator).outcome, 'invalid_format');
});
test('evaluates exact choice and accepted equivalents case-insensitively', () => {
  const evaluator = spec('Option A', {
    evaluatorType: 'exact_choice', acceptedEquivalents: ['A', 'First'],
  });
  assert.equal(evaluateDeterministicAnswer('a', evaluator).outcome, 'correct');
  assert.equal(evaluateDeterministicAnswer('FIRST', evaluator).outcome, 'correct');
  assert.equal(evaluateDeterministicAnswer('Option B', evaluator).outcome, 'incorrect');
});
test('evaluates equivalent rational forms and accepted equivalents', () => {
  assert.equal(evaluateDeterministicAnswer('2/4', spec('1/2')).outcome, 'correct');
  assert.equal(evaluateDeterministicAnswer('0.5', spec('1/2')).outcome, 'correct');
  assert.equal(evaluateDeterministicAnswer('3/4', spec('1/2')).outcome, 'incorrect');
  assert.equal(evaluateDeterministicAnswer('0.51', spec('1/2', { tolerance: 0.02 })).outcome, 'correct');
  assert.equal(evaluateDeterministicAnswer('3/4', spec('1/2', {
    acceptedEquivalents: ['0.75'],
  })).outcome, 'correct');
});
test('enforces simplest form and gives partial credit for equivalent unsimplified fractions', () => {
  const result = evaluateDeterministicAnswer('2/4', spec('1/2', { requireSimplified: true }));
  assert.equal(result.outcome, 'incorrect');
  assert.equal(result.score, 0.5);
  assert.match(result.feedback, /simplest form/i);
});
test('normalizes ratio strings and handles simplified-ratio requirements', () => {
  assert.equal(normalizeRatioString('2 : 4'), '1:2');
  assert.equal(normalizeRatioString('0:0'), '0:0');
  assert.equal(normalizeRatioString('2:x'), null);
  assert.equal(evaluateDeterministicAnswer('2:4', spec('1:2')).outcome, 'correct');
  assert.equal(evaluateDeterministicAnswer('2:4', spec('1:2', { requireSimplified: true })).outcome, 'incorrect');
  assert.equal(evaluateDeterministicAnswer('2:x', spec('1:2')).outcome, 'invalid_format');
});
test('rejects zero denominators and unsupported values without scoring them incorrect', () => {
  const result = evaluateDeterministicAnswer('3/0', spec('3/4'));
  assert.equal(result.outcome, 'invalid_format');
  assert.equal(result.score, 0);
  assert.equal(evaluateDeterministicAnswer('abc', spec('3/4')).outcome, 'invalid_format');
});
test('uses the canonical answer in every feedback path', () => {
  const evaluator = spec('7');
  for (const input of ['', '6', '7']) {
    assert.equal(evaluateDeterministicAnswer(input, evaluator).expectedDisplay, '7');
  }
});
