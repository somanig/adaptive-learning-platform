import assert from 'node:assert/strict';
import test from 'node:test';
import { LearningEngine } from '../engine';
import {
  MemoryAttemptsReader,
  MemoryMasteryStore,
  MemoryQuestionChooser,
} from '../memory';
import { makeAttempt } from './helpers';
test('memory: attempt reader keeps one copy per attempt id and returns newest first', async () => {
  const reader = new MemoryAttemptsReader();
  assert.equal(reader.addAttempt(makeAttempt({ attemptId: 'a1', at: '2026-01-01T00:00:00.000Z' })), true);
  assert.equal(reader.addAttempt(makeAttempt({ attemptId: 'a1', at: '2026-01-01T00:00:00.000Z' })), false);
  reader.addAttempt(makeAttempt({ attemptId: 'a2', at: '2026-01-02T00:00:00.000Z' }));
  const recent = await reader.listRecentAttempts('learner_a');
  assert.deepEqual(recent.map((attempt) => attempt.attemptId), ['a2', 'a1']);
  assert.deepEqual(await reader.listRecentAttempts('learner_other'), []);
});
test('memory: mastery store returns defensive copies and tracks processed attempts', async () => {
  const store = new MemoryMasteryStore();
  const reader = new MemoryAttemptsReader();
  const learning = new LearningEngine(reader, store, new MemoryQuestionChooser([]));
  const record = await learning.processAttempt(makeAttempt({ attemptId: 'a1' }));
  const fetched = await store.getMastery('learner_a', 'p1_number_bonds_10');
  assert.ok(fetched);
  assert.equal(fetched.evidenceCount, record.evidenceCount);
  fetched.progress.attempts = 99;
  const again = await store.getMastery('learner_a', 'p1_number_bonds_10');
  assert.notEqual(again?.progress.attempts, 99);
  assert.equal(await store.hasProcessedAttempt('learner_a', 'a1'), true);
  assert.equal(await store.hasProcessedAttempt('learner_b', 'a1'), false);
  assert.deepEqual(await store.listMasteryByLearner('learner_b'), []);
});
