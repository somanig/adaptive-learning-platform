import assert from 'node:assert/strict';
import test from 'node:test';
import { recordAttempt } from '../attempts';
import { defaultAnswerChecker } from '../answerChecker';
import { MemoryPracticeStore } from '../memory';
import { finishSession, startSession } from '../sessions';

async function setup() {
  const store = new MemoryPracticeStore();
  await startSession(store, { id: 'session-sample', learnerId: 'learner-sample', kind: 'practice', objectiveId: 'objective-sample' });
  return store;
}
test('saves an attempt once with its result, time and hints', async () => {
  const store = await setup();
  const input = { attemptId: 'attempt-sample', sessionId: 'session-sample', learnerId: 'learner-sample', itemId: 'item-sample', objectiveId: 'objective-sample',
    question: { text: '1/2 + 1/2', answer: '1', format: 'numeric' as const, steps: ['Add the fractions.'] }, response: '1',
    timeMs: 18500, hintsUsed: 2, practiceMethod: 'visual' as const, at: '2026-12-31T10:02:00.000Z' };
  const first = await recordAttempt(store, defaultAnswerChecker, input);
  const duplicate = await recordAttempt(store, defaultAnswerChecker, input);
  assert.equal(first.outcome, 'correct'); assert.equal(first.duplicate, false);
  assert.equal(first.attempt.timeMs, 18500); assert.equal(first.attempt.hintsUsed, 2);
  assert.equal(duplicate.duplicate, true);
  assert.equal((await store.listAttemptsByLearner('learner-sample')).length, 1);
});
test('concurrent duplicate saves insert one attempt only', async () => {
  const store = await setup();
  const input = { attemptId: 'attempt-race', sessionId: 'session-sample', learnerId: 'learner-sample', itemId: 'item-sample', objectiveId: 'objective-sample',
    question: { text: '2+2', answer: '4', format: 'numeric' as const }, response: '4' };
  const results = await Promise.all([
    recordAttempt(store, defaultAnswerChecker, input),
    recordAttempt(store, defaultAnswerChecker, input),
  ]);
  assert.equal(results.filter((result) => !result.duplicate).length, 1);
  assert.equal((await store.listAttemptsByLearner('learner-sample')).length, 1);
});
test('same attempt id cannot be reused for a different response', async () => {
  const store = await setup();
  const input = { attemptId: 'attempt-sample', sessionId: 'session-sample', learnerId: 'learner-sample', itemId: 'item-sample', objectiveId: 'objective-sample',
    question: { text: '2+2', answer: '4', format: 'numeric' as const }, response: '4' };
  await recordAttempt(store, defaultAnswerChecker, input);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...input, response: '5' }), /different submission/);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...input, practiceMethod: 'puzzle' }), /different submission/);
});
test('skipped answers are saved separately and do not create misconceptions', async () => {
  const store = await setup();
  const result = await recordAttempt(store, defaultAnswerChecker, { attemptId: 'attempt-skip', sessionId: 'session-sample', learnerId: 'learner-sample',
    itemId: 'item-sample', objectiveId: 'objective-sample', question: { text: '2+2', answer: '4', format: 'numeric' }, response: '', skipped: true });
  assert.equal(result.outcome, 'skipped'); assert.equal(result.correct, false);
  assert.equal((await store.listMisconceptionEventsByLearner('learner-sample')).length, 0);
});
test('wrong answers create one idempotent misconception event', async () => {
  const store = await setup();
  const input = { attemptId: 'attempt-wrong', sessionId: 'session-sample', learnerId: 'learner-sample', itemId: 'item-sample', objectiveId: 'objective-sample',
    question: { text: '2+2', answer: '4', format: 'numeric' as const }, response: '5', misconceptionCode: 'addition_error' };
  await recordAttempt(store, defaultAnswerChecker, input); await recordAttempt(store, defaultAnswerChecker, input);
  const events = await store.listMisconceptionEventsByLearner('learner-sample');
  assert.equal(events.length, 1); assert.equal(events[0]?.attemptId, 'attempt-wrong');
});
test('rejects cross-learner, ended-session, missing-session and invalid metadata writes', async () => {
  const store = await setup();
  const base = { attemptId: 'attempt-bad', sessionId: 'session-sample', learnerId: 'learner-other', itemId: 'item-sample', objectiveId: 'objective-sample',
    question: { text: '2+2', answer: '4', format: 'numeric' as const }, response: '4' };
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, base), /does not belong/);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...base, learnerId: 'learner-sample', sessionId: 'missing-session' }), /not found/);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...base, learnerId: 'learner-sample', timeMs: -1 }), /timeMs/);
  await finishSession(store, 'session-sample', '2026-12-31T10:04:00.000Z');
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...base, learnerId: 'learner-sample' }), /has ended/);
});
test('learner-scoped reads never return another learner attempts or sessions', async () => {
  const store = new MemoryPracticeStore();
  await startSession(store, { id: 'session-a', learnerId: 'learner-a', kind: 'practice', objectiveId: 'objective-a' });
  await startSession(store, { id: 'session-b', learnerId: 'learner-b', kind: 'diagnostic', objectiveId: 'objective-b' });
  for (const [learnerId, sessionId, attemptId, objectiveId] of [
    ['learner-a', 'session-a', 'attempt-a', 'objective-a'], ['learner-b', 'session-b', 'attempt-b', 'objective-b'],
  ]) {
    await recordAttempt(store, defaultAnswerChecker, { attemptId, sessionId, learnerId, itemId: 'item-sample', objectiveId,
      question: { text: '1+1', answer: '2', format: 'numeric' }, response: '2' });
  }
  assert.deepEqual((await store.listAttemptsByLearner('learner-a')).map((x) => x.id), ['attempt-a']);
  assert.deepEqual((await store.listSessionsByLearner('learner-b')).map((x) => x.id), ['session-b']);
});

test('rejects unknown practice method values', async () => {
  const store = await setup();
  const input = { attemptId: 'attempt-method-invalid', sessionId: 'session-sample', learnerId: 'learner-sample', itemId: 'item-sample', objectiveId: 'objective-sample',
    question: { text: '2+2', answer: '4', format: 'numeric' as const }, response: '4', practiceMethod: 'not-a-method' as never };
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, input), /Invalid practice method/);
});
