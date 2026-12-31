import assert from 'node:assert/strict';
import test from 'node:test';
import { InMemoryMigrationClient } from '../memory';
import { runMigrations } from '../runner';
import { BackupGuardError } from '../errors';

const files = [
  { name: '0001_first.sql', sql: 'CREATE TABLE t (id TEXT);' },
  { name: '0002_second.sql', sql: 'CREATE TABLE u (id TEXT);' },
];

test('dry run changes nothing', async () => {
  const client = new InMemoryMigrationClient();
  const report = await runMigrations({
    client,
    files,
    databaseName: 'synthetic-db',
    dryRun: true,
  });
  assert.equal(report.mode, 'dry_run');
  assert.equal(report.recorded, false);
  assert.equal(report.restorePoint, null);
  assert.deepEqual(report.applied, []);
  assert.equal(client.appliedSql.length, 0);
  assert.equal(client.migrationLog.length, 0);
  assert.equal(client.restorePoints.length, 0);
});

test('missing backup stops the run before any migration', async () => {
  const client = new InMemoryMigrationClient();
  client.createRestorePoint = async () => null;
  await assert.rejects(
    () => runMigrations({ client, files, databaseName: 'synthetic-db' }),
    (error: unknown) => error instanceof BackupGuardError && error.code === 'missing_backup',
  );
  assert.equal(client.appliedSql.length, 0);
  assert.equal(client.migrationLog.length, 0);
});

test('failed backup stops the run before any migration', async () => {
  const client = new InMemoryMigrationClient();
  client.shouldFail = true;
  await assert.rejects(
    () => runMigrations({ client, files, databaseName: 'synthetic-db' }),
    (error: unknown) => error instanceof BackupGuardError && error.code === 'failed_backup',
  );
  assert.equal(client.appliedSql.length, 0);
  assert.equal(client.migrationLog.length, 0);
});

test('stale backup stops the run before any migration', async () => {
  const client = new InMemoryMigrationClient();
  const old = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  client.createRestorePoint = async () => ({
    id: 'old-point',
    databaseName: 'synthetic-db',
    createdAt: old,
  });
  await assert.rejects(
    () => runMigrations({ client, files, databaseName: 'synthetic-db' }),
    (error: unknown) => error instanceof BackupGuardError && error.code === 'stale_backup',
  );
  assert.equal(client.appliedSql.length, 0);
  assert.equal(client.migrationLog.length, 0);
});

test('good backup lets the run pass and is recorded', async () => {
  const client = new InMemoryMigrationClient();
  const report = await runMigrations({ client, files, databaseName: 'synthetic-db' });
  assert.equal(report.mode, 'apply');
  assert.equal(report.recorded, true);
  assert.ok(report.restorePoint);
  assert.deepEqual(report.applied, ['0001_first.sql', '0002_second.sql']);
  assert.equal(client.migrationLog.length, 1);
  const record = client.migrationLog[0];
  assert.equal(record.databaseName, 'synthetic-db');
  assert.equal(record.restorePointId, report.restorePoint?.id);
  assert.deepEqual(record.migrationsApplied, ['0001_first.sql', '0002_second.sql']);
  assert.equal(client.migrationsTableReady, true);
});

test('already applied files are skipped', async () => {
  const client = new InMemoryMigrationClient();
  client.applied.add('0001_first.sql');
  const report = await runMigrations({ client, files, databaseName: 'synthetic-db' });
  assert.deepEqual(report.applied, ['0002_second.sql']);
  assert.deepEqual(report.skipped, ['0001_first.sql']);
});
