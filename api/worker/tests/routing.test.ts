import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTestApp, requestJson, VALID_TOKEN } from './helpers';

describe('api worker router', () => {
  it('returns a safe 404 reply for an unknown route', async () => {
    const { app } = createTestApp();
    const response = await app.fetch(requestJson('/api/does-not-exist', 'GET', VALID_TOKEN));
    assert.equal(response.status, 404);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.deepEqual(await response.json(), { error: 'not_found', message: 'Not found.' });
  });

  it('returns 405 with the allowed methods for a known path and wrong method', async () => {
    const { app } = createTestApp();
    const response = await app.fetch(requestJson('/api/practice/sessions', 'GET', VALID_TOKEN));
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('Allow'), 'POST');
  });

  it('ignores a trailing slash on a known path', async () => {
    const { app } = createTestApp();
    const response = await app.fetch(requestJson('/api/health/', 'GET', null));
    assert.equal(response.status, 200);
  });

  it('does not expose internals on a malformed percent escape', async () => {
    const { app } = createTestApp();
    const response = await app.fetch(requestJson('/api/content/%E0%A4%A', 'GET', null));
    assert.equal(response.status, 404);
  });
});
