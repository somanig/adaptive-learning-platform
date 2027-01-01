import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_REQUIRED_CORRECT,
  PATHWAY_RULE_VERSION,
  proposePathway,
  type PathwayObjectiveState,
} from '../pathwayPlan';

const CREATED_AT = '2026-02-01T09:00:00.000Z';

function objectiveState(
  overrides: Partial<PathwayObjectiveState> & { objectiveId: string },
): PathwayObjectiveState {
  return {
    objectiveId: overrides.objectiveId,
    state: overrides.state ?? 'in_progress',
    nextReviewAt: overrides.nextReviewAt ?? null,
    lastSeen: overrides.lastSeen ?? '2026-01-20T09:00:00.000Z',
  };
}

test('pathway plan: a fresh objective becomes a practise step then a confirm step', () => {
  const proposed = proposePathway({
    pathwayId: 'route_a',
    learnerId: 'learner_a',
    objectiveIds: ['obj_fractions'],
    mastery: [],
    createdAt: CREATED_AT,
  });

  assert.equal(proposed.pathway.ruleVersion, PATHWAY_RULE_VERSION);
  assert.deepEqual(
    proposed.pathway.steps.map((step) => step.kind),
    ['practise', 'confirm'],
  );
  assert.deepEqual(
    proposed.pathway.steps.map((step) => step.required),
    [true, true],
  );
  assert.deepEqual(proposed.pathway.steps[0]?.rule, {
    kind: 'practice_volume',
    objectiveId: 'obj_fractions',
    requiredCorrect: DEFAULT_REQUIRED_CORRECT,
  });
  assert.deepEqual(proposed.pathway.steps[1]?.rule, {
    kind: 'confirm_mastery',
    objectiveId: 'obj_fractions',
  });
});

test('pathway plan: the first step opens and the rest wait', () => {
  const proposed = proposePathway({
    pathwayId: 'route_a',
    learnerId: 'learner_a',
    objectiveIds: ['obj_fractions'],
    mastery: [],
    createdAt: CREATED_AT,
  });

  assert.deepEqual(
    proposed.progress.map((step) => step.status),
    ['open', 'locked'],
  );
  assert.equal(proposed.progress[0]?.finishedAt, null);
});

test('pathway plan: an objective already held and not yet due needs no step', () => {
  const proposed = proposePathway({
    pathwayId: 'route_a',
    learnerId: 'learner_a',
    objectiveIds: ['obj_fractions', 'obj_ratio'],
    mastery: [
      objectiveState({
        objectiveId: 'obj_fractions',
        state: 'demonstrated_independently',
        nextReviewAt: '2026-03-01T09:00:00.000Z',
      }),
    ],
    createdAt: CREATED_AT,
  });

  assert.deepEqual(
    proposed.pathway.steps.map((step) => step.objectiveId),
    ['obj_ratio', 'obj_ratio'],
  );
});

test('pathway plan: a due revisit becomes one required retention step', () => {
  const dueAt = '2026-01-25T09:00:00.000Z';
  const proposed = proposePathway({
    pathwayId: 'route_a',
    learnerId: 'learner_a',
    objectiveIds: ['obj_fractions'],
    mastery: [
      objectiveState({
        objectiveId: 'obj_fractions',
        state: 'demonstrated_independently',
        nextReviewAt: dueAt,
      }),
    ],
    createdAt: CREATED_AT,
  });

  assert.equal(proposed.pathway.steps.length, 1);
  assert.equal(proposed.pathway.steps[0]?.kind, 'revisit');
  assert.equal(proposed.pathway.steps[0]?.required, true);
  assert.deepEqual(proposed.pathway.steps[0]?.rule, {
    kind: 'retention',
    objectiveId: 'obj_fractions',
    dueAt,
  });
});

test('pathway plan: a retention check already due is proposed as a revisit step', () => {
  const proposed = proposePathway({
    pathwayId: 'route_a',
    learnerId: 'learner_a',
    objectiveIds: ['obj_fractions'],
    mastery: [
      objectiveState({
        objectiveId: 'obj_fractions',
        state: 'retention_check_due',
        nextReviewAt: '2026-01-25T09:00:00.000Z',
      }),
    ],
    createdAt: CREATED_AT,
  });

  assert.deepEqual(
    proposed.pathway.steps.map((step) => step.kind),
    ['revisit'],
  );
});

test('pathway plan: a retained objective with no saved date falls back to the last visit', () => {
  const proposed = proposePathway({
    pathwayId: 'route_a',
    learnerId: 'learner_a',
    objectiveIds: ['obj_fractions'],
    mastery: [
      objectiveState({
        objectiveId: 'obj_fractions',
        state: 'retention_check_due',
        lastSeen: '2026-01-10T09:00:00.000Z',
      }),
    ],
    createdAt: CREATED_AT,
  });

  assert.equal(proposed.pathway.steps[0]?.rule.kind, 'retention');
  assert.equal(
    proposed.pathway.steps[0]?.rule.kind === 'retention'
      ? proposed.pathway.steps[0].rule.dueAt
      : null,
    '2026-01-10T09:00:00.000Z',
  );
});

test('pathway plan: an objective that needs refresh goes back to practise then confirm', () => {
  const proposed = proposePathway({
    pathwayId: 'route_a',
    learnerId: 'learner_a',
    objectiveIds: ['obj_fractions'],
    mastery: [objectiveState({ objectiveId: 'obj_fractions', state: 'refresh_needed' })],
    createdAt: CREATED_AT,
  });

  assert.deepEqual(
    proposed.pathway.steps.map((step) => step.kind),
    ['practise', 'confirm'],
  );
});

test('pathway plan: the route keeps the order it is given and drops a repeated objective', () => {
  const proposed = proposePathway({
    pathwayId: 'route_a',
    learnerId: 'learner_a',
    objectiveIds: ['obj_ratio', 'obj_fractions', 'obj_ratio'],
    mastery: [],
    createdAt: CREATED_AT,
  });

  assert.deepEqual(
    proposed.pathway.steps.map((step) => `${step.objectiveId}:${step.kind}`),
    ['obj_ratio:practise', 'obj_ratio:confirm', 'obj_fractions:practise', 'obj_fractions:confirm'],
  );
});

test('pathway plan: step ids are stable for the same arguments', () => {
  const args = {
    pathwayId: 'route_a',
    learnerId: 'learner_a',
    objectiveIds: ['obj_fractions'],
    mastery: [],
    createdAt: CREATED_AT,
  };
  const first = proposePathway(args);
  const second = proposePathway(args);

  assert.deepEqual(
    first.pathway.steps.map((step) => step.stepId),
    second.pathway.steps.map((step) => step.stepId),
  );
  assert.deepEqual(
    first.pathway.steps.map((step) => step.stepId),
    ['route_a:obj_fractions:practise', 'route_a:obj_fractions:confirm'],
  );
});

test('pathway plan: a caller may ask for a different number of correct answers', () => {
  const proposed = proposePathway({
    pathwayId: 'route_a',
    learnerId: 'learner_a',
    objectiveIds: ['obj_fractions'],
    mastery: [],
    createdAt: CREATED_AT,
    requiredCorrect: 0,
  });

  assert.equal(
    proposed.pathway.steps[0]?.rule.kind === 'practice_volume'
      ? proposed.pathway.steps[0].rule.requiredCorrect
      : null,
    1,
  );
});

test('pathway plan: no objectives means an empty route', () => {
  const proposed = proposePathway({
    pathwayId: 'route_a',
    learnerId: 'learner_a',
    objectiveIds: [],
    mastery: [],
    createdAt: CREATED_AT,
  });

  assert.deepEqual(proposed.pathway.steps, []);
  assert.deepEqual(proposed.progress, []);
});
