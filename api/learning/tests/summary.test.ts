import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryMasteryStore } from '../memory';
import { createEmptyProgress } from '../progress';
import { summarizeLearnerProgress } from '../summary';
import type { MasteryRecord } from '../ports';

function masteryRecord(learnerId: string, objectiveId: string, status: MasteryRecord['state'], nextReviewAt: string | null): MasteryRecord {
  const progress = {
    ...createEmptyProgress(objectiveId, '2026-01-01T00:00:00.000Z'),
    status, attempts: 2, evidenceScore: 0.6, nextReviewDueAt: nextReviewAt ?? undefined,
    hasHistoricalDemonstration: status === 'demonstrated_independently',
  };
  return { learnerId, objectiveId, state: status, evidenceCount: progress.attempts, lastSeen: progress.lastObservedAt, nextReviewAt, strength: 0.6, progress };
}

test('summary: student progress uses calm labels and sets revisit prompts from next_review_at', async () => {
  const store = new MemoryMasteryStore();
  await store.saveMastery(masteryRecord('learner_a', 'p1_number_bonds_10', 'demonstrated_independently', '2026-01-11T00:00:00.000Z'));
  await store.saveMastery(masteryRecord('learner_a', 'p1_add_sub_20', 'approaching_independent', null));
  const beforeDue = await summarizeLearnerProgress(store, 'learner_a', 'learner_a', '2026-01-10T00:00:00.000Z');
  assert.deepEqual(beforeDue.revisitPrompts, []);
  assert.equal(beforeDue.objectives.length, 2);
  assert.equal(beforeDue.objectives.find((view) => view.objectiveId === 'p1_number_bonds_10')?.label, 'Great progress');
  assert.equal(beforeDue.objectives.find((view) => view.objectiveId === 'p1_add_sub_20')?.label, 'Building confidence');
  assert.equal(beforeDue.objectives.some((view) => view.label === 'Demonstrated independently'), false);
  const due = await summarizeLearnerProgress(store, 'learner_a', 'learner_a', '2026-01-11T00:00:00.000Z');
  assert.deepEqual(due.revisitPrompts, [{ objectiveId: 'p1_number_bonds_10', nextReviewAt: '2026-01-11T00:00:00.000Z' }]);
  assert.equal(due.objectives.find((view) => view.objectiveId === 'p1_number_bonds_10')?.label, 'Ready to revisit');
});

test('summary: another learner cannot read this learner progress', async () => {
  const store = new MemoryMasteryStore();
  await store.saveMastery(masteryRecord('learner_a', 'p1_number_bonds_10', 'approaching_independent', null));
  await assert.rejects(summarizeLearnerProgress(store, 'learner_b', 'learner_a', '2026-01-01T00:00:00.000Z'), /only read their own mastery/);
});
