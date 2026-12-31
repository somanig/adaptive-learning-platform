import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryPracticeStore } from '../memory';
import type { AnswerChecker } from '../ports';
import { startSession, endSession } from '../sessions';
import { recordAttempt } from '../attempts';
import { computeDailyStreak, computePoints, toSingaporeDate } from '../scoring';
import { summarizeLearnerPractice } from '../summary';

const exactChecker: AnswerChecker = {
  check(question, input) {
    return question.answer.trim().toLowerCase() === input.trim().toLowerCase();
  },
};

describe('api/practice sessions', () => {
  it('starts a session with one kind and records an end time', async () => {
    const store = new MemoryPracticeStore();
    const started = await startSession(store, {
      id: 'sess-1',
      learnerId: 'learner-1',
      kind: 'practice',
      objectiveId: 'P4-WN-1',
      startedAt: '2026-12-31T01:00:00Z',
    });
    assert.equal(started.kind, 'practice');
    assert.equal(started.endedAt, null);

    const ended = await endSession(store, 'sess-1', '2026-12-31T01:15:00Z');
    assert.ok(ended);
    assert.equal(ended.endedAt, '2026-12-31T01:15:00Z');
  });
});

describe('api/practice attempts and store isolation', () => {
  it('saves an attempt once with its result and time, and ignores duplicates', async () => {
    const store = new MemoryPracticeStore();
    await startSession(store, {
      id: 'sess-1',
      learnerId: 'learner-1',
      kind: 'check',
      objectiveId: 'P4-FR-1',
    });

    const first = await recordAttempt(store, exactChecker, {
      attemptId: 'att-1',
      sessionId: 'sess-1',
      learnerId: 'learner-1',
      itemId: 'item-1',
      objectiveId: 'P4-FR-1',
      question: { text: '1/2 + 1/2', answer: '1', steps: ['Add numerators.'] },
      response: '1',
      at: '2026-12-31T02:00:00Z',
    });
    assert.equal(first.outcome, 'correct');
    assert.equal(first.correct, true);
    assert.equal(first.duplicate, false);
    assert.equal(first.attempt.at, '2026-12-31T02:00:00Z');

    const dup = await recordAttempt(store, exactChecker, {
      attemptId: 'att-1',
      sessionId: 'sess-1',
      learnerId: 'learner-1',
      itemId: 'item-1',
      objectiveId: 'P4-FR-1',
      question: { text: '1/2 + 1/2', answer: '1' },
      response: '999',
      at: '2026-12-31T02:05:00Z',
    });
    assert.equal(dup.duplicate, true);
    assert.equal(dup.outcome, 'correct');

    const learnerAttempts = await store.listAttemptsByLearner('learner-1');
    assert.equal(learnerAttempts.length, 1);
  });

  it('returns only the requested learner attempts from store', async () => {
    const store = new MemoryPracticeStore();
    await recordAttempt(store, exactChecker, {
      attemptId: 'att-a',
      sessionId: 's-a',
      learnerId: 'learner-a',
      itemId: 'item-1',
      objectiveId: 'obj-1',
      question: { text: '2+2', answer: '4' },
      response: '4',
    });
    await recordAttempt(store, exactChecker, {
      attemptId: 'att-b',
      sessionId: 's-b',
      learnerId: 'learner-b',
      itemId: 'item-1',
      objectiveId: 'obj-1',
      question: { text: '2+2', answer: '4' },
      response: '5',
      misconceptionCode: 'ADD_ERR',
    });

    const aAttempts = await store.listAttemptsByLearner('learner-a');
    assert.equal(aAttempts.length, 1);
    assert.equal(aAttempts[0]?.learnerId, 'learner-a');

    const bMisconceptions = await store.listMisconceptionEventsByLearner('learner-b');
    assert.equal(bMisconceptions.length, 1);
    assert.equal(bMisconceptions[0]?.code, 'ADD_ERR');
  });
});

describe('api/practice scoring and summary', () => {
  const now = new Date('2026-12-31T04:00:00Z'); // 12:00 SGT Dec 31

  it('counts 10 for correct, 4 for wrong, and never counts the same attempt twice', () => {
    const points = computePoints([
      { id: '1', outcome: 'correct' },
      { id: '1', outcome: 'correct' },
      { id: '2', outcome: 'incorrect' },
      { id: '3', outcome: 'skipped' },
    ]);
    assert.equal(points, 14);
  });

  it('computes Singapore-time daily streak for today, yesterday, gap, and empty', () => {
    assert.equal(computeDailyStreak([], now), 0);
    assert.equal(toSingaporeDate('2026-12-30 16:00:00'), '2026-12-31');
    assert.equal(
      computeDailyStreak(
        [
          { outcome: 'correct', at: '2026-12-31 01:00:00' },
          { outcome: 'incorrect', at: '2026-12-30 02:00:00' },
        ],
        now,
      ),
      2,
    );
    assert.equal(
      computeDailyStreak(
        [
          { outcome: 'correct', at: '2026-12-31 01:00:00' },
          { outcome: 'correct', at: '2026-12-29 02:00:00' },
        ],
        now,
      ),
      1,
    );
  });

  it('summarizes learner practice', async () => {
    const store = new MemoryPracticeStore();
    await startSession(store, {
      id: 's1',
      learnerId: 'learner-1',
      kind: 'diagnostic',
      objectiveId: 'obj-1',
    });
    await recordAttempt(store, exactChecker, {
      attemptId: 'a1',
      sessionId: 's1',
      learnerId: 'learner-1',
      itemId: 'i1',
      objectiveId: 'obj-1',
      question: { text: '1+1', answer: '2' },
      response: '2',
      at: '2026-12-31 01:00:00',
    });
    const summary = await summarizeLearnerPractice(store, 'learner-1', now);
    assert.equal(summary.sessionsCount, 1);
    assert.equal(summary.attemptsCount, 1);
    assert.equal(summary.correctCount, 1);
    assert.equal(summary.points, 10);
    assert.equal(summary.streakDays, 1);
  });
});
