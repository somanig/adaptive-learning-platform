import assert from 'node:assert/strict';
import test from 'node:test';
import { recordAttempt } from '../attempts';
import { defaultAnswerChecker } from '../answerChecker';
import { MemoryPracticeStore } from '../memory';
import { finishSession, startSession } from '../sessions';
import { summarizeLearnerPractice } from '../summary';

const now = new Date('2026-12-31T04:00:00.000Z');
const question = { text: 'What is 5 + 5?', answer: '10', format: 'numeric' as const, steps: ['Add five and five.'] };

test('practice lifecycle records correct, incorrect and skipped attempts and summarizes evidence', async () => {
  const store = new MemoryPracticeStore();
  const session = await startSession(store, {
    id: 'integration-practice', learnerId: 'learner-integration',
    kind: 'practice', objectiveId: 'objective-addition',
    startedAt: '2026-12-31T00:00:00.000Z',
  });
  const common = {
    sessionId: session.id, learnerId: session.learnerId,
    objectiveId: session.objectiveId, question,
  };
  const correct = await recordAttempt(store, defaultAnswerChecker, {
    ...common, attemptId: 'integration-correct', itemId: 'bank-correct',
    response: '10', timeMs: 4200, hintsUsed: 0, at: '2026-12-31T01:00:00.000Z',
  });
  const incorrect = await recordAttempt(store, defaultAnswerChecker, {
    ...common, attemptId: 'integration-incorrect', generatedItemId: 'generated-incorrect',
    response: '11', timeMs: 9300, hintsUsed: 2, misconceptionCode: 'addition_overcount',
    at: '2026-12-31T02:00:00.000Z',
  });
  const skipped = await recordAttempt(store, defaultAnswerChecker, {
    ...common, attemptId: 'integration-skipped', itemId: 'bank-skipped',
    response: '', skipped: true, timeMs: 500, hintsUsed: 1,
    at: '2026-12-31T03:00:00.000Z',
  });
  assert.equal(correct.outcome, 'correct');
  assert.equal(incorrect.outcome, 'incorrect');
  assert.equal(skipped.outcome, 'skipped');
  assert.equal(incorrect.attempt.hintsUsed, 2);
  assert.equal(incorrect.attempt.timeMs, 9300);
  assert.equal((await store.listMisconceptionEventsByLearner('learner-integration')).length, 1);

  const summary = await summarizeLearnerPractice(store, 'learner-integration', now);
  assert.equal(summary.sessionsByKind.practice, 1);
  assert.equal(summary.attemptsCount, 3);
  assert.equal(summary.correctCount, 1);
  assert.equal(summary.incorrectCount, 1);
  assert.equal(summary.skippedCount, 1);
  assert.equal(summary.points, 14);
  assert.equal(summary.streakDays, 1);
  assert.deepEqual(summary.accuracyByTopic, [
    { objectiveId: 'objective-addition', correct: 1, incorrect: 1, accuracy: 50 },
  ]);
  assert.equal(summary.recentAttempts.length, 3);
  const ended = await finishSession(store, session.id, undefined, () => now);
  assert.equal(ended?.endedAt, now.toISOString());
});

test('check and diagnostic sessions remain distinct in the same learner summary', async () => {
  const store = new MemoryPracticeStore();
  for (const kind of ['practice', 'check', 'diagnostic'] as const) {
    const session = await startSession(store, {
      id: 'integration-' + kind, learnerId: 'learner-modes', kind,
      objectiveId: 'objective-' + kind, startedAt: '2026-12-31T00:00:00.000Z',
    });
    await recordAttempt(store, defaultAnswerChecker, {
      attemptId: 'attempt-' + kind, sessionId: session.id, learnerId: session.learnerId,
      objectiveId: session.objectiveId, itemId: 'item-' + kind,
      question, response: '10', at: '2026-12-31T01:00:00.000Z',
    });
  }
  const summary = await summarizeLearnerPractice(store, 'learner-modes', now);
  assert.deepEqual(summary.sessionsByKind, { practice: 1, check: 1, diagnostic: 1 });
  assert.equal(summary.sessionsCount, 3);
  assert.equal(summary.attemptsCount, 3);
  assert.equal(summary.points, 30);
});

test('a session cannot accept attempts after finish and finish remains idempotent', async () => {
  const store = new MemoryPracticeStore();
  const session = await startSession(store, {
    id: 'integration-closed', learnerId: 'learner-closed', kind: 'check',
    objectiveId: 'objective-closed', startedAt: '2026-12-31T00:00:00.000Z',
  });
  await finishSession(store, session.id, '2026-12-31T01:00:00.000Z');
  await assert.rejects(() => recordAttempt(store, defaultAnswerChecker, {
    attemptId: 'attempt-after-finish', sessionId: session.id, learnerId: session.learnerId,
    objectiveId: session.objectiveId, itemId: 'item-closed', question, response: '10',
  }), /has ended/);
  const repeated = await finishSession(store, session.id, '2026-12-31T02:00:00.000Z');
  assert.equal(repeated?.endedAt, '2026-12-31T01:00:00.000Z');
});

test('summaries do not include other learners sessions, attempts, or objective accuracy', async () => {
  const store = new MemoryPracticeStore();
  const own = await startSession(store, {
    id: 'own-session', learnerId: 'learner-own', kind: 'practice', objectiveId: 'own-objective',
  });
  const other = await startSession(store, {
    id: 'other-session', learnerId: 'learner-other', kind: 'diagnostic', objectiveId: 'other-objective',
  });
  await recordAttempt(store, defaultAnswerChecker, {
    attemptId: 'own-attempt', sessionId: own.id, learnerId: own.learnerId,
    objectiveId: own.objectiveId, itemId: 'own-item', question, response: '10',
  });
  await recordAttempt(store, defaultAnswerChecker, {
    attemptId: 'other-attempt', sessionId: other.id, learnerId: other.learnerId,
    objectiveId: other.objectiveId, itemId: 'other-item', question, response: '0',
  });
  const summary = await summarizeLearnerPractice(store, 'learner-own', now);
  assert.equal(summary.sessionsCount, 1);
  assert.equal(summary.attemptsCount, 1);
  assert.deepEqual(summary.accuracyByTopic.map((row) => row.objectiveId), ['own-objective']);
  assert.equal(summary.points, 10);
});
