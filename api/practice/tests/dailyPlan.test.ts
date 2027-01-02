import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDailyPlan,
  DAILY_FOCUS_LIMIT,
  DAILY_QUESTIONS_PER_FOCUS,
  type DailyFocusEvidence,
} from '../dailyPlan';

function evidence(overrides: Partial<DailyFocusEvidence> & { objectiveId: string }): DailyFocusEvidence {
  return {
    strength: 0.5,
    lastSeen: '2026-12-20T02:00:00.000Z',
    nextReviewAt: null,
    ...overrides,
  };
}

test('builds a short task of three objectives and three questions each', () => {
  const plan = buildDailyPlan({
    date: '2026-12-31',
    nowIso: '2026-12-31T04:00:00.000Z',
    evidence: [
      evidence({ objectiveId: 'p4-fractions-1' }),
      evidence({ objectiveId: 'p4-decimals-1' }),
      evidence({ objectiveId: 'p4-money-1' }),
      evidence({ objectiveId: 'p4-time-1' }),
    ],
  });
  assert.equal(plan.date, '2026-12-31');
  assert.equal(plan.focuses.length, DAILY_FOCUS_LIMIT);
  assert.equal(plan.targetQuestions, DAILY_FOCUS_LIMIT * DAILY_QUESTIONS_PER_FOCUS);
});

test('puts an objective whose revisit time has arrived first', () => {
  const plan = buildDailyPlan({
    date: '2026-12-31',
    nowIso: '2026-12-31T04:00:00.000Z',
    evidence: [
      evidence({ objectiveId: 'strong-now', strength: 0.9 }),
      evidence({ objectiveId: 'revisit-due', strength: 0.9, nextReviewAt: '2026-12-30T00:00:00.000Z' }),
    ],
  });
  assert.deepEqual(plan.focuses.map((focus) => focus.objectiveId), ['revisit-due', 'strong-now']);
  assert.equal(plan.focuses[0]?.reason, 'revisit');
  assert.equal(plan.focuses[1]?.reason, 'keep_practising');
});

test('puts a revisit that is still in the future after one that is due now', () => {
  const plan = buildDailyPlan({
    date: '2026-12-31',
    nowIso: '2026-12-31T04:00:00.000Z',
    evidence: [
      evidence({ objectiveId: 'future', nextReviewAt: '2027-01-05T00:00:00.000Z' }),
      evidence({ objectiveId: 'due', nextReviewAt: '2026-12-31T04:00:00.000Z' }),
    ],
  });
  assert.deepEqual(plan.focuses.map((focus) => focus.objectiveId), ['due', 'future']);
});

test('picks the lowest strength next, then the longest untouched objective', () => {
  const plan = buildDailyPlan({
    date: '2026-12-31',
    nowIso: '2026-12-31T04:00:00.000Z',
    evidence: [
      evidence({ objectiveId: 'solid', strength: 0.8 }),
      evidence({ objectiveId: 'shaky-new', strength: 0.2, lastSeen: '2026-12-29T02:00:00.000Z' }),
      evidence({ objectiveId: 'shaky-old', strength: 0.2, lastSeen: '2026-12-01T02:00:00.000Z' }),
    ],
  });
  assert.deepEqual(
    plan.focuses.map((focus) => focus.objectiveId),
    ['shaky-old', 'shaky-new', 'solid'],
  );
});

test('gives the same task for the same evidence, whatever the input order', () => {
  const left = buildDailyPlan({
    date: '2026-12-31',
    evidence: [evidence({ objectiveId: 'b' }), evidence({ objectiveId: 'a' })],
  });
  const right = buildDailyPlan({
    date: '2026-12-31',
    evidence: [evidence({ objectiveId: 'a' }), evidence({ objectiveId: 'b' })],
  });
  assert.deepEqual(left.focuses, right.focuses);
});

test('uses the first objectives of the learner level when there is no evidence yet', () => {
  const plan = buildDailyPlan({
    date: '2026-12-31',
    evidence: [],
    starterObjectiveIds: ['p4-first', 'p4-second', 'p4-third', 'p4-fourth'],
  });
  assert.deepEqual(plan.focuses.map((focus) => focus.objectiveId), ['p4-first', 'p4-second', 'p4-third']);
  assert.ok(plan.focuses.every((focus) => focus.reason === 'first_steps'));
  assert.equal(plan.targetQuestions, DAILY_FOCUS_LIMIT * DAILY_QUESTIONS_PER_FOCUS);
});

test('returns an empty task with no target when there is nothing to build from', () => {
  const plan = buildDailyPlan({ date: '2026-12-31', evidence: [] });
  assert.deepEqual(plan.focuses, []);
  assert.equal(plan.targetQuestions, 0);
});

test('counts a duplicated objective once', () => {
  const plan = buildDailyPlan({
    date: '2026-12-31',
    evidence: [evidence({ objectiveId: 'same' }), evidence({ objectiveId: 'same', strength: 0.1 })],
  });
  assert.equal(plan.focuses.length, 1);
});

test('rejects a malformed date, a negative limit and an invalid clock', () => {
  assert.throws(() => buildDailyPlan({ date: '31-12-2026', evidence: [] }), /YYYY-MM-DD/);
  assert.throws(() => buildDailyPlan({ date: '2026-12-31', evidence: [], focusLimit: -1 }), /focusLimit/);
  assert.throws(
    () => buildDailyPlan({ date: '2026-12-31', evidence: [], nowIso: 'not-a-date' }),
    /nowIso/,
  );
});
