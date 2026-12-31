import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryPracticeStore } from '../memory';
import type { MisconceptionEvent, PracticeAttempt, PracticeSession } from '../ports';

function session(id: string, learnerId: string): PracticeSession {
  return { id, learnerId, kind: 'practice', objectiveId: 'objective-one',
    startedAt: '2026-12-31T00:00:00.000Z', endedAt: null };
}
function attempt(id: string, sessionId: string, learnerId: string): PracticeAttempt {
  return { id, sessionId, learnerId, itemId: 'item-one', generatedItemId: null,
    response: '4', correct: true, outcome: 'correct', timeMs: 1200, hintsUsed: 0,
    misconceptionCode: null, at: '2026-12-31T00:01:00.000Z' };
}
function event(id: string, learnerId: string): MisconceptionEvent {
  return { id, learnerId, objectiveId: 'objective-one', code: 'place_value',
    attemptId: 'attempt-one', at: '2026-12-31T00:01:00.000Z' };
}

test('creates and retrieves sessions without leaking mutable store references', async () => {
  const store = new MemoryPracticeStore();
  const input = session('session-one', 'learner-one');
  await store.createSession(input);
  input.endedAt = '2026-12-31T00:10:00.000Z';
  const loaded = await store.getSession('session-one');
  assert.equal(loaded?.endedAt, null);
  if (loaded) loaded.endedAt = '2026-12-31T00:20:00.000Z';
  assert.equal((await store.getSession('session-one'))?.endedAt, null);
});
test('rejects duplicate session ids rather than overwriting the original learner', async () => {
  const store = new MemoryPracticeStore();
  await store.createSession(session('session-one', 'learner-one'));
  await assert.rejects(() => store.createSession(session('session-one', 'learner-two')));
  assert.equal((await store.getSession('session-one'))?.learnerId, 'learner-one');
});
test('returns sessions in deterministic order and scopes them to one learner', async () => {
  const store = new MemoryPracticeStore();
  await store.createSession(session('session-b', 'learner-one'));
  await store.createSession(session('session-a', 'learner-one'));
  await store.createSession(session('session-c', 'learner-two'));
  assert.deepEqual((await store.listSessionsByLearner('learner-one')).map((x) => x.id), ['session-b', 'session-a']);
  assert.deepEqual((await store.listSessionsByLearner('learner-two')).map((x) => x.id), ['session-c']);
});
test('finishes a session once and returns null for an unknown id', async () => {
  const store = new MemoryPracticeStore();
  assert.equal(await store.finishSession('missing', '2026-12-31T01:00:00.000Z'), null);
  await store.createSession(session('session-one', 'learner-one'));
  await store.finishSession('session-one', '2026-12-31T01:00:00.000Z');
  await store.finishSession('session-one', '2026-12-31T02:00:00.000Z');
  assert.equal((await store.getSession('session-one'))?.endedAt, '2026-12-31T01:00:00.000Z');
});
test('createAttemptIfAbsent is idempotent and returns defensive copies', async () => {
  const store = new MemoryPracticeStore();
  await store.createSession(session('session-one', 'learner-one'));
  const input = attempt('attempt-one', 'session-one', 'learner-one');
  assert.equal(await store.createAttemptIfAbsent(input), true);
  input.response = 'changed';
  assert.equal(await store.createAttemptIfAbsent(attempt('attempt-one', 'session-one', 'learner-one')), false);
  const loaded = await store.getAttempt('attempt-one');
  assert.equal(loaded?.response, '4');
  if (loaded) loaded.response = 'mutated';
  assert.equal((await store.getAttempt('attempt-one'))?.response, '4');
});
test('attempt lists are learner scoped and stable', async () => {
  const store = new MemoryPracticeStore();
  await store.createSession(session('session-one', 'learner-one'));
  await store.createSession(session('session-two', 'learner-two'));
  await store.createAttemptIfAbsent(attempt('attempt-b', 'session-one', 'learner-one'));
  await store.createAttemptIfAbsent(attempt('attempt-a', 'session-one', 'learner-one'));
  await store.createAttemptIfAbsent(attempt('attempt-c', 'session-two', 'learner-two'));
  assert.deepEqual((await store.listAttemptsByLearner('learner-one')).map((x) => x.id), ['attempt-b', 'attempt-a']);
  assert.deepEqual((await store.listAttemptsByLearner('learner-two')).map((x) => x.id), ['attempt-c']);
});
test('concurrent duplicate insertions have exactly one winner', async () => {
  const store = new MemoryPracticeStore();
  await store.createSession(session('session-one', 'learner-one'));
  const outcomes = await Promise.all(Array.from({ length: 20 }, () =>
    store.createAttemptIfAbsent(attempt('attempt-one', 'session-one', 'learner-one'))));
  assert.equal(outcomes.filter(Boolean).length, 1);
});
test('misconception events are idempotent and learner scoped', async () => {
  const store = new MemoryPracticeStore();
  await store.saveMisconceptionEvent(event('event-one', 'learner-one'));
  await store.saveMisconceptionEvent(event('event-one', 'learner-one'));
  await store.saveMisconceptionEvent(event('event-two', 'learner-two'));
  assert.deepEqual((await store.listMisconceptionEventsByLearner('learner-one')).map((x) => x.id), ['event-one']);
  assert.deepEqual((await store.listMisconceptionEventsByLearner('learner-two')).map((x) => x.id), ['event-two']);
});
