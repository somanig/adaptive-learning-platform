import assert from 'node:assert/strict';
import test from 'node:test';
import { applyAttempt, recordAttempt } from '../mastery';
import { InMemoryLearningStore } from '../memory';
import type { LearningAttempt } from '../types';

function attempt(overrides: Partial<LearningAttempt> = {}): LearningAttempt {
  return {
    id: 'a1',
    learnerId: 'learner-1',
    objectiveId: 'objective-1',
    sessionKind: 'practice',
    itemSource: 'generated',
    correct: true,
    hintsUsed: 0,
    occurredAt: '2026-12-31T10:00:00.000Z',
    ...overrides,
  };
}

test('generated practice builds evidence but never confirms mastery', () => {
  let state = null;
  for (let index = 1; index <= 5; index += 1) {
    const result = applyAttempt(state, attempt({ id: `practice-${index}` }));
    state = result.mastery;
  }
  assert.equal(state?.state, 'approaching');
  assert.equal(state?.generatedPracticeCount, 5);
});

test('only a correct unassisted reviewed-bank check confirms mastery', () => {
  const practice = applyAttempt(null, attempt());
  const generatedCheck = applyAttempt(practice.mastery, attempt({
    id: 'generated-check', sessionKind: 'check', itemSource: 'generated',
  }));
  assert.notEqual(generatedCheck.mastery.state, 'mastered');
  const supportedCheck = applyAttempt(generatedCheck.mastery, attempt({
    id: 'supported-check', sessionKind: 'check', itemSource: 'reviewed_bank', hintsUsed: 1,
  }));
  assert.notEqual(supportedCheck.mastery.state, 'mastered');
  const verified = applyAttempt(supportedCheck.mastery, attempt({
    id: 'reviewed-check', sessionKind: 'check', itemSource: 'reviewed_bank',
  }));
  assert.equal(verified.mastery.state, 'mastered');
});

test('a later incorrect reviewed check schedules a revisit without a streak penalty', () => {
  const mastered = applyAttempt(null, attempt({
    sessionKind: 'check', itemSource: 'reviewed_bank',
  })).mastery;
  const revisit = applyAttempt(mastered, attempt({
    id: 'revisit', sessionKind: 'check', itemSource: 'reviewed_bank', correct: false,
  }));
  assert.equal(revisit.mastery.state, 'refresh_due');
});

test('recordAttempt ignores a duplicate attempt id', async () => {
  const store = new InMemoryLearningStore();
  const first = attempt();
  const reader = {
    listAttempts: async (learnerId: string, objectiveId: string) => store.listAttempts(learnerId, objectiveId),
  };
  const current = applyAttempt(null, attempt({ id: 'prior' })).mastery;
  await store.appendAttempt(first);
  await store.putMastery(current);
  const result = await recordAttempt(reader, store, first);
  assert.equal(result.reason, 'Duplicate attempt ignored.');
  assert.equal(result.mastery.state, 'developing');
});
