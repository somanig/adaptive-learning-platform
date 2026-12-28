import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBulkGenerationPlan, transitionBulkGenerationJob } from '../server/services/questionGenerationBatch';
import type { LearningObjective } from '../src/types/domain';

function objective(id: string, status = 'validated'): LearningObjective {
  return {
    id,
    initialReviewStatus: status,
    officialTopicId: 'topic-1',
    contentOrigin: 'syllabus_2025_curated',
  } as unknown as LearningObjective;
}

test('plans bounded generation only for validated and curriculum-mapped objectives', () => {
  const plan = buildBulkGenerationPlan({
    objectives: [objective('ready'), objective('draft', 'draft'), {
      ...objective('legacy'),
      officialTopicId: undefined,
      contentOrigin: 'legacy_demo_needs_remapping',
    }],
    existingDraftCounts: {},
    requestedMaxItems: 3,
    dailyRemaining: 5,
    createdAt: '2026-12-28T00:00:00.000Z',
  });
  assert.equal(plan.tasks.length, 3);
  assert.ok(plan.tasks.every((task) => task.objectiveId === 'ready'));
  assert.equal(plan.skippedObjectives.length, 2);
  assert.equal(plan.limits.plannedItems, 3);
  assert.equal(plan.coverage.length, 70, 'coverage reports all ten difficulty levels across all seven purposes even when the batch cap is reached');
  assert.deepEqual([...new Set(plan.coverage.map((item) => item.difficultyLevel))], [1,2,3,4,5,6,7,8,9,10]);
});

test('respects per-job, per-day and per-objective target caps', () => {
  const plan = buildBulkGenerationPlan({
    objectives: [objective('one'), objective('two')],
    existingDraftCounts: {},
    targetPerObjectivePurpose: 5,
    requestedMaxItems: 50,
    dailyRemaining: 2,
  });
  assert.equal(plan.tasks.length, 2);
  assert.equal(new Set(plan.tasks.map((task) => task.objectiveId)).size, 2, 'early batches spread across objectives before deeper variants');
  assert.equal(plan.limits.maxItemsPerJob, 50);
  assert.equal(plan.limits.dailyRemaining, 2);
});

test('published questions count toward coverage and prevent duplicate replenishment', () => {
  const counts = Object.fromEntries(
    Array.from({ length: 10 }, (_, index) => index + 1).flatMap((difficultyLevel) =>
      ['diagnostic_broad', 'diagnostic_targeted', 'teaching', 'guided_practice', 'independent_check', 'transfer', 'retention_check']
        .map((purpose) => [`one:${purpose}:d${difficultyLevel}`, 1]),
    ),
  );
  const plan = buildBulkGenerationPlan({
    objectives: [objective('one')],
    existingDraftCounts: {},
    existingPublishedCounts: counts,
    existingReservedCounts: { 'one:guided_practice:d1': 1 },
    dailyRemaining: 25,
  });
  assert.equal(plan.tasks.length, 0);
  const guidedLevelOne = plan.coverage.find((row) => row.purpose === 'guided_practice' && row.difficultyLevel === 1)!;
  assert.equal(guidedLevelOne.existingPublished, 1);
  assert.equal(guidedLevelOne.existingItems, 2);
  assert.equal(guidedLevelOne.existingReserved, 1);
});

test('enforces legal job lifecycle transitions', () => {
  assert.equal(transitionBulkGenerationJob({
    currentStatus: 'queued', action: 'start', completedItems: 0, failedItems: 0, totalItems: 2,
  }), 'processing');
  assert.equal(transitionBulkGenerationJob({
    currentStatus: 'processing', action: 'complete', completedItems: 1, failedItems: 1, totalItems: 2,
  }), 'completed_with_errors');
  assert.throws(() => transitionBulkGenerationJob({
    currentStatus: 'completed', action: 'start', completedItems: 2, failedItems: 0, totalItems: 2,
  }), /JOB_NOT_STARTABLE/);
});
