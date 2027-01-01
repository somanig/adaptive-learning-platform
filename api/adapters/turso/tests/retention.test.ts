import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { TursoRetentionStore } from '../retention';
import { openTestDatabase, type TestDatabase } from './tursoTestDb';

// Real database tests for the retention statements. Times are made up. Every
// timestamp here is synthetic.

let db: TestDatabase;
let store: TursoRetentionStore;

const CUTOFF = '2026-03-01T00:00:00.000Z';
const OLD = '2024-06-01T00:00:00.000Z';
const RECENT = '2027-02-28T00:00:00.000Z';

async function attempt(id: string, sessionId: string, at: string, response: string): Promise<void> {
  await db.sql.execute(
    `INSERT INTO attempts
       (id, session_id, learner_id, item_id, generated_item_id, response, correct, time_ms,
        hints_used, misconception_code, practice_method, at)
     VALUES (?, ?, 'learner-synthetic', ?, NULL, ?, 1, 1200, 0, NULL, 'guided', ?)`,
    [id, sessionId, 'item-' + id, response, at],
  );
}

before(async () => {
  db = await openTestDatabase();
  store = new TursoRetentionStore(db.sql);
  await db.sql.execute(
    `INSERT INTO sessions (id, learner_id, kind, objective_id, started_at, ended_at)
     VALUES ('session-empty-old', 'learner-synthetic', 'practice', 'objective-one', ?, NULL)`,
    [OLD],
  );
  await db.sql.execute(
    `INSERT INTO sessions (id, learner_id, kind, objective_id, started_at, ended_at)
     VALUES ('session-live', 'learner-synthetic', 'practice', 'objective-two', ?, NULL)`,
    [OLD],
  );
  await attempt('attempt-old', 'session-live', OLD, 'synthetic answer old');
  await attempt('attempt-old-with-note', 'session-live', OLD, 'synthetic answer note');
  await attempt('attempt-new', 'session-live', RECENT, 'synthetic answer new');
  await db.sql.execute(
    `INSERT INTO misconception_events (id, learner_id, objective_id, code, attempt_id, at)
     VALUES ('note-recent', 'learner-synthetic', 'objective-two', 'carry-error', 'attempt-old-with-note', ?)`,
    [RECENT],
  );
  await db.sql.execute(
    `INSERT INTO mastery
       (learner_id, objective_id, state, evidence_count, last_seen, next_review_at, strength, progress_json)
     VALUES ('learner-synthetic', 'objective-old', 'secure', 2, ?, NULL, 0.6, '{}')`,
    [OLD],
  );
  await db.sql.execute(
    `INSERT INTO mastery
       (learner_id, objective_id, state, evidence_count, last_seen, next_review_at, strength, progress_json)
     VALUES ('learner-synthetic', 'objective-new', 'learning', 1, ?, NULL, 0.3, '{}')`,
    [RECENT],
  );
  await db.sql.execute(
    `INSERT INTO mastery_applied_attempts (learner_id, attempt_id, applied_at)
     VALUES ('learner-synthetic', 'attempt-old', ?)`,
    [OLD],
  );
  await db.sql.execute(
    `INSERT INTO mastery_applied_attempts (learner_id, attempt_id, applied_at)
     VALUES ('learner-synthetic', 'attempt-new', ?)`,
    [RECENT],
  );
  await db.sql.execute(
    `INSERT INTO audit_log (id, actor, action, target, at) VALUES ('audit-request-old', NULL, 'api.request', 'health', ?)`,
    [OLD],
  );
  await db.sql.execute(
    `INSERT INTO audit_log (id, actor, action, target, at) VALUES ('audit-request-new', NULL, 'api.request', 'health', ?)`,
    [RECENT],
  );
  await db.sql.execute(
    `INSERT INTO audit_log (id, actor, action, target, at)
     VALUES ('audit-decision-old', 'guardian-synthetic', 'guardian.data_deleted', NULL, ?)`,
    [OLD],
  );
  await db.sql.execute(
    `INSERT INTO restore_points (id, database_name, created_at)
     VALUES ('restore-older', 'synthetic-db', '2027-02-20T00:00:00.000Z')`,
  );
  await db.sql.execute(
    `INSERT INTO restore_points (id, database_name, created_at)
     VALUES ('restore-newer', 'synthetic-db', '2027-03-01T00:30:00.000Z')`,
  );
});

after(() => db.close());

async function countRows(table: string): Promise<number> {
  const result = await db.sql.query(`SELECT COUNT(*) AS n FROM ${table}`);
  return Number(result.rows[0]?.n ?? 0);
}

test('a dry run counts the old answers and changes nothing', async () => {
  const counted = await store.expire('attempt_answers', CUTOFF, 100, true);
  assert.equal(counted, 2);
  const row = await db.sql.query("SELECT response FROM attempts WHERE id = 'attempt-old'");
  assert.equal(row.rows[0]?.response, 'synthetic answer old');
});

test('the row cap limits how many rows one call reports', async () => {
  assert.equal(await store.expire('attempt_answers', CUTOFF, 1, true), 1);
  assert.equal(await store.expire('mastery_evidence', CUTOFF, 100, true), 1);
});

test('an applied run clears the saved answer and keeps the attempt', async () => {
  const changed = await store.expire('attempt_answers', CUTOFF, 100, false);
  assert.equal(changed, 2);
  assert.equal(await countRows('attempts'), 3);
  const cleared = await db.sql.query("SELECT response FROM attempts WHERE id = 'attempt-old'");
  assert.equal(cleared.rows[0]?.response, '');
  const kept = await db.sql.query("SELECT response FROM attempts WHERE id = 'attempt-new'");
  assert.equal(kept.rows[0]?.response, 'synthetic answer new');
  // Nothing is left to clear a second time.
  assert.equal(await store.expire('attempt_answers', CUTOFF, 100, false), 0);
});

test('an old attempt whose mistake note is recent is kept', async () => {
  const deleted = await store.expire('practice_attempts', CUTOFF, 100, false);
  assert.equal(deleted, 1);
  const ids = await db.sql.query('SELECT id FROM attempts ORDER BY id');
  assert.deepEqual(ids.rows.map((row) => row.id), ['attempt-new', 'attempt-old-with-note']);
});

test('an old session with attempts inside it is kept, an empty one is deleted', async () => {
  const deleted = await store.expire('practice_sessions', CUTOFF, 100, false);
  assert.equal(deleted, 1);
  const ids = await db.sql.query('SELECT id FROM sessions ORDER BY id');
  assert.deepEqual(ids.rows.map((row) => row.id), ['session-live']);
});

test('old mastery evidence and its applied list are deleted, recent ones kept', async () => {
  assert.equal(await store.expire('mastery_evidence', CUTOFF, 100, false), 1);
  assert.equal(await store.expire('mastery_ledger', CUTOFF, 100, false), 1);
  const mastery = await db.sql.query('SELECT objective_id FROM mastery');
  assert.deepEqual(mastery.rows.map((row) => row.objective_id), ['objective-new']);
  const ledger = await db.sql.query('SELECT attempt_id FROM mastery_applied_attempts');
  assert.deepEqual(ledger.rows.map((row) => row.attempt_id), ['attempt-new']);
});

test('only routine request audit lines expire; decision lines stay', async () => {
  const deleted = await store.expire('request_audit_lines', CUTOFF, 100, false);
  assert.equal(deleted, 1);
  const ids = await db.sql.query('SELECT id FROM audit_log ORDER BY id');
  assert.deepEqual(ids.rows.map((row) => row.id), ['audit-decision-old', 'audit-request-new']);
});

test('saved mistake notes expire on their own date', async () => {
  const noteCutoff = '2027-03-01T00:00:00.000Z';
  assert.equal(await store.expire('misconception_notes', noteCutoff, 100, false), 1);
  assert.equal(await countRows('misconception_events'), 0);
});

test('the newest restore point is read back', async () => {
  const point = await store.latestRestorePoint();
  assert.deepEqual(point, { id: 'restore-newer', createdAt: '2027-03-01T00:30:00.000Z' });
});

test('no restore point rows reads as null', async () => {
  await db.sql.execute('DELETE FROM restore_points');
  assert.equal(await store.latestRestorePoint(), null);
});
