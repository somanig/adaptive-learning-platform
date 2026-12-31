import test from 'node:test';
import assert from 'node:assert/strict';
import type { MisconceptionEvent, PracticeAttempt, PracticeSession } from '../../../practice/ports';
import { TursoPracticeStore } from '../practice';
import { FakeSqlClient, executeCount, queryRows } from './fakeSqlClient';

function makeSession(overrides: Partial<PracticeSession> = {}): PracticeSession {
  return {
    id: 'session-sample',
    learnerId: 'learner-sample',
    kind: 'practice',
    objectiveId: 'objective-sample',
    startedAt: '2026-12-31T09:00:00.000Z',
    endedAt: null,
    ...overrides,
  };
}

function makeAttempt(overrides: Partial<PracticeAttempt> = {}): PracticeAttempt {
  return {
    id: 'attempt-sample',
    sessionId: 'session-sample',
    learnerId: 'learner-sample',
    itemId: 'item-sample',
    generatedItemId: null,
    response: '7',
    correct: true,
    outcome: 'correct',
    timeMs: 1500,
    hintsUsed: 1,
    misconceptionCode: null,
    at: '2026-12-31T09:01:00.000Z',
    ...overrides,
  };
}

function makeEvent(overrides: Partial<MisconceptionEvent> = {}): MisconceptionEvent {
  return {
    id: 'event-sample',
    learnerId: 'learner-sample',
    objectiveId: 'objective-sample',
    code: 'place_value',
    attemptId: 'attempt-sample',
    at: '2026-12-31T09:01:00.000Z',
    ...overrides,
  };
}

test('inserts a session with bound parameters and reads it back by id', async () => {
  const row = {
    id: 'session-sample',
    learner_id: 'learner-sample',
    kind: 'practice',
    objective_id: 'objective-sample',
    started_at: '2026-12-31T09:00:00.000Z',
    ended_at: null,
  };
  const client = new FakeSqlClient()
    .onExecute(/^INSERT INTO sessions/, () => executeCount(1))
    .onQuery(/FROM sessions WHERE id = \?/, () => queryRows(row));
  const store = new TursoPracticeStore(client);
  const session = makeSession();

  await store.createSession(session);
  const loaded = await store.getSession('session-sample');

  const insert = client.calls[0];
  assert.ok(insert);
  assert.equal(
    insert.sql,
    'INSERT INTO sessions (id, learner_id, kind, objective_id, started_at, ended_at)\n       VALUES (?, ?, ?, ?, ?, ?)',
  );
  assert.deepEqual(insert.params, [
    'session-sample',
    'learner-sample',
    'practice',
    'objective-sample',
    '2026-12-31T09:00:00.000Z',
    null,
  ]);
  assert.equal(insert.sql.includes('learner-sample'), false);
  assert.deepEqual(loaded, makeSession());
  assert.deepEqual(client.calls[1]?.params, ['session-sample']);
});

test('finishSession updates once and keeps the first end time', async () => {
  const client = new FakeSqlClient()
    .onExecute(/UPDATE sessions SET ended_at = \? WHERE id = \? AND ended_at IS NULL/, () => executeCount(1))
    .onQuery(/FROM sessions WHERE id = \?/, () =>
      queryRows({
        id: 'session-sample',
        learner_id: 'learner-sample',
        kind: 'check',
        objective_id: 'objective-sample',
        started_at: '2026-12-31T09:00:00.000Z',
        ended_at: '2026-12-31T09:10:00.000Z',
      }));
  const store = new TursoPracticeStore(client);

  const finished = await store.finishSession('session-sample', '2026-12-31T09:10:00.000Z');

  const update = client.calls[0];
  assert.ok(update);
  assert.equal(
    update.sql,
    'UPDATE sessions SET ended_at = ? WHERE id = ? AND ended_at IS NULL',
  );
  assert.deepEqual(update.params, ['2026-12-31T09:10:00.000Z', 'session-sample']);
  assert.equal(finished?.endedAt, '2026-12-31T09:10:00.000Z');
});

test('learner reads stay scoped to the caller learner id', async () => {
  const client = new FakeSqlClient()
    .onQuery(/FROM sessions WHERE learner_id = \?/, () =>
      queryRows({
        id: 'session-sample',
        learner_id: 'learner-sample',
        kind: 'practice',
        objective_id: 'objective-sample',
        started_at: '2026-12-31T09:00:00.000Z',
        ended_at: null,
      }))
    .onQuery(/FROM attempts WHERE learner_id = \?/, () =>
      queryRows({
        id: 'attempt-sample',
        session_id: 'session-sample',
        learner_id: 'learner-sample',
        item_id: 'item-sample',
        generated_item_id: null,
        response: '7',
        correct: 1,
        time_ms: 1500,
        hints_used: 1,
        misconception_code: null,
        at: '2026-12-31T09:01:00.000Z',
      }))
    .onQuery(/FROM misconception_events WHERE learner_id = \?/, () =>
      queryRows({
        id: 'event-sample',
        learner_id: 'learner-sample',
        objective_id: 'objective-sample',
        code: 'place_value',
        attempt_id: 'attempt-sample',
        at: '2026-12-31T09:01:00.000Z',
      }));
  const store = new TursoPracticeStore(client);

  const sessions = await store.listSessionsByLearner('learner-sample');
  const attempts = await store.listAttemptsByLearner('learner-sample');
  const events = await store.listMisconceptionEventsByLearner('learner-sample');

  assert.equal(sessions.length, 1);
  assert.equal(attempts.length, 1);
  assert.equal(events.length, 1);
  assert.equal(client.calls.length, 3);
  for (const call of client.calls) {
    assert.ok(call.sql.includes('WHERE learner_id = ?'));
    assert.equal(call.sql.includes('learner-sample'), false);
    assert.deepEqual(call.params, ['learner-sample']);
  }
});

test('a duplicate attempt id is counted once through the conflict guard', async () => {
  const seen = new Set<string>();
  const client = new FakeSqlClient().onExecute(/^INSERT INTO attempts/, (params) => {
    const id = String(params[0]);
    if (seen.has(id)) return executeCount(0);
    seen.add(id);
    return executeCount(1);
  });
  const store = new TursoPracticeStore(client);
  const attempt = makeAttempt();

  const first = await store.createAttemptIfAbsent(attempt);
  const second = await store.createAttemptIfAbsent(attempt);

  assert.equal(first, true);
  assert.equal(second, false);
  assert.equal(client.calls.length, 2);
  for (const call of client.calls) {
    assert.ok(call.sql.includes('ON CONFLICT(id) DO NOTHING'));
    assert.equal(call.sql.includes('attempt-sample'), false);
    assert.deepEqual(call.params, [
      'attempt-sample',
      'session-sample',
      'learner-sample',
      'item-sample',
      null,
      '7',
      1,
      1500,
      1,
      null,
      '2026-12-31T09:01:00.000Z',
    ]);
  }
});

test('reads an attempt by id and maps its stored fields', async () => {
  const client = new FakeSqlClient().onQuery(/FROM attempts WHERE id = \?/, () =>
    queryRows({
      id: 'attempt-sample',
      session_id: 'session-sample',
      learner_id: 'learner-sample',
      item_id: null,
      generated_item_id: 'generated-sample',
      response: '9',
      correct: 0,
      time_ms: 2200,
      hints_used: 0,
      misconception_code: 'place_value',
      at: '2026-12-31T09:02:00.000Z',
    }));
  const store = new TursoPracticeStore(client);

  const attempt = await store.getAttempt('attempt-sample');

  assert.deepEqual(attempt, {
    id: 'attempt-sample',
    sessionId: 'session-sample',
    learnerId: 'learner-sample',
    itemId: null,
    generatedItemId: 'generated-sample',
    response: '9',
    correct: false,
    outcome: 'incorrect',
    timeMs: 2200,
    hintsUsed: 0,
    misconceptionCode: 'place_value',
    at: '2026-12-31T09:02:00.000Z',
  });
  assert.deepEqual(client.calls[0]?.params, ['attempt-sample']);
});

test('saves misconception events once with bound parameters', async () => {
  const client = new FakeSqlClient().onExecute(/^INSERT INTO misconception_events/, () => executeCount(1));
  const store = new TursoPracticeStore(client);
  const event = makeEvent();

  await store.saveMisconceptionEvent(event);
  await store.saveMisconceptionEvent(event);

  assert.equal(client.calls.length, 2);
  for (const call of client.calls) {
    assert.ok(call.sql.includes('ON CONFLICT DO NOTHING'));
    assert.equal(call.sql.includes('event-sample'), false);
    assert.deepEqual(call.params, [
      'event-sample',
      'learner-sample',
      'objective-sample',
      'place_value',
      'attempt-sample',
      '2026-12-31T09:01:00.000Z',
    ]);
  }
});
