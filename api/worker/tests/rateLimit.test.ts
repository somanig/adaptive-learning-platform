import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { RATE_LIMIT_RULES } from '../deps';
import { buildRoutes } from '../routes';
import { createTestApp, requestJson, VALID_TOKEN } from './helpers';

describe('api worker rate limit', () => {
  it('returns 429 with no details when the write bucket is used up', async () => {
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
    assert.equal(third.headers.get('X-Content-Type-Options'), 'nosniff');
    const text = await third.text();
    assert.deepEqual(JSON.parse(text), {
      error: 'rate_limited',
      message: 'Too many requests. Please try again later.',
    });
    assert.equal(text.includes('student-a'), false);
    assert.equal(text.includes('stack'), false);
    const audit = await shared.listAudit(100);
    assert.equal(audit.filter((line) => line.action === 'api.request').length, 3);
  });

  it('refuses a bucket that has no rule and records the block', async () => {
    const { app, monitor } = createTestApp({ subject: 'student-a', rules: {} });
    const response = await app.fetch(
      requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, { kind: 'practice', objectiveId: 'obj-1' }),
    );
    assert.equal(response.status, 429);
    assert.equal(monitor.count('rate_limit.blocked'), 1);
  });

  it('gives every route in the worker table a bucket with a rule', () => {
    const routes = buildRoutes();
    assert.ok(routes.length > 0);
    for (const route of routes) {
      assert.ok(route.rateLimit.bucket.length > 0, `${route.id} has no bucket`);
      assert.ok(
        Object.prototype.hasOwnProperty.call(RATE_LIMIT_RULES, route.rateLimit.bucket),
        `${route.id} uses unknown bucket ${route.rateLimit.bucket}`,
      );
    }
  });

  it('keeps login and report limits tighter than the general buckets', () => {
    assert.ok(RATE_LIMIT_RULES.login.limit < RATE_LIMIT_RULES.write.limit);
    assert.ok(RATE_LIMIT_RULES.report.limit < RATE_LIMIT_RULES.write.limit);
    assert.ok(RATE_LIMIT_RULES.report.limit < RATE_LIMIT_RULES.login.limit);
    assert.ok(RATE_LIMIT_RULES.health.limit > RATE_LIMIT_RULES.read.limit);
  });
});
