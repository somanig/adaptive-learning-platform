import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpEmailSender, type FetchLike } from '../email';

const MESSAGE = {
  from: 'sender@example.test',
  to: 'owner@example.test',
  subject: '[MEDHORA] test',
  text: 'Synthetic test body.',
};

test('the HTTP sender posts the provider-neutral message shape', async () => {
  let seenUrl = '';
  let seenInit: RequestInit | undefined;
  const fetchImpl: FetchLike = async (url, init) => {
    seenUrl = url;
    seenInit = init;
    return new Response(JSON.stringify({ id: 'message-synthetic' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  const sender = new HttpEmailSender({
    endpoint: 'https://mail.example.test/send',
    apiKey: 'synthetic-key',
    fetchImpl,
  });
  const result = await sender.send(MESSAGE);
  assert.equal(result.id, 'message-synthetic');
  assert.equal(seenUrl, 'https://mail.example.test/send');
  assert.equal(seenInit?.method, 'POST');
  assert.equal(new Headers(seenInit?.headers ?? {}).get('Authorization'), 'Bearer synthetic-key');
  const body = JSON.parse(String(seenInit?.body)) as Record<string, unknown>;
  assert.equal(body.from, MESSAGE.from);
  assert.deepEqual(body.to, [MESSAGE.to]);
  assert.equal(body.subject, MESSAGE.subject);
  assert.equal(body.text, MESSAGE.text);
});

test('a plain HTTP endpoint is refused before any key is sent', () => {
  assert.throws(
    () => new HttpEmailSender({ endpoint: 'http://mail.example.test/send', apiKey: 'synthetic-key' }),
    /must be HTTPS/,
  );
});

test('a non-2xx provider reply throws without returning a body', async () => {
  const fetchImpl: FetchLike = async () => new Response('provider detail', { status: 500 });
  const sender = new HttpEmailSender({
    endpoint: 'https://mail.example.test/send',
    apiKey: 'synthetic-key',
    fetchImpl,
  });
  await assert.rejects(() => sender.send(MESSAGE), /Email delivery failed/);
});
