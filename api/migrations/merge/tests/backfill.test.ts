import test from 'node:test';
import assert from 'node:assert/strict';
import { runBackfill } from '../backfill';
import { isMergeError } from '../errors';
import { FakeSqlClient, LEGACY_COLUMNS, makeLegacyAttempt } from './fakeSqlClient';

function sampleSeed() {
  return {
    legacyAttempts: [
      makeLegacyAttempt('a-001', 'u-1'),
      makeLegacyAttempt('a-002', 'u-2', { outcome: 'incorrect' }),
      makeLegacyAttempt('a-003', 'u-1', { outcome: 'skipped', answer_text: null }),
    ],
    users: [
      { uid: 'u-1', role: 'student', enabled: 1 },
      { uid: 'u-2', role: 'parent', enabled: 1 },
      { uid: 'u-3', role: 'guardian', enabled: 1 },
    ],
  };
}

test('default is a dry run and changes nothing', async () => {
  const client = new FakeSqlClient(sampleSeed());
  const beforeLegacy = structuredClone(client.practiceAttempts);
  const beforeUsers = structuredClone(client.users);
  const report = await runBackfill(client);
  assert.equal(report.mode, 'dry_run');
  assert.equal(report.attempts.copiedNow, 3);
  assert.equal(report.attempts.copiedAfter, 0);
  assert.equal(report.roles.parentBefore, 1);
  assert.equal(report.roles.renamed, 0);
  assert.equal(report.logEntriesWritten, 0);
  assert.equal(client.writes.length, 0);
  assert.equal(client.attempts.length, 0);
  assert.equal(client.sessions.length, 0);
  assert.equal(client.mergeLog.length, 0);
  assert.deepEqual(client.practiceAttempts, beforeLegacy);
  assert.deepEqual(client.users, beforeUsers);
});

test('apply copies once, renames roles and records counts', async () => {
  const client = new FakeSqlClient(sampleSeed());
  const report = await runBackfill(client, { apply: true, batchSize: 2, runId: 'run-1', now: '2026-01-02T00:00:00.000Z' });
  assert.equal(report.mode, 'apply');
  assert.equal(report.attempts.legacyTotalBefore, 3);
  assert.equal(report.attempts.copiedNow, 3);
  assert.equal(report.attempts.copiedAfter, 3);
  assert.equal(report.attempts.batches, 2);
  assert.equal(report.roles.renamed, 1);
  assert.equal(client.attempts.length, 3);
  assert.equal(client.sessions.length, 3);
  assert.equal(client.users.filter((row) => row.role === 'parent').length, 0);
  assert.equal(client.users.filter((row) => row.role === 'guardian').length, 2);
  assert.equal(report.logEntriesWritten, 2);
  assert.equal(client.mergeLog.length, 2);
  const attemptsLog = client.mergeLog.find((row) => row.id === 'run-1:attempts')!;
  assert.equal(attemptsLog.before_count, 3);
  assert.equal(attemptsLog.after_count, 3);
  assert.equal(attemptsLog.status, 'ok');
  const rolesLog = client.mergeLog.find((row) => row.id === 'run-1:roles')!;
  assert.equal(rolesLog.before_count, 1);
  assert.equal(rolesLog.after_count, 0);
});

test('rerun copies nothing and does not rename again', async () => {
  const client = new FakeSqlClient(sampleSeed());
  await runBackfill(client, { apply: true, batchSize: 2, runId: 'run-1' });
  client.writes = [];
  const report = await runBackfill(client, { apply: true, batchSize: 2, runId: 'run-2' });
  assert.equal(report.attempts.copiedNow, 0);
  assert.equal(report.attempts.alreadyCopiedBefore, 3);
  assert.equal(report.attempts.copiedAfter, 3);
  assert.equal(report.roles.renamed, 0);
  assert.equal(client.attempts.length, 3);
  assert.equal(client.sessions.length, 3);
  assert.deepEqual(client.writes, ['insert:merge_run_log', 'insert:merge_run_log']);
});

test('count mismatch fails the run before any role change', async () => {
  const client = new FakeSqlClient(sampleSeed());
  client.dropAttemptInserts = true;
  await assert.rejects(
    runBackfill(client, { apply: true, batchSize: 2, runId: 'run-1' }),
    (error: unknown) => isMergeError(error) && error.code === 'count_mismatch',
  );
  assert.equal(client.users.filter((row) => row.role === 'parent').length, 1);
  assert.equal(client.mergeLog.length, 0);
});

test('unknown role is refused and apply writes nothing', async () => {
  const seed = sampleSeed();
  seed.users.push({ uid: 'u-9', role: 'teacher', enabled: 1 });
  const client = new FakeSqlClient(seed);
  await assert.rejects(
    runBackfill(client, { apply: true, batchSize: 2 }),
    (error: unknown) => isMergeError(error) && error.code === 'unknown_role',
  );
  assert.equal(client.writes.length, 0);
  assert.equal(client.attempts.length, 0);
  assert.equal(client.users.filter((row) => row.role === 'parent').length, 1);
});

test('missing merge column fails the schema check', async () => {
  const client = new FakeSqlClient(sampleSeed());
  client.schema.attempts = client.schema.attempts.filter((name) => name !== 'legacy_practice_attempt_id');
  await assert.rejects(
    runBackfill(client, { apply: true }),
    (error: unknown) => isMergeError(error) && error.code === 'missing_schema',
  );
  assert.equal(client.writes.length, 0);
});

test('after apply the old table still exists with all its columns and rows', async () => {
  const client = new FakeSqlClient(sampleSeed());
  const legacyColumnsBefore = [...(client.schema.practice_attempts ?? [])];
  const legacyRowsBefore = structuredClone(client.practiceAttempts);
  await runBackfill(client, { apply: true, batchSize: 2, runId: 'run-1' });
  assert.deepEqual([...(client.schema.practice_attempts ?? [])], LEGACY_COLUMNS);
  assert.deepEqual([...(client.schema.practice_attempts ?? [])], legacyColumnsBefore);
  assert.deepEqual(client.practiceAttempts, legacyRowsBefore);
  assert.equal(client.schema.attempts?.includes('legacy_practice_attempt_id'), true);
});
