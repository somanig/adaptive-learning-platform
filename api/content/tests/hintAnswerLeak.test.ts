import assert from 'node:assert/strict';
import test from 'node:test';
import { checkHintForAnswerLeak } from '../lib/hintAnswerLeak';

test('leak guard case 1: direct fraction blocked at L1', () => {
  const res = checkHintForAnswerLeak('Try shading 3 out of 4 parts, giving 3/4.', '3/4', 1);
  assert.equal(res.verdict, 'BLOCK');
  assert.equal(res.leaked, true);
});

test('leak guard case 2: equivalent fraction blocked against 0.5 at L1', () => {
  const res = checkHintForAnswerLeak('That simplifies to 1/2 of the pizza.', '0.5', 1);
  assert.equal(res.verdict, 'BLOCK');
  assert.equal(res.leaked, true);
});

test('leak guard case 3: computed equation blocked at L2', () => {
  const res = checkHintForAnswerLeak('Multiply 6 × 4 = 24 to finish.', '24', 2);
  assert.equal(res.verdict, 'BLOCK');
  assert.equal(res.leaked, true);
});

test('leak guard case 4: false-positive stem guard passes at L0', () => {
  const res = checkHintForAnswerLeak(
    'Look at the 12 apples and 3 friends.',
    '4',
    0,
    'Share 12 apples equally among 3 friends.',
  );
  assert.equal(res.verdict, 'PASS');
  assert.equal(res.leaked, false);
});

test('leak guard case 5: word-number boundary blocked at L2', () => {
  const res = checkHintForAnswerLeak('You should end up with eight blocks.', '8', 2);
  assert.equal(res.verdict, 'BLOCK');
  assert.equal(res.leaked, true);
});

test('leak guard: L4 parallel worked solution is exempt', () => {
  const res = checkHintForAnswerLeak('In the parallel worked example, 6 × 4 = 24.', '24', 4);
  assert.equal(res.verdict, 'PASS');
  assert.equal(res.leaked, false);
});
