import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyProgress, masteryStrength, type MasteryRecord } from '../../learning';
import { createTestApp, requestJson, VALID_TOKEN } from './helpers';

// Made-up learner and objective data only. No real child data appears here.
const NOW = new Date('2026-03-01T09:00:00.000Z');

function masteryRecord(
  learnerId: string,
  objectiveId: string,
  nextReviewAt: string | null = null,
): MasteryRecord {
  const progress = {
    ...createEmptyProgress(objectiveId, '2026-02-01T00:00:00.000Z'),
    status: 'demonstrated_independently' as const,
    attempts: 3,
    evidenceScore: 0.9,
    hasHistoricalDemonstration: true,
    nextReviewDueAt: nextReviewAt ?? undefined,
  };
  return {
    learnerId,
    objectiveId,
    state: 'demonstrated_independently',
    evidenceCount: 3,
    lastSeen: progress.lastObservedAt,
    nextReviewAt,
    strength: masteryStrength(progress),
    progress,
  };
}

function appFor(subject = 'student-a') {
  return createTestApp({ subject, overrides: { now: () => NOW } });
}

test('study plan route: the signed-in child gets a plan for the focus they picked', async () => {
  const app = appFor();
  const response = await app.app.fetch(
    requestJson('/api/learning/study-plan?focusKind=strand&focusId=Whole%20Numbers', 'GET', VALID_TOKEN),
  );

  assert.equal(response.status, 200);
  const body = (await response.json()) as {
    learnerId: string;
    focus: { kind: string; id: string; label: string };
    title: string;
    steps: { stepId: string; objectiveId: string; title: string; kind: string; reason: string }[];
  };
  assert.equal(body.learnerId, 'student-a');
  assert.equal(body.focus.kind, 'strand');
  assert.equal(body.focus.id, 'Whole Numbers');
  assert.equal(body.title, 'Your plan: Whole Numbers');
  assert.ok(body.steps.length > 0);
  for (const step of body.steps) {
    assert.ok(step.objectiveId.length > 0);
    assert.ok(step.reason.length > 0);
  }
});

test('study plan route: the plan is the child of the token, never of the query', async () => {
  const app = appFor();
  const response = await app.app.fetch(
    requestJson(
      '/api/learning/study-plan?focusKind=objective&focusId=p1_number_bonds_10&learnerId=student-b',
      'GET',
      VALID_TOKEN,
    ),
  );

  assert.equal(response.status, 200);
  const body = (await response.json()) as { learnerId: string; steps: { objectiveId: string }[] };
  assert.equal(body.learnerId, 'student-a');
  assert.deepEqual(
    body.steps.map((step) => step.objectiveId),
    ['p1_number_bonds_10'],
  );
});

test('study plan route: something due for a revisit comes first', async () => {
  const app = appFor();
  await app.learning.saveMastery(masteryRecord('student-a', 'p1_add_sub_20', '2026-02-10T00:00:00.000Z'));

  const response = await app.app.fetch(
    requestJson('/api/learning/study-plan?focusKind=strand&focusId=Whole%20Numbers', 'GET', VALID_TOKEN),
  );

  assert.equal(response.status, 200);
  const body = (await response.json()) as { steps: { objectiveId: string; kind: string }[] };
  assert.deepEqual(body.steps[0], {
    stepId: 'plan-1',
    objectiveId: 'p1_add_sub_20',
    title: 'Making 10 to Add Within 20',
    kind: 'revisit',
    reason: 'You learned this a while ago. A short check keeps it fresh.',
  });
});

test('study plan route: a missing sign-in is refused', async () => {
  const app = appFor();
  const response = await app.app.fetch(
    requestJson('/api/learning/study-plan?focusKind=strand&focusId=Whole%20Numbers', 'GET', null),
  );

  assert.equal(response.status, 401);
});

test('study plan route: only a student reads a study plan', async () => {
  for (const subject of ['guardian-a', 'reviewer-a', 'admin-a']) {
    const app = appFor(subject);
    const response = await app.app.fetch(
      requestJson('/api/learning/study-plan?focusKind=strand&focusId=Whole%20Numbers', 'GET', VALID_TOKEN),
    );
    assert.equal(response.status, 403, `${subject} should not read a study plan`);
  }
});

test('study plan route: a focus that is not real is a bad request, not an empty plan', async () => {
  const app = appFor();
  const cases = [
    '/api/learning/study-plan',
    '/api/learning/study-plan?focusKind=strand',
    '/api/learning/study-plan?focusId=Whole%20Numbers',
    '/api/learning/study-plan?focusKind=topic&focusId=Whole%20Numbers',
    '/api/learning/study-plan?focusKind=strand&focusId=Underwater%20Basket%20Weaving',
    '/api/learning/study-plan?focusKind=objective&focusId=p9_not_real',
  ];

  for (const path of cases) {
    const response = await app.app.fetch(requestJson(path, 'GET', VALID_TOKEN));
    assert.equal(response.status, 400, `${path} should be refused`);
    const body = (await response.json()) as { error?: string };
    assert.equal(body.error, 'bad_request');
  }
});
