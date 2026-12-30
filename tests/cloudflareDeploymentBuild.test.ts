import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createWorker, type D1Database } from '../cloudflare/worker';

function emptyDatabase(): D1Database {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('cloudflare/migrations/0001_init.sql', 'utf8'));
  return { prepare: () => { throw new Error('The config endpoint must not query D1.'); }, batch: async () => [] } as unknown as D1Database;
}

test('Cloudflare /api/config reports the deployment build identifier from WORKER vars', async () => {
  const allow = { limit: async () => ({ success: true }) };
  const worker = createWorker(async (token) => token);
  const env = {
    DATABASE: emptyDatabase(),
    FIREBASE_PROJECT_ID: 'test-project',
    FIREBASE_WEB_CONFIG: JSON.stringify({ projectId: 'test-project', apiKey: 'public-key', authDomain: 'test-project.firebaseapp.com', appId: 'test-app' }),
    DEPLOYMENT_BUILD_ID: 'a'.repeat(40),
    API_IP_LIMITER: allow, USER_API_LIMITER: allow, USER_WRITE_LIMITER: allow,
  };
  const response = await worker.fetch(new Request('https://pilot.test/api/config'), env);
  assert.equal(response.status, 200);
  const body = await response.json() as { configured: boolean; build: string | null };
  assert.equal(body.configured, true);
  assert.equal(body.build, 'a'.repeat(40));
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(response.headers.get('X-Frame-Options'), 'DENY');

  const noBuild = await worker.fetch(new Request('https://pilot.test/api/config'), { ...env, DEPLOYMENT_BUILD_ID: undefined });
  assert.equal((await noBuild.json() as { build: string | null }).build, null);
});
