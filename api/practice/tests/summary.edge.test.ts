import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryPracticeStore } from '../memory';
import { summarizeLearnerPractice } from '../summary';
import { startSession } from '../sessions';
import { recordAttempt } from '../attempts';
import { defaultAnswerChecker } from '../answerChecker';

const question = { text: '2 + 3', answer: '5', format: 'numeric' as const };
async function addAttempt(store: MemoryPracticeStore, index: number, at: string, response = '5') {
  const sessionId = 'summary-session-' + index;
  const learnerId = 'summary-edge-learner';
  const objectiveId = index % 2 ? 'objective-odd' : 'objective-even';
  await startSession(store, { id: sessionId, learnerId, kind: 'practice', objectiveId });
  return recordAttempt(store, defaultAnswerChecker, {
    attemptId: 'summary-edge-attempt-' + index, sessionId, learnerId, objectiveId,
    itemId: 'summary-edge-item-' + index, question, response, at,
  });
}

test('activity dates use the seven-day UTC window and exclude future dates', async () => {
  const store = new MemoryPracticeStore();
  await addAttempt(store, 1, '2026-12-25T12:00:00.000Z');
  await addAttempt(store, 2, '2026-12-26T12:00:00.000Z');
  await addAttempt(store, 3, '2026-12-31T12:00:00.000Z');
  await addAttempt(store, 4, '2027-01-01T00:00:00.000Z');
  const summary = await summarizeLearnerPractice(
    store, 'summary-edge-learner', new Date('2026-12-31T23:00:00.000Z'),
  );
  assert.deepEqual(summary.activityDatesLast7, ['2026-12-25', '2026-12-26', '2026-12-31']);
  assert.equal(summary.activityDaysLast7, 3);
});
test('recent attempts are newest first and limited to ten', async () => {
  const store = new MemoryPracticeStore();
  for (let i = 1; i <= 12; i += 1) {
    await addAttempt(store, i, `2026-12-${String(i + 1).padStart(2, '0')}T12:00:00.000Z`);
  }
  const summary = await summarizeLearnerPractice(
    store, 'summary-edge-learner', new Date('2026-12-31T23:00:00.000Z'),
  );
  assert.equal(summary.recentAttempts.length, 10);
  assert.equal(summary.recentAttempts[0]?.attemptId, 'summary-edge-attempt-12');
  assert.equal(summary.recentAttempts[9]?.attemptId, 'summary-edge-attempt-3');
});
test('objective accuracy excludes skipped attempts and uses rounded percentages', async () => {
  const store = new MemoryPracticeStore();
  await addAttempt(store, 1, '2026-12-31T01:00:00.000Z', '5');
  await addAttempt(store, 3, '2026-12-31T02:00:00.000Z', '0');
  const summary = await summarizeLearnerPractice(
    store, 'summary-edge-learner', new Date('2026-12-31T04:00:00.000Z'),
  );
  assert.deepEqual(summary.accuracyByTopic, [
    { objectiveId: 'objective-odd', correct: 1, incorrect: 1, accuracy: 50 },
  ]);
});
test('rejects blank learner ids and invalid summary clocks', async () => {
  const store = new MemoryPracticeStore();
  await assert.rejects(() => summarizeLearnerPractice(store, ''));
  await assert.rejects(() => summarizeLearnerPractice(store, 'learner', new Date('invalid')));
});
test('an empty learner has a zero-valued summary and no fabricated activity', async () => {
  const store = new MemoryPracticeStore();
  const summary = await summarizeLearnerPractice(
    store, 'learner-empty', new Date('2026-12-31T04:00:00.000Z'),
  );
  assert.equal(summary.sessionsCount, 0);
  assert.equal(summary.attemptsCount, 0);
  assert.equal(summary.points, 0);
  assert.equal(summary.streakDays, 0);
  assert.equal(summary.lastActiveAt, null);
  assert.deepEqual(summary.activityDatesLast7, []);
  assert.deepEqual(summary.accuracyByTopic, []);
});
