import test from 'node:test';
import assert from 'node:assert/strict';
import { runAttemptMerge } from '../attempts';
import { isMergeError } from '../errors';
import { FakeSqlClient, makeLegacyAttempt } from './fakeSqlClient';

function seedRows(count: number): ReturnType<typeof makeLegacyAttempt>[] {
  return Array.from({ length: count }, (_, i) =>
    makeLegacyAttempt(`a-${String(i + 1).padStart(3, '0')}`, `u-${(i % 2) + 1}`, {
      outcome: i % 3 === 0 ? 'incorrect' : i % 3 === 1 ? 'correct' : 'skipped',
      answer_text: i % 3 === 2 ? null : 'sample answer',
    }),
  );
}

test('dry run reports rows to copy and writes nothing', async () => {
  const client = new FakeSqlClient({ legacyAttempts: seedRows(5) });
  const report = await runAttemptMerge(client, { apply: false, batchSize: 2 });
  assert.equal(report.apply, false);
  assert.equal(report.legacyTotalBefore, 5);
  assert.equal(report.alreadyCopiedBefore, 0);
  assert.equal(report.copiedNow, 5);
  assert.equal(report.copiedAfter, 0);
  assert.equal(report.batches, 3);
  assert.equal(client.writes.length, 0);
  assert.equal(client.attempts.length, 0);
  assert.equal(client.sessions.length, 0);
});

test('apply copies legacy rows in batches with real column mapping', async () => {
  const client = new FakeSqlClient({ legacyAttempts: seedRows(5) });
  const report = await runAttemptMerge(client, { apply: true, batchSize: 2 });
  assert.equal(report.copiedNow, 5);
  assert.equal(report.copiedAfter, 5);
  assert.equal(report.batches, 3);
  assert.equal(client.attempts.length, 5);
  assert.equal(client.sessions.length, 5);

  const first = client.attempts.find((row) => row.id === 'a-001')!;
  assert.equal(first.learner_id, 'u-1');
  assert.equal(first.session_id, 'legacy-practice-session-a-001');
  assert.equal(first.item_id, null);
  assert.equal(first.generated_item_id, 'legacy-a-001');
  assert.equal(first.response, 'sample answer');
  assert.equal(first.correct, 0);
  assert.equal(first.at, '2026-01-01T00:00:00.000Z');
  assert.equal(first.legacy_source, 'medhora_practice_attempts');
  assert.equal(first.legacy_practice_attempt_id, 'a-001');
  assert.equal(first.legacy_difficulty, 'easy');
  assert.equal(first.legacy_curriculum_id, 'obj-sample-1');

  const skipped = client.attempts.find((row) => row.id === 'a-003')!;
  assert.equal(skipped.response, '');
  assert.equal(skipped.correct, 0);

  const session = client.sessions.find((row) => row.id === 'legacy-practice-session-a-001')!;
  assert.equal(session.kind, 'practice');
  assert.equal(session.learner_id, 'u-1');
  assert.equal(session.objective_id, 'obj-sample-1');
  assert.equal(session.started_at, '2026-01-01T00:00:00.000Z');
  assert.equal(session.ended_at, '2026-01-01T00:00:00.000Z');
});

test('rerun copies nothing and keeps the same rows', async () => {
  const client = new FakeSqlClient({ legacyAttempts: seedRows(5) });
  await runAttemptMerge(client, { apply: true, batchSize: 2 });
  const writesAfterFirst = client.writes.length;
  const report = await runAttemptMerge(client, { apply: true, batchSize: 2 });
  assert.equal(report.alreadyCopiedBefore, 5);
  assert.equal(report.toCopyBefore, 0);
  assert.equal(report.copiedNow, 0);
  assert.equal(report.batches, 0);
  assert.equal(report.copiedAfter, 5);
  assert.equal(client.writes.length, writesAfterFirst);
  assert.equal(client.attempts.length, 5);
  assert.equal(client.sessions.length, 5);
});

test('count mismatch fails the run', async () => {
  const client = new FakeSqlClient({ legacyAttempts: seedRows(3) });
  client.dropAttemptInserts = true;
  await assert.rejects(
    runAttemptMerge(client, { apply: true, batchSize: 2 }),
    (error: unknown) => isMergeError(error) && error.code === 'count_mismatch',
  );
});

test('unknown legacy outcome is refused before it is copied', async () => {
  const client = new FakeSqlClient({
    legacyAttempts: [makeLegacyAttempt('a-001', 'u-1', { outcome: 'unknown-value' })],
  });
  await assert.rejects(
    runAttemptMerge(client, { apply: true, batchSize: 10 }),
    (error: unknown) => isMergeError(error) && error.code === 'invalid_legacy_row',
  );
  assert.equal(client.attempts.length, 0);
});

test('invalid batch size is refused', async () => {
  const client = new FakeSqlClient({ legacyAttempts: seedRows(1) });
  await assert.rejects(
    runAttemptMerge(client, { apply: false, batchSize: 0 }),
    (error: unknown) => isMergeError(error) && error.code === 'invalid_input',
  );
});
