import assert from 'node:assert/strict';
import test from 'node:test';
import type { WorkerEnv } from '../env';
import { createDailyHealthEmailJob } from '../healthEmailJob';

const COMPLETE: WorkerEnv = {
  HEALTH_EMAIL_FROM: 'sender@example.test',
  HEALTH_EMAIL_TO: 'owner@example.test',
  EMAIL_PROVIDER_URL: 'https://mail.example.test/send',
  EMAIL_PROVIDER_API_KEY: 'synthetic-key',
  CLOUDFLARE_ACCOUNT_ID: 'account-synthetic',
  CLOUDFLARE_API_TOKEN: 'token-synthetic',
  CLOUDFLARE_WORKER_NAME: 'medhora',
  TURSO_DATABASE_URL: 'libsql://database.example.test',
};

test('the job is not built when any required secret is missing', () => {
  assert.equal(createDailyHealthEmailJob({}), null);
  assert.equal(createDailyHealthEmailJob({ ...COMPLETE, HEALTH_EMAIL_TO: ' ' }), null);
  assert.equal(createDailyHealthEmailJob({ ...COMPLETE, CLOUDFLARE_API_TOKEN: '' }), null);
  assert.equal(createDailyHealthEmailJob({ ...COMPLETE, TURSO_DATABASE_URL: '' }), null);
});

test('the job is built when all required values are present', () => {
  assert.ok(createDailyHealthEmailJob(COMPLETE));
});
