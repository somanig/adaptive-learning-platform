import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryEmailSender } from '../../adapters/email/memoryEmailSender';
import { MemoryWeeklyEmailLog } from '../../adapters/email/memoryWeeklyEmailLog';

const MESSAGE = {
  from: 'updates@example.test',
  to: 'parent@example.test',
  subject: 'This week in practice: January 2026',
  text: 'Hello,\n\nHere is the update for the week of 5 January 2026.',
};

test('memory sender: keeps what it was given and hands back a copy', async () => {
  const sender = new MemoryEmailSender();
  const result = await sender.send(MESSAGE);

  assert.equal(result.id, 'memory-1');
  assert.deepEqual(sender.sent(), [MESSAGE]);
  const copy = sender.sent() as unknown as { subject: string }[];
  copy[0]!.subject = 'changed';
  assert.equal(sender.sent()[0]?.subject, MESSAGE.subject);
});

test('memory sender: a failure is raised and nothing is kept', async () => {
  const sender = new MemoryEmailSender();
  sender.failure = new Error('smtp refused');

  await assert.rejects(sender.send(MESSAGE), /smtp refused/);
  assert.deepEqual(sender.sent(), []);
});

test('memory log: records once and refuses a duplicate record', async () => {
  const log = new MemoryWeeklyEmailLog();

  assert.equal(await log.hasSent('learner-a:parent@example.test:2026-01-05'), false);
  await log.record('learner-a:parent@example.test:2026-01-05', '2026-01-05T01:00:00.000Z');
  assert.equal(await log.hasSent('learner-a:parent@example.test:2026-01-05'), true);
  await assert.rejects(log.record('learner-a:parent@example.test:2026-01-05', '2026-01-05T02:00:00.000Z'), /already recorded/);
});
