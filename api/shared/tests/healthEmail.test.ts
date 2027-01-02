import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateDailyHealth } from '../health';
import { buildDailyHealthEmail } from '../healthEmail';

const NOW = new Date('2027-03-01T00:00:00.000Z');

test('an alert email names the fixed reason and carries no learner data', () => {
  const report = evaluateDailyHealth({ requests: 20, errors: 2, successfulAnswers: 0 }, NOW);
  const message = buildDailyHealthEmail(report, 'sender@example.test', 'owner@example.test');
  assert.equal(message.subject, '[MEDHORA] Daily health alert');
  assert.match(message.text, /Server errors \(5xx\): 2/);
  assert.match(message.text, /Error rate: 10\.00%/);
  assert.match(message.text, /No successful answers were recorded/);
  assert.doesNotMatch(message.text, /learner id|student name|answer text/i);
});

test('a healthy email says no alert condition was met', () => {
  const report = evaluateDailyHealth({ requests: 100, errors: 1, successfulAnswers: 20 }, NOW);
  const message = buildDailyHealthEmail(report, 'sender@example.test', 'owner@example.test');
  assert.equal(message.subject, '[MEDHORA] Daily health check: OK');
  assert.match(message.text, /No alert conditions were met\./);
});

test('address fields reject empty and multi-line values', () => {
  const report = evaluateDailyHealth({ requests: 1, errors: 0, successfulAnswers: 1 }, NOW);
  assert.throws(
    () => buildDailyHealthEmail(report, '', 'owner@example.test'),
    /from must be a single email address/,
  );
  assert.throws(
    () => buildDailyHealthEmail(report, 'sender@example.test', 'owner@example.test\nBcc: sample@example.test'),
    /to must be a single email address/,
  );
});
