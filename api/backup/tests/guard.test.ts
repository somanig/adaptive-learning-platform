import assert from 'node:assert/strict';
import test from 'node:test';
import { InMemoryBackupClient } from '../memory';
import { ensureFreshRestorePoint, isFreshRestorePoint, restorePointAgeMs } from '../guard';
import { BackupGuardError } from '../errors';

test('guard accepts a fresh restore point', async () => {
  const client = new InMemoryBackupClient();
  const result = await ensureFreshRestorePoint({ client, now: new Date().toISOString() });
  assert.equal(result.windowMs, 60 * 60 * 1000);
  assert.ok(result.ageMs >= 0);
  assert.equal(result.restorePoint.databaseName, 'synthetic-db');
});

test('guard refuses a missing restore point', async () => {
  const client = new InMemoryBackupClient();
  client.createRestorePoint = async () => null;
  await assert.rejects(
    () => ensureFreshRestorePoint({ client }),
    (error: unknown) => error instanceof BackupGuardError && error.code === 'missing_backup',
  );
});

test('guard refuses a failed backup', async () => {
  const client = new InMemoryBackupClient();
  client.shouldFail = true;
  await assert.rejects(
    () => ensureFreshRestorePoint({ client }),
    (error: unknown) => error instanceof BackupGuardError && error.code === 'failed_backup',
  );
});

test('guard refuses a stale restore point', async () => {
  const client = new InMemoryBackupClient();
  const old = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  client.createRestorePoint = async () => ({
    id: 'old-point',
    databaseName: 'synthetic-db',
    createdAt: old,
  });
  await assert.rejects(
    () => ensureFreshRestorePoint({ client }),
    (error: unknown) => error instanceof BackupGuardError && error.code === 'stale_backup',
  );
});

test('freshness helper works both ways', () => {
  const now = '2026-12-31T12:00:00.000Z';
  const fresh = { id: 'p', databaseName: 'd', createdAt: '2026-12-31T11:30:00.000Z' };
  const stale = { id: 'p', databaseName: 'd', createdAt: '2026-12-31T10:00:00.000Z' };
  assert.equal(isFreshRestorePoint(fresh, now, 60 * 60 * 1000), true);
  assert.equal(isFreshRestorePoint(stale, now, 60 * 60 * 1000), false);
  assert.equal(restorePointAgeMs(fresh, now), 30 * 60 * 1000);
});
