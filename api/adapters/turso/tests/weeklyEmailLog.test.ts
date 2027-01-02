import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { parentRefFor, weeklyEmailKey } from '../../../guardian/weeklyParentEmailSend';
import { TursoWeeklyEmailLog } from '../weeklyEmailLog';
import { openTestDatabase, type TestDatabase } from './tursoTestDb';

let db: TestDatabase;
let log: TursoWeeklyEmailLog;

before(async () => {
  db = await openTestDatabase();
  log = new TursoWeeklyEmailLog(db.sql);
});

after(() => db.close());

test('weekly email log: a week is unsent until it is recorded', async () => {
  const ref = await parentRefFor('parent-one@example.test');
  const key = weeklyEmailKey('learner-synthetic-1', ref, '2026-01-05');

  assert.equal(await log.hasSent(key), false);
  await log.record(key, '2026-01-05T01:00:00.000Z');
  assert.equal(await log.hasSent(key), true);
});

test('weekly email log: the same week for the same parent cannot be recorded twice', async () => {
  const ref = await parentRefFor('parent-two@example.test');
  const key = weeklyEmailKey('learner-synthetic-1', ref, '2026-01-05');

  await log.record(key, '2026-01-05T01:00:00.000Z');
  await assert.rejects(log.record(key, '2026-01-05T02:00:00.000Z'));
});

test('weekly email log: a second parent of the same child is a separate row', async () => {
  const first = weeklyEmailKey('learner-synthetic-2', await parentRefFor('parent-a@example.test'), '2026-01-05');
  const second = weeklyEmailKey('learner-synthetic-2', await parentRefFor('parent-b@example.test'), '2026-01-05');

  await log.record(first, '2026-01-05T01:00:00.000Z');
  assert.equal(await log.hasSent(first), true);
  assert.equal(await log.hasSent(second), false);
});

test('weekly email log: the next week is unsent again', async () => {
  const ref = await parentRefFor('parent-three@example.test');
  const week1 = weeklyEmailKey('learner-synthetic-3', ref, '2026-01-05');
  const week2 = weeklyEmailKey('learner-synthetic-3', ref, '2026-01-12');

  await log.record(week1, '2026-01-05T01:00:00.000Z');
  assert.equal(await log.hasSent(week2), false);
});

test('weekly email log: the address itself is never stored', async () => {
  const ref = await parentRefFor('parent-four@example.test');
  await log.record(weeklyEmailKey('learner-synthetic-4', ref, '2026-01-05'), '2026-01-05T01:00:00.000Z');

  const rows = await db.sql.query('SELECT learner_id, parent_ref, week_of, sent_at FROM weekly_parent_emails');
  const text = JSON.stringify(rows.rows);
  assert.equal(text.includes('parent-four@example.test'), false);
  assert.equal(text.includes(ref), true);
});

test('weekly email log: a malformed key is refused before any SQL runs', async () => {
  await assert.rejects(log.hasSent('learner-only'), /learner, parent reference and week/);
  await assert.rejects(log.record('learner:ref', '2026-01-05T01:00:00.000Z'), /learner, parent reference and week/);
});
