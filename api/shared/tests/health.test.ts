import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateDailyHealth } from '../health';

const NOW = new Date('2027-03-01T00:00:00.000Z');

test('a healthy window has no alert reasons', () => {
  const report = evaluateDailyHealth({ requests: 200, errors: 2, successfulAnswers: 50 }, NOW);
  assert.equal(report.status, 'ok');
  assert.equal(report.errorRate, 0.01);
  assert.deepEqual(report.reasons, []);
  assert.equal(report.checkedAt, NOW.toISOString());
});

test('five percent errors is the alert boundary', () => {
  const below = evaluateDailyHealth({ requests: 200, errors: 9, successfulAnswers: 10 }, NOW);
  const at = evaluateDailyHealth({ requests: 200, errors: 10, successfulAnswers: 10 }, NOW);
  assert.equal(below.status, 'ok');
  assert.equal(at.status, 'alert');
  assert.deepEqual(at.reasons, ['error_rate_high']);
});

test('zero successful answers alerts even when there were no requests', () => {
  const report = evaluateDailyHealth({ requests: 0, errors: 0, successfulAnswers: 0 }, NOW);
  assert.equal(report.status, 'alert');
  assert.deepEqual(report.reasons, ['no_successful_answers']);
});

test('both alert conditions are reported together', () => {
  const report = evaluateDailyHealth({ requests: 20, errors: 2, successfulAnswers: 0 }, NOW);
  assert.deepEqual(report.reasons, ['error_rate_high', 'no_successful_answers']);
});

test('invalid counts and impossible error totals fail closed', () => {
  assert.throws(
    () => evaluateDailyHealth({ requests: -1, errors: 0, successfulAnswers: 1 }, NOW),
    /requests must be a whole number/,
  );
  assert.throws(
    () => evaluateDailyHealth({ requests: 1, errors: 2, successfulAnswers: 1 }, NOW),
    /cannot be greater than requests/,
  );
  assert.throws(
    () => evaluateDailyHealth({ requests: 1, errors: 0, successfulAnswers: 1 }, new Date('not-a-date')),
    /checkedAt must be a valid date/,
  );
});
