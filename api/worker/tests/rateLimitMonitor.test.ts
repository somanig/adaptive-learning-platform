import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Monitor } from '../../shared';
import { createTestApp, requestJson, VALID_TOKEN } from './helpers';

describe('api worker rate limit monitoring', () => {
  it('logs one monitoring event when a public IP limit is hit', async () => {
    const { app, monitor } = createTestApp();
    const headers = { 'CF-Connecting-IP': '203.0.113.40' };
    for (let count = 0; count < 10; count += 1) {
      await app.fetch(requestJson('/api/auth/login', 'POST', null, {}, headers));
    }
    const blocked = await app.fetch(requestJson('/api/auth/login', 'POST', null, {}, headers));
    assert.equal(blocked.status, 429);
    assert.equal(monitor.count('rate_limit.blocked'), 1);
    const event = monitor.events.find((item) => item.name === 'rate_limit.blocked');
    assert.ok(event);
    assert.equal(event.level, 'warn');
    assert.deepEqual(event.fields, {
      bucket: 'login',
      keyType: 'ip',
      route: 'auth.login',
    });
    const text = JSON.stringify(event);
    assert.equal(text.includes('203.0.113.40'), false);
  });

  it('logs the user key type for a signed-in limit without the user id', async () => {
    const { app, monitor } = createTestApp({
      subject: 'student-a',
      rules: { read: { limit: 1, windowMs: 60_000 } },
    });
    const first = await app.fetch(requestJson('/api/me', 'GET', VALID_TOKEN));
    const second = await app.fetch(requestJson('/api/me', 'GET', VALID_TOKEN));
    assert.equal(first.status, 200);
    assert.equal(second.status, 429);
    assert.equal(monitor.count('rate_limit.blocked'), 1);
    const event = monitor.events.find((item) => item.name === 'rate_limit.blocked');
    assert.ok(event);
    assert.deepEqual(event.fields, {
      bucket: 'read',
      keyType: 'user',
      route: 'identity.me',
    });
    assert.equal(JSON.stringify(event).includes('student-a'), false);
  });

  it('still returns a safe 429 when the monitor throws', async () => {
    const brokenMonitor: Monitor = {
      record: () => {
        throw new Error('monitor offline');
      },
    };
    const { app } = createTestApp({
      rules: { read: { limit: 1, windowMs: 60_000 } },
      overrides: { monitor: brokenMonitor },
    });
    await app.fetch(requestJson('/api/me', 'GET', VALID_TOKEN));
    const second = await app.fetch(requestJson('/api/me', 'GET', VALID_TOKEN));
    assert.equal(second.status, 429);
    const text = await second.text();
    assert.equal(text.includes('monitor offline'), false);
    assert.deepEqual(JSON.parse(text), {
      error: 'rate_limited',
      message: 'Too many requests. Please try again later.',
    });
  });
});
