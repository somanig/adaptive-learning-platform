import assert from 'node:assert/strict';
import test from 'node:test';
import { recordAttempt } from '../attempts';
import { defaultAnswerChecker } from '../answerChecker';
import { MemoryPracticeStore } from '../memory';
import { startSession } from '../sessions';

async function fixture() {
  const store = new MemoryPracticeStore();
  await startSession(store, {
    id: 'session-valid', learnerId: 'learner-valid', kind: 'check',
    objectiveId: 'objective-valid', startedAt: '2026-12-31T00:00:00.000Z',
  });
  return store;
}
const question = { text: 'What is 3 + 4?', answer: '7', format: 'numeric' as const };
const base = {
  attemptId: 'attempt-valid', sessionId: 'session-valid', learnerId: 'learner-valid',
  objectiveId: 'objective-valid', itemId: 'item-valid', question, response: '7',
};

test('requires exactly one bank item or generated item identifier', async () => {
  const store = await fixture();
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, {
    ...base, itemId: null, generatedItemId: null,
  }), /exactly one/);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, {
    ...base, generatedItemId: 'generated-valid',
  }), /exactly one/);
  const saved = await recordAttempt(store, defaultAnswerChecker, {
    ...base, itemId: null, generatedItemId: 'generated-valid',
  });
  assert.equal(saved.attempt.generatedItemId, 'generated-valid');
});
test('validates identifier syntax and length', async () => {
  const store = await fixture();
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...base, attemptId: 'bad id' }), /attemptId/);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...base, sessionId: '' }), /sessionId/);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...base, learnerId: 'x'.repeat(129) }), /learnerId/);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...base, objectiveId: '' }), /objectiveId/);
});
test('validates question shape and steps before persistence', async () => {
  const store = await fixture();
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, {
    ...base, question: { text: '', answer: '7', format: 'numeric' },
  }), /Invalid question/);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, {
    ...base, question: { text: '3+4', answer: '', format: 'numeric' },
  }), /Invalid question/);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, {
    ...base, question: { text: '3+4', answer: '7', format: 'other' as never },
  }), /Invalid question/);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, {
    ...base, question: { ...question, steps: ['valid', 7] as never },
  }), /Invalid question steps/);
  assert.equal((await store.listAttemptsByLearner('learner-valid')).length, 0);
});
test('rejects empty non-skipped responses and malformed skip flags', async () => {
  const store = await fixture();
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...base, response: '   ' }), /response is required/);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...base, skipped: 'yes' as never }), /skipped/);
});
test('rejects oversized responses, invalid times, hints and timestamps', async () => {
  const store = await fixture();
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...base, response: 'x'.repeat(4001) }), /response/);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...base, timeMs: -1 }), /timeMs/);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...base, timeMs: 1.5 }), /timeMs/);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...base, hintsUsed: -1 }), /hintsUsed/);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...base, hintsUsed: 0.5 }), /hintsUsed/);
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, { ...base, at: 'not-a-date' }), /timestamp/);
});
test('rejects malformed misconception codes and does not attach them to correct answers', async () => {
  const store = await fixture();
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, {
    ...base, misconceptionCode: 'bad code with spaces',
  }), /misconception code/);
  const saved = await recordAttempt(store, defaultAnswerChecker, {
    ...base, misconceptionCode: 'not_needed_for_correct',
  });
  assert.equal(saved.attempt.misconceptionCode, null);
  assert.equal((await store.listMisconceptionEventsByLearner('learner-valid')).length, 0);
});
test('rejects attempts whose objective does not match the session', async () => {
  const store = await fixture();
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, {
    ...base, objectiveId: 'another-objective',
  }), /objective does not match/);
});
test('returns the persisted result for a duplicate even if the caller retries later', async () => {
  const store = await fixture();
  const first = await recordAttempt(store, defaultAnswerChecker, {
    ...base, response: '6', at: '2026-12-31T00:01:00.000Z',
  });
  const duplicate = await recordAttempt(store, defaultAnswerChecker, {
    ...base, response: '6', at: '2027-01-01T00:01:00.000Z',
  });
  assert.equal(first.outcome, 'incorrect');
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.attempt.at, '2026-12-31T00:01:00.000Z');
});

test('invalid deterministic formats are not persisted as incorrect attempts', async () => {
  const store = await fixture();
  const invalidQuestion = {
    text: 'Enter a fraction.', answer: '3/4', format: 'numeric' as const,
    evaluator: {
      evaluatorId: 'format-check', evaluatorVersion: '1',
      evaluatorType: 'deterministic_fraction' as const, canonicalAnswer: '3/4',
    },
  };
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, {
    ...base, question: invalidQuestion, response: 'three quarters',
  }), /invalid format/);
  assert.equal((await store.listAttemptsByLearner('learner-valid')).length, 0);
});
