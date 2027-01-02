import assert from 'node:assert/strict';
import test from 'node:test';
import {
  answeredCountsBySingaporeDate,
  dailyCompletionDates,
  dailyProgress,
  singaporeToday,
} from '../dailyStreak';
import type { AttemptOutcome, PracticeAttempt } from '../ports';

function attempt(id: string, at: string, outcome: AttemptOutcome = 'correct'): PracticeAttempt {
  return {
    id,
    sessionId: 'session-1',
    learnerId: 'student-a',
    itemId: null,
    generatedItemId: null,
    response: '7',
    correct: outcome === 'correct',
    outcome,
    timeMs: 4_000,
    hintsUsed: 0,
    misconceptionCode: null,
    at,
  };
}

function attemptsOn(date: string, count: number, outcome: AttemptOutcome = 'correct'): PracticeAttempt[] {
  return Array.from({ length: count }, (_, index) =>
    attempt(`${date}-${index}`, `${date}T02:0${index % 10}:00.000Z`, outcome),
  );
}

test('reads the Singapore calendar date of a moment', () => {
  assert.equal(singaporeToday(new Date('2026-12-30T15:59:00Z')), '2026-12-30');
  assert.equal(singaporeToday(new Date('2026-12-30T16:01:00Z')), '2026-12-31');
  assert.throws(() => singaporeToday(new Date('invalid')), /valid date/);
});

test('counts answered questions per Singapore date and ignores skipped ones', () => {
  const counts = answeredCountsBySingaporeDate([
    attempt('a', '2026-12-30T16:30:00.000Z'),
    attempt('b', '2026-12-31T01:00:00.000Z', 'incorrect'),
    attempt('c', '2026-12-31T01:10:00.000Z', 'skipped'),
  ]);
  assert.equal(counts.get('2026-12-31'), 2);
  assert.equal(counts.size, 1);
});

test('marks a day finished only when it reached the daily target', () => {
  const attempts = attemptsOn('2026-12-31', 2);
  assert.deepEqual(dailyCompletionDates(attempts, 3), []);
  assert.deepEqual(dailyCompletionDates(attempts, 2), ['2026-12-31']);
});

test('keeps a two day streak across the Singapore midnight', () => {
  const now = new Date('2026-12-31T04:00:00Z');
  const attempts = [
    ...attemptsOn('2026-12-30', 3),
    ...attemptsOn('2026-12-31', 1),
  ];
  const progress = dailyProgress(attempts, now, 3);
  assert.equal(progress.today, '2026-12-31');
  assert.equal(progress.answeredToday, 1);
  assert.equal(progress.completedToday, false);
  assert.deepEqual(progress.completionDates, ['2026-12-30']);
  assert.equal(progress.streakDays, 1);

  const finished = dailyProgress(
    [...attemptsOn('2026-12-30', 3), ...attemptsOn('2026-12-31', 3, 'incorrect')],
    now,
    3,
  );
  assert.equal(finished.answeredToday, 3);
  assert.equal(finished.completedToday, true);
  assert.equal(finished.streakDays, 2);
  assert.deepEqual(finished.completionDates, ['2026-12-30', '2026-12-31']);
});

test('counts the local evening before midnight as the same Singapore day', () => {
  const now = new Date('2026-12-31T15:00:00Z');
  const progress = dailyProgress(attemptsOn('2026-12-31', 3), now, 3);
  assert.equal(progress.today, '2026-12-31');
  assert.equal(progress.completedToday, true);
  assert.equal(progress.streakDays, 1);
});

test('breaks the streak when a day is missing', () => {
  const now = new Date('2026-12-31T04:00:00Z');
  const attempts = [...attemptsOn('2026-12-29', 3), ...attemptsOn('2026-12-31', 3)];
  assert.equal(dailyProgress(attempts, now, 3).streakDays, 1);
});

test('reports zero progress for a learner with no attempts', () => {
  const progress = dailyProgress([], new Date('2026-12-31T04:00:00Z'), 3);
  assert.equal(progress.answeredToday, 0);
  assert.equal(progress.completedToday, false);
  assert.equal(progress.streakDays, 0);
  assert.deepEqual(progress.completionDates, []);
});

test('keeps a zero target from marking any day finished', () => {
  const progress = dailyProgress(attemptsOn('2026-12-31', 5), new Date('2026-12-31T04:00:00Z'), 0);
  assert.equal(progress.answeredToday, 5);
  assert.equal(progress.completedToday, false);
  assert.deepEqual(progress.completionDates, []);
  assert.equal(progress.streakDays, 0);
});

test('rejects a target that is not a whole number of questions', () => {
  assert.throws(() => dailyCompletionDates([], 0.5), /whole number/);
  assert.throws(() => dailyCompletionDates([], -1), /whole number/);
});
