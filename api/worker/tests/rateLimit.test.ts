import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTestApp, requestJson, VALID_TOKEN } from './helpers';

describe('api worker rate limit', () => {
  it('returns 429 when the write bucket is used up', async () => {
    const { app, shared } = createTestApp({
      subject: 'student-a',
      rules: { write: { limit: 2, windowMs: 60_000 } },
    });
    const body = { kind: 'practice', objectiveId: 'obj-1' };
    const first = await app.fetch(requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, body));
    const second = await app.fetch(requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, body));
    const third = await app.fetch(requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, body));
    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    assert.equal(third.status, 429);
    assert.equal(third.headers.get('Cache-Control'), 'no-store');
    assert.equal(third.headers.get('Retry-After'), '60');
    assert.deepEqual(await third.json(), {
      error: 'rate_limited',
      message: 'Too many requests. Please try again later.',
    });
    const audit = await shared.listAudit(100);
    assert.equal(audit.filter((line) => line.action === 'api.request').length, 3);
  });

  it('refuses a bucket that has no rule', async () => {
    const { app } = createTestApp({ subject: 'student-a', rules: {} });
    const response = await app.fetch(
      requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, { kind: 'practice', objectiveId: 'obj-1' }),
    );
    assert.equal(response.status, 429);
  });

  it('limits each user separately', async () => {
    const first = createTestApp({
      subject: 'student-a',
      rules: { write: { limit: 1, windowMs: 60_000 } },
    });
    const body = { kind: 'practice', objectiveId: 'obj-1' };
    assert.equal(
      (await first.app.fetch(requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, body))).status,
      201,
    );
    const second = createTestApp({
      subject: 'student-b',
      rules: { write: { limit: 1, windowMs: 60_000 } },
    });
    assert.equal(
      (await second.app.fetch(requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, body))).status,
      201,
    );
  });
});
