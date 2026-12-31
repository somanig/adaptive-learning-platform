import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryPracticeStore } from '../memory';
import type { PracticeMetricsProvider } from '../summary';
import { summarizeLearnerPractice } from '../summary';
import { startSession } from '../sessions';
import { recordAttempt } from '../attempts';
import { defaultAnswerChecker } from '../answerChecker';

test('summary scopes records and delegates points/streak to the existing provider', async () => {
  const store = new MemoryPracticeStore();
  await startSession(store, { id: 'session-a', learnerId: 'learner-a', kind: 'practice', objectiveId: 'objective-a' });
  await startSession(store, { id: 'session-b', learnerId: 'learner-b', kind: 'check', objectiveId: 'objective-b' });
  await recordAttempt(store, defaultAnswerChecker, {
    attemptId: 'attempt-a', sessionId: 'session-a', learnerId: 'learner-a', itemId: 'item-a',
    objectiveId: 'objective-a', question: { text: '1+1', answer: '2', format: 'numeric' },
    response: '2', at: '2026-12-31T01:00:00.000Z',
  });
  await recordAttempt(store, defaultAnswerChecker, {
    attemptId: 'attempt-b', sessionId: 'session-b', learnerId: 'learner-b', itemId: 'item-b',
    objectiveId: 'objective-b', question: { text: '1+1', answer: '2', format: 'numeric' }, response: '3',
  });
  const metrics: PracticeMetricsProvider = {
    pointsFor(attempts) {
      assert.equal(attempts.length, 1);
      assert.equal(attempts[0]?.outcome, 'correct');
      return 10;
    },
    streakDaysFor(attempts, now) {
      assert.equal(attempts.length, 1);
      assert.equal(now.toISOString(), '2026-12-31T04:00:00.000Z');
      return 1;
    },
  };
  const summary = await summarizeLearnerPractice(store, metrics, 'learner-a', new Date('2026-12-31T04:00:00.000Z'));
  assert.equal(summary.sessionsCount, 1);
  assert.equal(summary.sessionsByKind.practice, 1);
  assert.equal(summary.attemptsCount, 1);
  assert.equal(summary.correctCount, 1);
  assert.equal(summary.incorrectCount, 0);
  assert.equal(summary.skippedCount, 0);
  assert.equal(summary.topicsPractised, 1);
  assert.equal(summary.activityDaysLast7, 1);
  assert.deepEqual(summary.activityDatesLast7, ['2026-12-31']);
  assert.equal(summary.recentAttempts[0]?.attemptId, 'attempt-a');
  assert.deepEqual(summary.accuracyByTopic, [
    { objectiveId: 'objective-a', correct: 1, incorrect: 0, accuracy: 100 },
  ]);
  assert.equal(summary.points, 10);
  assert.equal(summary.streakDays, 1);
});


test('default summary ports points, SGT streak, skipped counts and objective accuracy', async () => {
  const store = new MemoryPracticeStore();
  await startSession(store, {
    id: 'session-summary', learnerId: 'learner-summary', kind: 'diagnostic',
    objectiveId: 'objective-fractions', startedAt: '2026-12-31T00:00:00.000Z',
  });
  const common = {
    sessionId: 'session-summary', learnerId: 'learner-summary',
    objectiveId: 'objective-fractions',
    question: { text: '1 + 1', answer: '2', format: 'numeric' as const },
  };
  await recordAttempt(store, defaultAnswerChecker, {
    ...common, attemptId: 'summary-correct', itemId: 'item-correct',
    response: '2', at: '2026-12-31T01:00:00.000Z',
  });
  await recordAttempt(store, defaultAnswerChecker, {
    ...common, attemptId: 'summary-incorrect', itemId: 'item-incorrect',
    response: '3', at: '2026-12-31T02:00:00.000Z',
    misconceptionCode: 'addition_fact',
  });
  await recordAttempt(store, defaultAnswerChecker, {
    ...common, attemptId: 'summary-skipped', generatedItemId: 'generated-skip',
    response: '', skipped: true, at: '2026-12-31T03:00:00.000Z',
  });
  const summary = await summarizeLearnerPractice(
    store, 'learner-summary', new Date('2026-12-31T04:00:00.000Z'),
  );
  assert.equal(summary.attemptsCount, 3);
  assert.equal(summary.correctCount, 1);
  assert.equal(summary.incorrectCount, 1);
  assert.equal(summary.skippedCount, 1);
  assert.equal(summary.points, 14);
  assert.equal(summary.streakDays, 1);
  assert.deepEqual(summary.accuracyByTopic, [
    { objectiveId: 'objective-fractions', correct: 1, incorrect: 1, accuracy: 50 },
  ]);
});
