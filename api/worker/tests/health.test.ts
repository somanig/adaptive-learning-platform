import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTestApp, requestJson } from './helpers';

describe('api worker health route', () => {
  it('answers GET /api/health with 200 ok and no-store', async () => {
    const { app } = createTestApp();
    const response = await app.fetch(requestJson('/api/health', 'GET', null));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('Content-Type'), 'application/json');
    assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.deepEqual(await response.json(), { ok: true });
  });

  it('answers another method on /api/health with 405 and Allow', async () => {
    const { app } = createTestApp();
    const response = await app.fetch(requestJson('/api/health', 'POST', null));
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('Allow'), 'GET');
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
  });
});
