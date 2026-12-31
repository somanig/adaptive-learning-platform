import assert from 'node:assert/strict';
import test from 'node:test';
import { CURRICULUM_OBJECTIVES, getObjectiveById, getObjectivesForLearner, pathwaysForLevel } from '../data/curriculum';

test('curriculum exposes the complete copied objective catalogue', () => {
  assert.ok(CURRICULUM_OBJECTIVES.length > 0);
  assert.equal(new Set(CURRICULUM_OBJECTIVES.map((objective) => objective.id)).size, CURRICULUM_OBJECTIVES.length);
});

test('curriculum lookup returns a known objective and learner cohort', () => {
  const first = CURRICULUM_OBJECTIVES[0];
  assert.ok(first);
  assert.equal(getObjectiveById(first.id)?.id, first.id);
  assert.ok(getObjectivesForLearner(first.level, first.pathway).some((objective) => objective.id === first.id));
});

test('P5 and P6 pathway choices retain Standard and Foundation', () => {
  assert.deepEqual(pathwaysForLevel('P5'), ['Standard', 'Foundation']);
  assert.deepEqual(pathwaysForLevel('P6'), ['Standard', 'Foundation']);
});
