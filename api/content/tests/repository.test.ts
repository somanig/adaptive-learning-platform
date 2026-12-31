import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryContentStore } from '../memory';
import { ContentRepository } from '../repository';
import { getStaticFallbackPublicRecords } from '../lib/questionBankPolicy';

test('repository resolves curriculum and stored item lookups', async () => {
  const store = new MemoryContentStore();
  const repository = new ContentRepository(store);
  const objective = repository.getCurriculum()[0];
  assert.ok(objective);
  assert.equal(repository.getObjective(objective.id)?.id, objective.id);
  await store.putItem({
    id: 'repository-item-1', objectiveId: objective.id, source: 'bank', difficulty: 2,
    stem: 'A sample stem.', format: 'short_answer', status: 'approved', version: 1,
  });
  assert.equal((await repository.getItem('repository-item-1')).source, 'store');
  assert.equal((await repository.getItem('missing')).source, 'not_found');
});

test('repository resolves a known static fallback question through eligibility policy', () => {
  const repository = new ContentRepository(new MemoryContentStore());
  const known = getStaticFallbackPublicRecords()[0];
  assert.ok(known);
  assert.deepEqual(repository.findStaticQuestion(known.questionId), known);
});
