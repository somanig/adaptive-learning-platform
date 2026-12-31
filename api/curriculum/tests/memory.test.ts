import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryCurriculumStore } from '../memory';
import type { ObjectiveRow } from '../ports';

const objective: ObjectiveRow = {
  id: 'X-1',
  levelId: 'maths-p1',
  strandId: 'maths-number-and-algebra',
  code: 'X-1',
  title: 'Sample objective',
  syllabusRef: null,
};

test('memory store upserts by key and returns copies', async () => {
  const store = new MemoryCurriculumStore();
  await store.upsertObjective(objective);
  const read = await store.getObjective('X-1');
  assert.deepEqual(read, objective);
  if (read) read.title = 'changed outside';
  assert.equal((await store.getObjective('X-1'))?.title, 'Sample objective');

  await store.upsertObjective({ ...objective, title: 'Updated objective' });
  assert.equal((await store.getObjective('X-1'))?.title, 'Updated objective');
  assert.equal((await store.listObjectives()).length, 1);
  assert.equal((await store.getObjective('missing')), null);
});

test('memory store maps one pilot topic once and reports counts', async () => {
  const store = new MemoryCurriculumStore();
  await store.upsertObjective(objective);
  await store.upsertLegacyTopicMapping({ pilotTopicId: 'sg-math-p6-average', objectiveId: 'X-1' });
  await store.upsertLegacyTopicMapping({ pilotTopicId: 'sg-math-p6-average', objectiveId: 'X-1' });
  const mappings = await store.listLegacyTopicMappings();
  assert.equal(mappings.length, 1);
  assert.equal((await store.getLegacyTopicMapping('sg-math-p6-average'))?.objectiveId, 'X-1');
  assert.equal((await store.getLegacyTopicMapping('sg-math-p6-unknown')), null);
  assert.deepEqual(await store.countRows(), {
    subjects: 0,
    levels: 0,
    strands: 0,
    objectives: 1,
    legacyTopicMappings: 1,
  });
});
