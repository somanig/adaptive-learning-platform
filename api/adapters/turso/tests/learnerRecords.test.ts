import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { TursoLearnerRecords } from '../learnerRecords';
import { openTestDatabase, type TestDatabase } from './tursoTestDb';

let db: TestDatabase;
let records: TursoLearnerRecords;

const LEARNER_ONE = 'learner-synthetic-one';
const LEARNER_TWO = 'learner-synthetic-two';

async function seedLearner(learnerId: string, tag: string): Promise<void> {
  await db.sql.execute('INSERT INTO profiles (id, role) VALUES (?, ?)', [learnerId, 'student']);
  await db.sql.execute(
    `INSERT INTO sessions (id, learner_id, kind, objective_id, started_at, ended_at)
     VALUES (?, ?, 'practice', ?, ?, NULL)`,
    ['session-' + tag, learnerId, 'objective-' + tag, '2026-12-31T01:00:00.000Z'],
  );
  await db.sql.execute(
    `INSERT INTO attempts
       (id, session_id, learner_id, item_id, generated_item_id, response, correct, time_ms,
        hints_used, misconception_code, practice_method, at)
     VALUES (?, ?, ?, NULL, ?, ?, 1, 1500, 2, NULL, 'guided', ?)`,
    ['attempt-' + tag, 'session-' + tag, learnerId, 'generated-' + tag, 'synthetic-response-' + tag,
      '2026-12-31T01:01:00.000Z'],
  );
  await db.sql.execute(
    `INSERT INTO misconception_events (id, learner_id, objective_id, code, attempt_id, at)
     VALUES (?, ?, ?, 'carry-error', ?, ?)`,
    ['misconception-' + tag, learnerId, 'objective-' + tag, 'attempt-' + tag, '2026-12-31T01:02:00.000Z'],
  );
  await db.sql.execute(
    `INSERT INTO mastery
       (learner_id, objective_id, state, evidence_count, last_seen, next_review_at, strength, progress_json)
     VALUES (?, ?, 'secure', 3, ?, NULL, 0.75, '{"streak":3}')`,
    [learnerId, 'objective-' + tag, '2026-12-31T01:03:00.000Z'],
  );
  await db.sql.execute(
    `INSERT INTO mastery_applied_attempts (learner_id, attempt_id, applied_at)
     VALUES (?, ?, ?)`,
    [learnerId, 'attempt-' + tag, '2026-12-31T01:04:00.000Z'],
  );
}

before(async () => {
  db = await openTestDatabase();
  records = new TursoLearnerRecords(db.sql);
  await seedLearner(LEARNER_ONE, 'one');
  await seedLearner(LEARNER_TWO, 'two');
});

after(() => db.close());

test('reads the identity row for one learner only', async () => {
  const row = await records.getIdentityRow(LEARNER_ONE);
  assert.deepEqual(row, {
    id: LEARNER_ONE,
    role: 'student',
    createdAt: row?.createdAt,
  });
  assert.equal(typeof row?.createdAt, 'string');
  assert.equal(await records.getIdentityRow('learner-synthetic-missing'), null);
});

test('reads practice evidence scoped by learner', async () => {
  const sessions = await records.listSessions(LEARNER_ONE);
  assert.deepEqual(sessions.map((row) => row.id), ['session-one']);
  assert.equal(sessions[0]?.kind, 'practice');
  assert.equal(sessions[0]?.endedAt, null);

  const attempts = await records.listPracticeAttempts(LEARNER_ONE);
  assert.deepEqual(attempts.map((row) => row.id), ['attempt-one']);
  assert.equal(attempts[0]?.correct, true);
  assert.equal(attempts[0]?.timeMs, 1500);
  assert.equal(attempts[0]?.hintsUsed, 2);
  assert.equal(attempts[0]?.practiceMethod, 'guided');
  assert.equal(attempts[0]?.generatedItemId, 'generated-one');
  assert.equal(attempts[0]?.itemId, null);

  const events = await records.listMisconceptionEvents(LEARNER_ONE);
  assert.deepEqual(events.map((row) => row.id), ['misconception-one']);
  assert.equal(events[0]?.code, 'carry-error');
});

test('reads learning evidence scoped by learner', async () => {
  const mastery = await records.listMastery(LEARNER_ONE);
  assert.deepEqual(mastery.map((row) => row.objectiveId), ['objective-one']);
  assert.equal(mastery[0]?.state, 'secure');
  assert.equal(mastery[0]?.evidenceCount, 3);
  assert.equal(mastery[0]?.strength, 0.75);
  assert.equal(mastery[0]?.nextReviewAt, null);
  assert.equal(mastery[0]?.progressJson, '{"streak":3}');

  const ledger = await records.listMasteryAppliedAttempts(LEARNER_ONE);
  assert.deepEqual(ledger.map((row) => row.attemptId), ['attempt-one']);
});

test('a crafted learner id cannot widen a read or a delete', async () => {
  const crafted = LEARNER_ONE + "' OR '1'='1";
  assert.deepEqual(await records.listSessions(crafted), []);
  assert.deepEqual(await records.listMastery(crafted), []);
  assert.equal(await records.deleteSessions(crafted), 0);
  assert.equal(await records.deleteIdentityRow(crafted), 0);
  // Both learners keep every row.
  assert.equal((await records.listSessions(LEARNER_ONE)).length, 1);
  assert.equal((await records.listSessions(LEARNER_TWO)).length, 1);
});

test('deletes every store for one learner and leaves the other learner intact', async () => {
  assert.equal(await records.deleteMisconceptionEvents(LEARNER_ONE), 1);
  assert.equal(await records.deletePracticeAttempts(LEARNER_ONE), 1);
  assert.equal(await records.deleteSessions(LEARNER_ONE), 1);
  assert.equal(await records.deleteMasteryAppliedAttempts(LEARNER_ONE), 1);
  assert.equal(await records.deleteMastery(LEARNER_ONE), 1);
  assert.equal(await records.deleteIdentityRow(LEARNER_ONE), 1);

  assert.equal(await records.getIdentityRow(LEARNER_ONE), null);
  assert.deepEqual(await records.listSessions(LEARNER_ONE), []);
  assert.deepEqual(await records.listPracticeAttempts(LEARNER_ONE), []);
  assert.deepEqual(await records.listMisconceptionEvents(LEARNER_ONE), []);
  assert.deepEqual(await records.listMastery(LEARNER_ONE), []);
  assert.deepEqual(await records.listMasteryAppliedAttempts(LEARNER_ONE), []);

  assert.equal((await records.listSessions(LEARNER_TWO)).length, 1);
  assert.equal((await records.listPracticeAttempts(LEARNER_TWO)).length, 1);
  assert.equal((await records.listMisconceptionEvents(LEARNER_TWO)).length, 1);
  assert.equal((await records.listMastery(LEARNER_TWO)).length, 1);
  assert.equal((await records.listMasteryAppliedAttempts(LEARNER_TWO)).length, 1);
  assert.equal((await records.getIdentityRow(LEARNER_TWO))?.id, LEARNER_TWO);

  // A repeat delete removes nothing.
  assert.equal(await records.deleteSessions(LEARNER_ONE), 0);
  assert.equal(await records.deleteMastery(LEARNER_ONE), 0);
  assert.equal(await records.deleteIdentityRow(LEARNER_ONE), 0);
});
