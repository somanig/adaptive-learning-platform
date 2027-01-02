import assert from 'node:assert/strict';
import test from 'node:test';
import { createHttpEmailSender } from '../../adapters/email/httpEmailSender';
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

test('http sender: posts the message as JSON with the key, and returns the provider id', async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const sender = createHttpEmailSender({
    endpoint: 'https://mail.example.test/v1/send',
    apiKey: 'test-key',
    fetchImpl: async (url, init) => {
      calls.push({ url: String(url), init: init as RequestInit });
      return new Response(JSON.stringify({ id: 'msg-9' }), { status: 200 });
    },
  });

  const result = await sender.send(MESSAGE);

  assert.equal(result.id, 'msg-9');
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.url, 'https://mail.example.test/v1/send');
  assert.equal(calls[0]?.init.method, 'POST');
  assert.equal((calls[0]?.init.headers as Record<string, string>).authorization, 'Bearer test-key');
  assert.deepEqual(JSON.parse(String(calls[0]?.init.body)), MESSAGE);
});

test('http sender: a refusal reports the status and never echoes the message', async () => {
  const sender = createHttpEmailSender({
    endpoint: 'https://mail.example.test/v1/send',
    apiKey: 'test-key',
    fetchImpl: async () => new Response('parent@example.test is suppressed', { status: 422 }),
  });

  await assert.rejects(sender.send(MESSAGE), (error: Error) => {
    assert.match(error.message, /422/);
    assert.equal(error.message.includes('parent@example.test'), false);
    return true;
  });
});

test('http sender: a missing endpoint or key is refused before any call', () => {
  assert.throws(() => createHttpEmailSender({ endpoint: ' ', apiKey: 'k' }), /endpoint and key/);
  assert.throws(() => createHttpEmailSender({ endpoint: 'https://mail.example.test', apiKey: '' }), /endpoint and key/);
});

test('memory log: records once and refuses a duplicate record', async () => {
  const log = new MemoryWeeklyEmailLog();

  assert.equal(await log.hasSent('learner-a:parent@example.test:2026-01-05'), false);
  await log.record('learner-a:parent@example.test:2026-01-05', '2026-01-05T01:00:00.000Z');
  assert.equal(await log.hasSent('learner-a:parent@example.test:2026-01-05'), true);
  await assert.rejects(log.record('learner-a:parent@example.test:2026-01-05', '2026-01-05T02:00:00.000Z'), /already recorded/);
});
