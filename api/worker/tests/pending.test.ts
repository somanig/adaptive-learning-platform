import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTestApp, requestJson, VALID_TOKEN } from './helpers';

describe('api worker pending module routes', () => {
  const cases = [
    { module: 'content', path: '/api/content/curriculum', method: 'GET' },
    { module: 'content', path: '/api/content/items', method: 'POST' },
    { module: 'learning', path: '/api/learning/next', method: 'GET' },
    { module: 'learning', path: '/api/learning/mastery', method: 'POST' },
    { module: 'admin', path: '/api/admin/summary', method: 'GET' },
    { module: 'admin', path: '/api/admin/students/student-a/profile', method: 'PATCH' },
  ];

  for (const item of cases) {
    it(`returns 501 for ${item.method} ${item.path}`, async () => {
      const { app } = createTestApp();
      const response = await app.fetch(
        requestJson(item.path, item.method, VALID_TOKEN, item.method === 'GET' ? undefined : {}),
      );
      assert.equal(response.status, 501);
      assert.equal(response.headers.get('Cache-Control'), 'no-store');
      assert.deepEqual(await response.json(), {
        error: 'not_implemented',
        message: `The ${item.module} module is not wired yet.`,
      });
    });
  }
});
