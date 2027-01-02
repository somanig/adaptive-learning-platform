import assert from 'node:assert/strict';
import test from 'node:test';
import { checkHintForAnswerLeak } from '../leakGuard';
import { filterTutorOutput } from '../outputFilter';

// Ported leak guard cases from tests/runVerification.ts (WS06 §7.1).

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

test('leak guard: equivalent ratio blocked at L1', () => {
  const res = checkHintForAnswerLeak('The answer is the same as 4 : 6.', '2:3', 1);
  assert.equal(res.leaked, true);
  assert.equal(res.verdict, 'BLOCK');
});

test('leak guard: direct expression match blocked at L1', () => {
  const res = checkHintForAnswerLeak('So the total is 2k + 4.', '2k + 4', 1);
  assert.equal(res.leaked, true);
});

test('output filter: blocks a leaking hint and keeps the fallback text empty', () => {
  const res = filterTutorOutput({
    candidateText: 'Multiply 6 × 4 = 24 to finish.',
    canonicalAnswer: '24',
    hintLevel: 2,
  });
  assert.equal(res.leaked, true);
  assert.equal(res.text, '');
});

test('output filter: removes links and strips echoed personal data', () => {
  const res = filterTutorOutput({
    candidateText: 'See https://example.invalid/help and email test@example.invalid for more.',
    canonicalAnswer: '4',
    hintLevel: 1,
  });
  assert.equal(res.leaked, false);
  assert.equal(res.filtered, true);
  assert.ok(!res.text.includes('https://example.invalid/help'));
  assert.ok(!res.text.includes('test@example.invalid'));
  assert.ok(res.text.includes('[link removed]'));
  assert.ok(res.text.includes('[redacted-email]'));
});

test('output filter: a clean hint passes unchanged', () => {
  const res = filterTutorOutput({
    candidateText: 'Count the equal parts first.',
    canonicalAnswer: '5/8',
    hintLevel: 1,
  });
  assert.equal(res.leaked, false);
  assert.equal(res.filtered, false);
  assert.equal(res.text, 'Count the equal parts first.');
});
