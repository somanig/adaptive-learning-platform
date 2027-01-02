import assert from 'node:assert/strict';
import test from 'node:test';
import { getObjectiveById } from '../../content/data/curriculum';
import { masteryStrength } from '../masteryModel';
import type { MasteryRecord } from '../ports';
import { createEmptyProgress } from '../progress';
import {
  DEFAULT_PLAN_STEPS,
  MAX_PLAN_STEPS,
  buildStudyPlan,
  parseStudyFocus,
} from '../studyPlan';

const LEARNER = 'learner-a';
const NOW = '2026-02-01T09:00:00.000Z';

function record(objectiveId: string, nextReviewAt: string | null): MasteryRecord {
  const progress = {
    ...createEmptyProgress(objectiveId, '2026-01-01T00:00:00.000Z'),
    status: 'demonstrated_independently' as const,
    attempts: 3,
    evidenceScore: 0.9,
    hasHistoricalDemonstration: true,
    nextReviewDueAt: nextReviewAt ?? undefined,
  };
  return {
    learnerId: LEARNER,
    objectiveId,
    state: 'demonstrated_independently',
    evidenceCount: 3,
    lastSeen: progress.lastObservedAt,
    nextReviewAt,
    strength: masteryStrength(progress),
    progress,
  };
}

function build(focus: unknown, records: MasteryRecord[] = [], maxSteps?: number) {
  return buildStudyPlan({
    requesterLearnerId: LEARNER,
    learnerId: LEARNER,
    focus,
    records,
    nowIso: NOW,
    maxSteps,
  });
}

test('study plan: a student picks a strand and gets a plan from it', () => {
  const plan = build({ kind: 'strand', id: 'Whole Numbers' });

  assert.equal(plan.learnerId, LEARNER);
  assert.deepEqual(plan.focus, { kind: 'strand', id: 'Whole Numbers', label: 'Whole Numbers' });
  assert.equal(plan.title, 'Your plan: Whole Numbers');
  assert.equal(plan.builtAt, NOW);
  assert.equal(plan.steps.length, DEFAULT_PLAN_STEPS);
  for (const step of plan.steps) {
    const objective = getObjectiveById(step.objectiveId);
    assert.equal(objective?.strand, 'Whole Numbers');
    assert.equal(step.title, objective?.title);
    assert.ok(step.reason.length > 0);
  }
  assert.deepEqual(
    plan.steps.map((step) => step.stepId),
    ['plan-1', 'plan-2', 'plan-3', 'plan-4'],
  );
});

test('study plan: a student picks one objective and the plan holds just that', () => {
  const plan = build({ kind: 'objective', id: 'p3_equiv_fractions' });

  assert.equal(plan.focus.kind, 'objective');
  assert.equal(plan.focus.label, getObjectiveById('p3_equiv_fractions')?.title);
  assert.equal(plan.steps.length, 1);
  assert.equal(plan.steps[0]?.objectiveId, 'p3_equiv_fractions');
  assert.equal(plan.steps[0]?.kind, 'start');
});

test('study plan: a revisit comes first, then work in progress, then something new', () => {
  const due = record('p1_add_sub_20', '2026-01-15T00:00:00.000Z');
  const later = record('p1_number_bonds_10', '2026-12-01T00:00:00.000Z');

  const plan = build({ kind: 'strand', id: 'Whole Numbers' }, [later, due], 3);

  assert.deepEqual(
    plan.steps.map((step) => [step.objectiveId, step.kind]),
    [
      ['p1_add_sub_20', 'revisit'],
      ['p1_number_bonds_10', 'practise'],
      ['p2_place_value_1000', 'start'],
    ],
  );
  assert.equal(plan.steps[0]?.reason, 'You learned this a while ago. A short check keeps it fresh.');
});

test('study plan: an objective the student has not met yet is practice, not mastery', () => {
  const plan = build({ kind: 'objective', id: 'p4_unlike_fractions' }, [
    {
      ...record('p4_unlike_fractions', null),
      state: 'in_progress',
      progress: { ...record('p4_unlike_fractions', null).progress, status: 'in_progress' },
    },
  ]);

  assert.equal(plan.steps[0]?.kind, 'practise');
  assert.equal(plan.steps[0]?.reason, 'You are still building this one.');
});

test('study plan: the plan never states mastery, it only names work to do', () => {
  const plan = build({ kind: 'strand', id: 'Fractions & Decimals' }, [record('p3_equiv_fractions', '2026-01-10T00:00:00.000Z')]);

  for (const step of plan.steps) {
    assert.deepEqual(Object.keys(step).sort(), ['kind', 'objectiveId', 'reason', 'stepId', 'title']);
    assert.equal('state' in step, false);
    assert.equal('mastered' in step, false);
  }
});

test('study plan: the length is bounded and a silly value does not break it', () => {
  assert.equal(build({ kind: 'strand', id: 'Whole Numbers' }, [], 0).steps.length, DEFAULT_PLAN_STEPS);
  assert.equal(build({ kind: 'strand', id: 'Whole Numbers' }, [], -3).steps.length, 1);
  assert.equal(build({ kind: 'strand', id: 'Whole Numbers' }, [], 99).steps.length, MAX_PLAN_STEPS);
  assert.equal(build({ kind: 'strand', id: 'Whole Numbers' }, [], 2).steps.length, 2);
});

test('study plan: a focus outside the curriculum is refused', () => {
  for (const focus of [
    { kind: 'strand', id: 'Underwater Basket Weaving' },
    { kind: 'objective', id: 'p9_not_real' },
    { kind: 'topic', id: 'Whole Numbers' },
    { kind: 'strand', id: '   ' },
    { kind: 'strand' },
    null,
    'Whole Numbers',
    undefined,
  ]) {
    assert.throws(() => parseStudyFocus(focus), `focus ${JSON.stringify(focus)} should be refused`);
  }
});

test('study plan: a learner reads only their own plan', () => {
  assert.throws(
    () =>
      buildStudyPlan({
        requesterLearnerId: 'learner-b',
        learnerId: LEARNER,
        focus: { kind: 'strand', id: 'Algebra' },
        records: [],
        nowIso: NOW,
      }),
    /own mastery/,
  );
});

test('study plan: a bad clock is refused rather than half built', () => {
  assert.throws(
    () =>
      buildStudyPlan({
        requesterLearnerId: LEARNER,
        learnerId: LEARNER,
        focus: { kind: 'strand', id: 'Algebra' },
        records: [],
        nowIso: 'not-a-date',
      }),
    /nowIso/,
  );
});
