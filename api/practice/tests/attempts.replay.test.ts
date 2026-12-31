import assert from 'node:assert/strict';
import test from 'node:test';
import { recordAttempt } from '../attempts';
import { defaultAnswerChecker } from '../answerChecker';
import { MemoryPracticeStore } from '../memory';
import { startSession } from '../sessions';

test('concurrent conflicting payloads for one attempt id cannot overwrite the winner', async () => {
  const store = new MemoryPracticeStore();
  await startSession(store, {
    id: 'replay-session', learnerId: 'replay-learner', kind: 'practice',
    objectiveId: 'replay-objective',
  });
  const common = {
    attemptId: 'replay-attempt', sessionId: 'replay-session',
    learnerId: 'replay-learner', objectiveId: 'replay-objective',
    itemId: 'replay-item', question: { text: '1+1', answer: '2', format: 'numeric' as const },
  };
  const results = await Promise.allSettled([
    recordAttempt(store, defaultAnswerChecker, { ...common, response: '2' }),
    recordAttempt(store, defaultAnswerChecker, { ...common, response: '3' }),
  ]);
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
  assert.equal(results.filter((result) => result.status === 'rejected').length, 1);
  const saved = await store.getAttempt('replay-attempt');
  assert.ok(saved);
  assert.ok(saved.response === '2' || saved.response === '3');
});
test('a learner cannot replay another learner attempt id', async () => {
  const store = new MemoryPracticeStore();
  await startSession(store, {
    id: 'replay-session-a', learnerId: 'replay-learner-a', kind: 'practice',
    objectiveId: 'replay-objective',
  });
  await startSession(store, {
    id: 'replay-session-b', learnerId: 'replay-learner-b', kind: 'practice',
    objectiveId: 'replay-objective',
  });
  const question = { text: '1+1', answer: '2', format: 'numeric' as const };
  await recordAttempt(store, defaultAnswerChecker, {
    attemptId: 'shared-attempt-id', sessionId: 'replay-session-a',
    learnerId: 'replay-learner-a', objectiveId: 'replay-objective',
    itemId: 'item-a', question, response: '2',
  });
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, {
    attemptId: 'shared-attempt-id', sessionId: 'replay-session-b',
    learnerId: 'replay-learner-b', objectiveId: 'replay-objective',
    itemId: 'item-b', question, response: '2',
  }), /different submission/);
  assert.equal((await store.listAttemptsByLearner('replay-learner-b')).length, 0);
});
test('misconception events are persisted only for incorrect answers', async () => {
  const store = new MemoryPracticeStore();
  await startSession(store, {
    id: 'replay-session', learnerId: 'replay-learner', kind: 'diagnostic',
    objectiveId: 'replay-objective',
  });
  const common = {
    sessionId: 'replay-session', learnerId: 'replay-learner',
    objectiveId: 'replay-objective', question: { text: '1+1', answer: '2', format: 'numeric' as const },
    misconceptionCode: 'addition_miscount',
  };
  await recordAttempt(store, defaultAnswerChecker, {
    ...common, attemptId: 'right-answer', itemId: 'item-right', response: '2',
  });
  await recordAttempt(store, defaultAnswerChecker, {
    ...common, attemptId: 'wrong-answer', itemId: 'item-wrong', response: '3',
  });
  const events = await store.listMisconceptionEventsByLearner('replay-learner');
  assert.equal(events.length, 1);
  assert.equal(events[0]?.attemptId, 'wrong-answer');
});
test('generated and reviewed bank attempts cannot be confused in a replay', async () => {
  const store = new MemoryPracticeStore();
  await startSession(store, {
    id: 'replay-session', learnerId: 'replay-learner', kind: 'check',
    objectiveId: 'replay-objective',
  });
  const common = {
    attemptId: 'replay-attempt', sessionId: 'replay-session',
    learnerId: 'replay-learner', objectiveId: 'replay-objective',
    question: { text: '1+1', answer: '2', format: 'numeric' as const }, response: '2',
  };
  await recordAttempt(store, defaultAnswerChecker, {
    ...common, itemId: 'bank-item',
  });
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, {
    ...common, itemId: null, generatedItemId: 'generated-item',
  }), /different submission/);
});
