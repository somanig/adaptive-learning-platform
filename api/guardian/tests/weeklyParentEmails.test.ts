import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryEmailSender } from '../../adapters/email/memoryEmailSender';
import { MemoryWeeklyEmailLog } from '../../adapters/email/memoryWeeklyEmailLog';
import type { MonthlySummary } from '../monthlySummaryPorts';
import { sendWeeklyParentEmails } from '../weeklyParentEmails';

// Made-up learner and parent data only. No real child data appears here.
const MONDAY = '2026-01-05T01:00:00.000Z';

function monthly(learnerId: string): MonthlySummary {
  return {
    learnerId,
    monthKey: '2026-01',
    monthLabel: 'January 2026',
    fromIso: '2025-12-31T16:00:00.000Z',
    untilIso: '2026-01-31T16:00:00.000Z',
    isEmpty: false,
    activity: { questions: 20, correct: 15, days: 4, sessions: 5 },
    strengths: [],
    gaps: [],
    nextGoals: [],
    summaryLine: 'A steady month.',
  };
}

test('weekly run: every parent with a summary gets one email', async () => {
  const sender = new MemoryEmailSender();
  const log = new MemoryWeeklyEmailLog();

  const result = await sendWeeklyParentEmails({
    sender, log, from: 'updates@example.test', nowIso: MONDAY,
    recipients: [
      { learnerId: 'learner-a', to: 'parent-a@example.test' },
      { learnerId: 'learner-b', to: 'parent-b@example.test' },
    ],
    monthlyFor: async (learnerId) => monthly(learnerId),
  });

  assert.equal(result.sent.length, 2);
  assert.deepEqual(result.skipped, []);
  assert.deepEqual(result.failed, []);
  assert.deepEqual(sender.sent().map((message) => message.to), ['parent-a@example.test', 'parent-b@example.test']);
});

test('weekly run: a child with no summary is skipped, not sent an empty email', async () => {
  const sender = new MemoryEmailSender();
  const log = new MemoryWeeklyEmailLog();

  const result = await sendWeeklyParentEmails({
    sender, log, from: 'updates@example.test', nowIso: MONDAY,
    recipients: [{ learnerId: 'learner-a', to: 'parent-a@example.test' }],
    monthlyFor: async () => null,
  });

  assert.deepEqual(result.sent, []);
  assert.deepEqual(result.skipped, [{ learnerId: 'learner-a', to: 'parent-a@example.test', reason: 'no_summary' }]);
  assert.deepEqual(sender.sent(), []);
});

test('weekly run: one parent failing does not stop the others', async () => {
  const sender = new MemoryEmailSender();
  const log = new MemoryWeeklyEmailLog();
  const failing = 'parent-b@example.test';
  const realSend = sender.send.bind(sender);
  sender.send = async (message) => {
    if (message.to === failing) throw new Error('provider down');
    return realSend(message);
  };

  const result = await sendWeeklyParentEmails({
    sender, log, from: 'updates@example.test', nowIso: MONDAY,
    recipients: [
      { learnerId: 'learner-a', to: 'parent-a@example.test' },
      { learnerId: 'learner-b', to: failing },
      { learnerId: 'learner-c', to: 'parent-c@example.test' },
    ],
    monthlyFor: async (learnerId) => monthly(learnerId),
  });

  assert.deepEqual(result.sent.map((entry) => entry.to), ['parent-a@example.test', 'parent-c@example.test']);
  assert.deepEqual(result.failed, [{ learnerId: 'learner-b', to: failing, error: 'provider down' }]);
});

test('weekly run: a second run in the same week sends nothing twice', async () => {
  const sender = new MemoryEmailSender();
  const log = new MemoryWeeklyEmailLog();
  const input = {
    sender, log, from: 'updates@example.test', nowIso: MONDAY,
    recipients: [{ learnerId: 'learner-a', to: 'parent-a@example.test' }],
    monthlyFor: async (learnerId: string) => monthly(learnerId),
  };

  await sendWeeklyParentEmails(input);
  const second = await sendWeeklyParentEmails({ ...input, nowIso: '2026-01-09T01:00:00.000Z' });

  assert.deepEqual(second.sent, []);
  assert.deepEqual(second.skipped, [{ learnerId: 'learner-a', to: 'parent-a@example.test', reason: 'already_sent' }]);
  assert.equal(sender.sent().length, 1);
});

test('weekly run: a summary that cannot be read is reported, not thrown', async () => {
  const sender = new MemoryEmailSender();
  const log = new MemoryWeeklyEmailLog();

  const result = await sendWeeklyParentEmails({
    sender, log, from: 'updates@example.test', nowIso: MONDAY,
    recipients: [{ learnerId: 'learner-a', to: 'parent-a@example.test' }],
    monthlyFor: async () => { throw new Error('database unavailable'); },
  });

  assert.deepEqual(result.failed, [{ learnerId: 'learner-a', to: 'parent-a@example.test', error: 'database unavailable' }]);
  assert.deepEqual(sender.sent(), []);
});

test('weekly run: no recipients is a quiet run', async () => {
  const sender = new MemoryEmailSender();
  const log = new MemoryWeeklyEmailLog();

  const result = await sendWeeklyParentEmails({
    sender, log, from: 'updates@example.test', nowIso: MONDAY,
    recipients: [],
    monthlyFor: async () => null,
  });

  assert.deepEqual(result, { sent: [], skipped: [], failed: [] });
});
