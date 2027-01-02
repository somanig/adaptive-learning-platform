import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryEmailSender } from '../../adapters/email/memoryEmailSender';
import { MemoryWeeklyEmailLog } from '../../adapters/email/memoryWeeklyEmailLog';
import type { MonthlySummary } from '../monthlySummaryPorts';
import { parentRefFor, sendWeeklyParentSummary, weeklyEmailKey } from '../weeklyParentEmailSend';
import { buildWeeklyParentSummary, weekWindowFor } from '../weeklyParentSummary';

// Made-up learner and parent data only. No real child data appears here.
const MONDAY = '2026-01-05T01:00:00.000Z';

function monthly(overrides: Partial<MonthlySummary> = {}): MonthlySummary {
  return {
    learnerId: 'learner-a',
    monthKey: '2026-01',
    monthLabel: 'January 2026',
    fromIso: '2025-12-31T16:00:00.000Z',
    untilIso: '2026-01-31T16:00:00.000Z',
    isEmpty: false,
    activity: { questions: 48, correct: 39, days: 9, sessions: 12 },
    strengths: [
      { objectiveId: 'p3_equiv_fractions', title: 'Equivalent Fractions', questions: 14, correct: 13, accuracyPercent: 93, word: 'Great progress' },
    ],
    gaps: [
      { objectiveId: 'p4_unlike_fractions', title: 'Adding & Subtracting Unlike Fractions', questions: 10, correct: 5, accuracyPercent: 50, word: 'Needs another look' },
    ],
    nextGoals: [
      { objectiveId: 'p4_unlike_fractions', title: 'Adding & Subtracting Unlike Fractions', goal: 'Practise unlike fractions twice this week.' },
    ],
    summaryLine: 'A steady month.',
    ...overrides,
  };
}

test('week window: a Monday to Sunday week in Singapore time', () => {
  const window = weekWindowFor('2026-01-07T03:00:00.000Z');
  assert.equal(window.weekOf, '2026-01-05');
  assert.equal(window.label, 'week of 5 January 2026');
  assert.equal(window.fromIso, '2026-01-04T16:00:00.000Z');
  assert.equal(window.untilIso, '2026-01-11T16:00:00.000Z');
});

test('week window: a Sunday evening still belongs to the week that just ended', () => {
  assert.equal(weekWindowFor('2026-01-11T15:00:00.000Z').weekOf, '2026-01-05');
  assert.equal(weekWindowFor('2026-01-11T16:30:00.000Z').weekOf, '2026-01-12');
});

test('weekly summary: one praise, one thing to look at, one goal', () => {
  const summary = buildWeeklyParentSummary(monthly(), MONDAY);

  assert.equal(summary.learnerId, 'learner-a');
  assert.equal(summary.weekOf, '2026-01-05');
  assert.equal(summary.weekLabel, 'week of 5 January 2026');
  assert.equal(summary.highlight?.title, 'Equivalent Fractions');
  assert.equal(summary.needsLook?.title, 'Adding & Subtracting Unlike Fractions');
  assert.equal(summary.nextGoal?.goal, 'Practise unlike fractions twice this week.');
  assert.deepEqual(summary.activity, { questions: 48, correct: 39, days: 9, sessions: 12 });
});

test('weekly summary: the month is named as the month, never as the week', () => {
  const summary = buildWeeklyParentSummary(monthly(), MONDAY);

  assert.ok(summary.lines[0]?.startsWith('This month so far: 48 questions, 9 days of practice.'));
  assert.equal(summary.lines.some((line) => /this week:/i.test(line)), false);
});

test('weekly summary: an empty month says so and still offers a start', () => {
  const summary = buildWeeklyParentSummary(
    monthly({ isEmpty: true, activity: { questions: 0, correct: 0, days: 0, sessions: 0 }, strengths: [], gaps: [], nextGoals: [] }),
    MONDAY,
  );

  assert.equal(summary.isEmpty, true);
  assert.equal(summary.highlight, null);
  assert.equal(summary.needsLook, null);
  assert.equal(summary.nextGoal, null);
  assert.deepEqual(summary.lines, [
    'Nothing has been recorded in January 2026 yet.',
    'A short practice session this week is enough to start.',
  ]);
});

test('weekly send: the first email for the week goes out once', async () => {
  const sender = new MemoryEmailSender();
  const log = new MemoryWeeklyEmailLog();

  const outcome = await sendWeeklyParentSummary({
    sender, log, monthly: monthly(), to: 'parent@example.test', from: 'updates@example.test', nowIso: MONDAY,
  });

  assert.equal(outcome.sent, true);
  assert.equal(sender.sent().length, 1);
  assert.equal(sender.sent()[0]?.to, 'parent@example.test');
  assert.equal(sender.sent()[0]?.subject, 'This week in practice: January 2026');
  const ref = await parentRefFor('parent@example.test');
  assert.deepEqual(log.entries(), [{ key: weeklyEmailKey('learner-a', ref, '2026-01-05'), sentAt: MONDAY }]);
});

test('weekly send: a second run in the same week sends nothing', async () => {
  const sender = new MemoryEmailSender();
  const log = new MemoryWeeklyEmailLog();
  const input = {
    sender, log, monthly: monthly(), to: 'parent@example.test', from: 'updates@example.test', nowIso: MONDAY,
  };

  await sendWeeklyParentSummary(input);
  const second = await sendWeeklyParentSummary({ ...input, nowIso: '2026-01-09T01:00:00.000Z' });

  assert.equal(second.sent, false);
  assert.equal(second.sent === false ? second.reason : null, 'already_sent');
  assert.equal(sender.sent().length, 1);
});

test('weekly send: the next week sends again', async () => {
  const sender = new MemoryEmailSender();
  const log = new MemoryWeeklyEmailLog();
  const base = { sender, log, monthly: monthly(), to: 'parent@example.test', from: 'updates@example.test' };

  await sendWeeklyParentSummary({ ...base, nowIso: MONDAY });
  const next = await sendWeeklyParentSummary({ ...base, nowIso: '2026-01-12T01:00:00.000Z' });

  assert.equal(next.sent, true);
  assert.equal(sender.sent().length, 2);
});

test('weekly send: a provider failure is not recorded as sent', async () => {
  const sender = new MemoryEmailSender();
  const log = new MemoryWeeklyEmailLog();
  sender.failure = new Error('provider down');

  await assert.rejects(
    sendWeeklyParentSummary({
      sender, log, monthly: monthly(), to: 'parent@example.test', from: 'updates@example.test', nowIso: MONDAY,
    }),
    /provider down/,
  );
  assert.deepEqual(log.entries(), []);

  sender.failure = null;
  const retry = await sendWeeklyParentSummary({
    sender, log, monthly: monthly(), to: 'parent@example.test', from: 'updates@example.test', nowIso: MONDAY,
  });
  assert.equal(retry.sent, true);
});

test('weekly send: two parents of one child each get their own email', async () => {
  const sender = new MemoryEmailSender();
  const log = new MemoryWeeklyEmailLog();
  const base = { sender, log, monthly: monthly(), from: 'updates@example.test', nowIso: MONDAY };

  await sendWeeklyParentSummary({ ...base, to: 'parent-one@example.test' });
  await sendWeeklyParentSummary({ ...base, to: 'parent-two@example.test' });

  assert.deepEqual(
    sender.sent().map((message) => message.to),
    ['parent-one@example.test', 'parent-two@example.test'],
  );
});
