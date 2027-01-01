import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryPathwayStore } from '../memory';
import type { PathwayEvidence } from '../pathwayEvidence';
import { proposePathway, type ProposedPathway, type StudentPathway } from '../pathwayPlan';
import {
  applyPathwayEvidence,
  finishStep,
  nextStep,
  pathwayCompletion,
  skipStep,
} from '../pathwayProgress';
import { makeAttempt } from './helpers';

const NOW = '2026-02-01T09:00:00.000Z';
const LATER = '2026-02-02T09:00:00.000Z';

function route(): ProposedPathway {
  return proposePathway({
    pathwayId: 'route_a',
    learnerId: 'learner_a',
    objectiveIds: ['obj_fractions'],
    mastery: [],
    createdAt: NOW,
  });
}

function releasedChecks(count: number, at = NOW): PathwayEvidence['attempts'] {
  return Array.from({ length: count }, (_value, index) =>
    makeAttempt({
      attemptId: `check_${index}_${at}`,
      objectiveId: 'obj_fractions',
      sessionKind: 'check',
      itemSource: 'bank',
      itemReleased: true,
      correct: true,
      at,
    }),
  );
}

function evidenceWith(attempts: PathwayEvidence['attempts'], nowIso = LATER): PathwayEvidence {
  return { attempts, mastery: [], nowIso };
}

test('pathway progress: a required practise step refuses to finish without the evidence', () => {
  const { pathway, progress } = route();
  const decision = finishStep(pathway, progress, pathway.steps[0]!.stepId, evidenceWith([]));

  assert.equal(decision.ok, false);
  assert.equal(decision.ok === false ? decision.reason : '', '0 of 3 correct answers saved for this objective.');
});

test('pathway progress: a required practise step finishes at the third correct answer', () => {
  const { pathway, progress } = route();
  const threeCorrect = releasedChecks(0).concat(
    Array.from({ length: 3 }, (_value, index) =>
      makeAttempt({
        attemptId: `practice_${index}`,
        objectiveId: 'obj_fractions',
        sessionKind: 'practice',
        itemSource: 'generated',
        correct: true,
        at: NOW,
      }),
    ),
  );
  const decision = finishStep(pathway, progress, pathway.steps[0]!.stepId, evidenceWith(threeCorrect));

  assert.equal(decision.ok, true);
  const finished = decision.ok ? decision.progress : [];
  assert.equal(finished[0]?.status, 'finished');
  assert.equal(finished[0]?.finishedAt, LATER);
  assert.equal(finished[1]?.status, 'open');
});

test('pathway progress: the confirm step waits for a released bank check, not practice', () => {
  const { pathway, progress } = route();
  const threeCorrect = Array.from({ length: 3 }, (_value, index) =>
    makeAttempt({
      attemptId: `practice_${index}`,
      objectiveId: 'obj_fractions',
      sessionKind: 'practice',
      itemSource: 'generated',
      correct: true,
      at: NOW,
    }),
  );
  const afterPractise = applyPathwayEvidence(pathway, progress, evidenceWith(threeCorrect));
  const practiceOnly = [...threeCorrect];
  const decision = finishStep(
    pathway,
    afterPractise,
    pathway.steps[1]!.stepId,
    evidenceWith(practiceOnly),
  );

  assert.equal(decision.ok, false);
  assert.match(decision.ok === false ? decision.reason : '', /check session/);
  assert.equal(afterPractise[1]?.status, 'open');
});

test('pathway progress: a locked step cannot be finished before the required step', () => {
  const { pathway, progress } = route();
  const decision = finishStep(pathway, progress, pathway.steps[1]!.stepId, evidenceWith(releasedChecks(1)));

  assert.equal(decision.ok, false);
  assert.equal(decision.ok === false ? decision.reason : '', 'Finish the required step before this one.');
});

test('pathway progress: applying evidence finishes the practise step and opens the next one', () => {
  const { pathway, progress } = route();
  const threeCorrect = Array.from({ length: 3 }, (_value, index) =>
    makeAttempt({
      attemptId: `practice_${index}`,
      objectiveId: 'obj_fractions',
      sessionKind: 'practice',
      itemSource: 'generated',
      correct: true,
      at: NOW,
    }),
  );
  const applied = applyPathwayEvidence(pathway, progress, evidenceWith(threeCorrect));

  assert.equal(applied[0]?.status, 'finished');
  assert.equal(applied[1]?.status, 'open');
  assert.equal(nextStep(applied)?.kind, 'confirm');
});

test('pathway progress: applying evidence cannot finish a required step twice over', () => {
  const { pathway, progress } = route();
  const threeCorrect = Array.from({ length: 3 }, (_value, index) =>
    makeAttempt({
      attemptId: `practice_${index}`,
      objectiveId: 'obj_fractions',
      correct: true,
      at: NOW,
    }),
  );
  const first = applyPathwayEvidence(pathway, progress, evidenceWith(threeCorrect));
  const second = applyPathwayEvidence(pathway, first, evidenceWith(threeCorrect, '2026-02-05T09:00:00.000Z'));

  assert.equal(second[0]?.finishedAt, LATER);
});

test('pathway progress: finishing the same step twice keeps the first time', () => {
  const { pathway, progress } = route();
  const threeCorrect = Array.from({ length: 3 }, (_value, index) =>
    makeAttempt({ attemptId: `practice_${index}`, objectiveId: 'obj_fractions', correct: true, at: NOW }),
  );
  const first = finishStep(pathway, progress, pathway.steps[0]!.stepId, evidenceWith(threeCorrect));
  const again = finishStep(
    pathway,
    first.ok ? first.progress : [],
    pathway.steps[0]!.stepId,
    evidenceWith(threeCorrect, '2026-02-09T09:00:00.000Z'),
  );

  assert.equal(again.ok, true);
  assert.equal(again.ok ? again.progress[0]?.finishedAt : null, LATER);
});

test('pathway progress: the route is complete only when every required step is finished', () => {
  const { pathway, progress } = route();
  const threeCorrect = Array.from({ length: 3 }, (_value, index) =>
    makeAttempt({ attemptId: `practice_${index}`, objectiveId: 'obj_fractions', correct: true, at: NOW }),
  );
  const afterPractise = applyPathwayEvidence(pathway, progress, evidenceWith(threeCorrect));
  assert.deepEqual(pathwayCompletion(afterPractise), {
    completed: false,
    finishedRequired: 1,
    totalRequired: 2,
    remaining: [afterPractise[1]!],
  });

  const afterCheck = applyPathwayEvidence(pathway, afterPractise, evidenceWith(releasedChecks(1)));
  assert.deepEqual(pathwayCompletion(afterCheck), {
    completed: true,
    finishedRequired: 2,
    totalRequired: 2,
    remaining: [],
  });
  assert.equal(nextStep(afterCheck), null);
});

test('pathway progress: a required step cannot be skipped', () => {
  const { pathway, progress } = route();
  const decision = skipStep(pathway, progress, pathway.steps[0]!.stepId, LATER);

  assert.equal(decision.ok, false);
  assert.equal(decision.ok === false ? decision.reason : '', 'A required step cannot be skipped.');
});

test('pathway progress: an optional step can be skipped and does not block the route', () => {
  const proposed = route();
  const optionalStep = { ...proposed.pathway.steps[0]!, required: false, stepId: 'route_a:optional' };
  const pathway: StudentPathway = {
    ...proposed.pathway,
    steps: [optionalStep, ...proposed.pathway.steps],
  };
  const progress = [
    { ...optionalStep, status: 'open' as const, finishedAt: null, evidence: null },
    ...proposed.progress,
  ];
  const skipped = skipStep(pathway, progress, optionalStep.stepId, LATER);

  assert.equal(skipped.ok, true);
  const after = skipped.ok ? skipped.progress : [];
  assert.equal(after[0]?.status, 'skipped');
  assert.equal(after[1]?.status, 'open');
});

test('pathway progress: an unknown step is refused', () => {
  const { pathway, progress } = route();

  assert.equal(finishStep(pathway, progress, 'route_a:missing', evidenceWith([])).ok, false);
  assert.equal(skipStep(pathway, progress, 'route_a:missing', LATER).ok, false);
});

test('pathway progress: a skipped step cannot be finished later', () => {
  const proposed = route();
  const optionalStep = { ...proposed.pathway.steps[0]!, required: false, stepId: 'route_a:optional' };
  const pathway: StudentPathway = { ...proposed.pathway, steps: [optionalStep] };
  const progress = [{ ...optionalStep, status: 'skipped' as const, finishedAt: LATER, evidence: null }];

  assert.equal(finishStep(pathway, progress, optionalStep.stepId, evidenceWith([])).ok, false);
});

test('pathway progress: the memory store keeps one learner route and hides it from another', async () => {
  const store = new MemoryPathwayStore();
  const proposed = route();
  await store.savePathway(proposed);
  await store.savePathway(
    proposePathway({
      pathwayId: 'route_b',
      learnerId: 'learner_a',
      objectiveIds: ['obj_ratio'],
      mastery: [],
      createdAt: LATER,
    }),
  );

  const found = await store.getPathway('learner_a', 'route_a');
  assert.equal(found?.pathway.pathwayId, 'route_a');
  assert.deepEqual(found?.progress, proposed.progress);
  assert.equal((await store.getPathway('learner_b', 'route_a')), null);
  assert.deepEqual(
    (await store.listPathwaysByLearner('learner_a')).map((entry) => entry.pathway.pathwayId),
    ['route_b', 'route_a'],
  );
  assert.deepEqual(await store.listPathwaysByLearner('learner_b'), []);
});
