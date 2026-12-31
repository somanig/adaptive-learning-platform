import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTestApp, requestJson, VALID_TOKEN } from './helpers';

describe('api worker auth middleware', () => {
  it('returns 401 for a missing token and reads no profile', async () => {
    const { app, identity } = createTestApp();
    const response = await app.fetch(requestJson('/api/me', 'GET', null));
    assert.equal(response.status, 401);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const body = await response.json() as { error: { code: string; message: string } };
    assert.equal(body.error.code, 'MISSING_TOKEN');
    assert.deepEqual(identity.reads, []);
  });

  it('returns 401 for a bad token', async () => {
    const { app } = createTestApp();
    const response = await app.fetch(requestJson('/api/me', 'GET', 'not.a.token'));
    assert.equal(response.status, 401);
  });

  it('returns 403 when a student calls a guardian route', async () => {
    const { app } = createTestApp({ subject: 'student-a' });
    const response = await app.fetch(requestJson('/api/guardian/children', 'GET', VALID_TOKEN));
    assert.equal(response.status, 403);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const body = await response.json() as { error: { code: string } };
    assert.equal(body.error.code, 'FORBIDDEN');
  });

  it('returns 403 when a guardian calls a student-only route', async () => {
    const { app } = createTestApp({ subject: 'guardian-a' });
    const response = await app.fetch(
      requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, { kind: 'practice', objectiveId: 'obj-1' }),
    );
    assert.equal(response.status, 403);
  });

  it('returns 403 for a disabled account', async () => {
    const { app } = createTestApp({ subject: 'disabled-a' });
    const response = await app.fetch(requestJson('/api/me', 'GET', VALID_TOKEN));
    assert.equal(response.status, 403);
  });

  it('allows a signed-in caller and returns only the verified identity', async () => {
    const { app } = createTestApp({ subject: 'admin-a' });
    const response = await app.fetch(requestJson('/api/me', 'GET', VALID_TOKEN));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { user: { id: 'admin-a', role: 'admin' } });
  });
});
