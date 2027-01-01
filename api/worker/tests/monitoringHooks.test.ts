import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { GuardianError } from '../../guardian';
import type { MonitorEvent } from '../../shared';
import { createApp } from '../app';
import type { Route } from '../router';
import { assertSameShape, loadEventSample } from '../../shared/tests/sampleShape';
import { createTestApp, requestJson, VALID_TOKEN } from './helpers';

function only(events: readonly MonitorEvent[], name: string): MonitorEvent {
  const found = events.filter((event) => event.name === name);
  assert.equal(found.length, 1, `expected one ${name} event`);
  return found[0] as MonitorEvent;
}

const PERSONAL = ['student-a', 'guardian-a', 'admin-a', 'sample@example.test', '203.0.113.'];

function assertNoPersonalData(events: readonly MonitorEvent[]): void {
  const text = JSON.stringify(events);
  for (const item of PERSONAL) assert.equal(text.includes(item), false, `personal data leaked: ${item}`);
  assert.equal(text.includes('header.payload.signature'), false);
}

describe('api worker monitoring hooks', () => {
  it('records request, error and latency metrics for a normal request', async () => {
    const { app, monitor } = createTestApp();
    const response = await app.fetch(requestJson('/api/health', 'GET', null));
    assert.equal(response.status, 200);
    const requests = only(monitor.events, 'http.requests');
    assert.deepEqual(requests.fields, { method: 'GET', route: 'health.get', status: 200 });
    const latency = only(monitor.events, 'http.latency');
    assert.equal(typeof latency.fields.ms, 'number');
    assert.equal(latency.fields.route, 'health.get');
    assert.equal(monitor.count('http.errors'), 0);
    assertNoPersonalData(monitor.events);
    assertSameShape(requests, loadEventSample('http.requests'));
    assertSameShape(latency, loadEventSample('http.latency'));
  });

  it('records a failed sign-in metric for a missing token without the token or user id', async () => {
    const { app, monitor } = createTestApp();
    const response = await app.fetch(requestJson('/api/me', 'GET', null));
    assert.equal(response.status, 401);
    const failed = only(monitor.events, 'auth.failed_sign_in');
    assert.deepEqual(failed.fields, { route: 'identity.me', status: 401 });
    assertNoPersonalData(monitor.events);
    assertSameShape(failed, loadEventSample('auth.failed_sign_in'));
  });

  it('records http.errors for a 500 reply and never logs the error text', async () => {
    const { deps, monitor } = createTestApp();
    const routes: Route[] = [
      {
        id: 'test.fail',
        method: 'GET',
        path: '/api/test/fail',
        rateLimit: { bucket: 'read' },
        handler: async () => {
          throw new Error('database password leaked');
        },
      },
    ];
    const app = createApp(routes, deps);
    const response = await app.fetch(requestJson('/api/test/fail', 'GET', null));
    assert.equal(response.status, 500);
    const errors = only(monitor.events, 'http.errors');
    assert.deepEqual(errors.fields, { method: 'GET', route: 'test.fail', status: 500 });
    assert.equal(JSON.stringify(monitor.events).includes('database password leaked'), false);
    assertSameShape(errors, loadEventSample('http.errors'));
  });

  it('records consent.blocked when a handler refuses for missing consent', async () => {
    const { deps, monitor } = createTestApp();
    const routes: Route[] = [
      {
        id: 'test.consent',
        method: 'POST',
        path: '/api/test/consent',
        rateLimit: { bucket: 'write' },
        handler: async () => {
          throw new GuardianError('consent_required', 403, 'Guardian consent is required before practising.');
        },
      },
    ];
    const app = createApp(routes, deps);
    const response = await app.fetch(requestJson('/api/test/consent', 'POST', null, { learnerId: 'student-a' }));
    assert.equal(response.status, 403);
    const blocked = only(monitor.events, 'consent.blocked');
    assert.deepEqual(blocked.fields, { reason: 'consent_required', route: 'test.consent' });
    assertNoPersonalData(monitor.events);
    assertSameShape(blocked, loadEventSample('consent.blocked'));
  });

  it('reuses the rate_limit.blocked event on a 429 with no user id or IP', async () => {
    const { app, monitor } = createTestApp({
      subject: 'student-a',
      rules: { write: { limit: 1, windowMs: 60_000 } },
    });
    const body = { kind: 'practice', objectiveId: 'obj-1' };
    assert.equal(
      (await app.fetch(requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, body))).status,
      201,
    );
    const blockedResponse = await app.fetch(requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, body));
    assert.equal(blockedResponse.status, 429);
    const blocked = only(monitor.events, 'rate_limit.blocked');
    assert.equal(blocked.level, 'warn');
    assert.deepEqual(blocked.fields, {
      bucket: 'write',
      keyType: 'user',
      route: 'practice.sessions.create',
    });
    assertNoPersonalData(monitor.events);
    assertSameShape(blocked, loadEventSample('rate_limit.blocked'));
  });

  it('keeps personal data out of metric labels for every recorded event', async () => {
    const { app, guardian, monitor } = createTestApp({ subject: 'guardian-a' });
    await app.fetch(requestJson('/api/me', 'GET', VALID_TOKEN));
    await app.fetch(requestJson('/api/guardian/consent', 'POST', VALID_TOKEN, {
      learnerId: 'student-a',
      scope: 'practice',
      granted: true,
    }));
    await app.fetch(requestJson('/api/guardian/children', 'GET', VALID_TOKEN));
    assert.ok(guardian);
    assert.ok(monitor.events.length >= 6);
    assertNoPersonalData(monitor.events);
    for (const event of monitor.events) {
      for (const key of Object.keys(event.fields)) {
        assert.equal(
          ['userId', 'learnerId', 'email', 'name', 'ip', 'token'].includes(key),
          false,
          `forbidden label ${key} on ${event.name}`,
        );
      }
    }
  });
});
