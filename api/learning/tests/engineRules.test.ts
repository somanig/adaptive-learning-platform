import assert from 'node:assert/strict';
import test from 'node:test';
import { CURRICULUM_OBJECTIVES } from '../../content/data/curriculum';
import { DEFAULT_ADAPTIVE_CONFIG } from '../config';
import { LearningEngine } from '../engine';
import { MemoryAttemptsReader, MemoryMasteryStore, MemoryQuestionChooser } from '../memory';
import type { AttemptEvidence } from '../ports';
import { makeAttempt } from './helpers';
function engine() {
  const reader = new MemoryAttemptsReader();
  const store = new MemoryMasteryStore();
  return {
    reader, store,
    engine: new LearningEngine(reader, store, new MemoryQuestionChooser(), DEFAULT_ADAPTIVE_CONFIG,
      () => new Date('2026-01-15T00:00:00.000Z')),
  };
}
const checkAttempts: AttemptEvidence[] = [
  makeAttempt({ attemptId: 'c1', sessionKind: 'check', itemSource: 'bank', itemReleased: true, mode: 'guided', evidenceGroupId: 'g1', at: '2026-01-01T00:00:00.000Z' }),
  makeAttempt({ attemptId: 'c2', sessionKind: 'check', itemSource: 'bank', itemReleased: true, mode: 'independent', evidenceGroupId: 'g2', at: '2026-01-02T00:00:00.000Z' }),
  makeAttempt({ attemptId: 'c3', sessionKind: 'check', itemSource: 'bank', itemReleased: true, mode: 'transfer', evidenceGroupId: 'g3', at: '2026-01-03T00:00:00.000Z' }),
];
test('interface: duplicate attempt does not double count', async () => {
  const { reader, store, engine: learning } = engine();
  reader.addAttempt(makeAttempt({ attemptId: 'a1', at: '2026-01-01T00:00:00.000Z' }));
  await learning.syncLearner('learner_a');
  await learning.syncLearner('learner_a');
  await learning.processAttempt(makeAttempt({ attemptId: 'a1', at: '2026-01-01T00:00:00.000Z' }));
  const records = await store.listMasteryByLearner('learner_a');
  assert.equal(records.length, 1);
  assert.equal(records[0]?.evidenceCount, 1);
  assert.equal(records[0]?.progress.attempts, 1);
});
test('interface: practice method metadata survives attempt ingestion into objective progress', async () => {
  const { reader, engine: learning } = engine();
  const methods = [
    'visual', 'guided', 'independent', 'error-detective',
    'puzzle', 'real-world', 'two-ways', 'mastery',
  ] as const;
  methods.forEach((practiceMethod, index) => {
    reader.addAttempt(makeAttempt({
      attemptId: 'method_' + index,
      practiceMethod,
      evidenceGroupId: 'method_group_' + index,
      at: new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
    }));
  });
  const records = await learning.syncLearner('learner_a');
  assert.equal(records.length, 1);
  assert.deepEqual(records[0]?.progress.practiceMethodsUsed, [...methods]);
});

test('interface: invalid practice method metadata is rejected', async () => {
  const { engine: learning } = engine();
  const invalid = makeAttempt({ attemptId: 'bad_method' }) as unknown as Record<string, unknown>;
  invalid.practiceMethod = 'invented-method';
  await assert.rejects(
    learning.processAttempt(invalid as never),
    /Unknown practice method/,
  );
});

test('interface: empty history gives the first objective', async () => {
  const { engine: learning } = engine();
  const recommendation = await learning.recommendNext('learner_a', 'learner_a', { grade: 'P1', pathway: 'Core' });
  const expected = CURRICULUM_OBJECTIVES.filter((obj) => obj.level === 'P1' && obj.pathway === 'Core')
    .sort((left, right) => left.code.localeCompare(right.code))[0];
  assert.ok(expected);
  assert.equal(recommendation.objective.id, expected.id);
  assert.equal(recommendation.ruleId, 'RULE_NEW_OBJECTIVE');
  assert.equal(recommendation.reasonType, 'next_ready');
});
test('interface: revisit date is set after a released check confirms mastery', async () => {
  const { engine: learning } = engine();
  let record = await learning.processAttempt(checkAttempts[0]!);
  record = await learning.processAttempt(checkAttempts[1]!);
  record = await learning.processAttempt(checkAttempts[2]!);
  assert.equal(record.state, 'demonstrated_independently');
  assert.equal(record.nextReviewAt, '2026-01-13T00:00:00.000Z');
  assert.equal(record.progress.hasHistoricalDemonstration, true);
  const viewed = await learning.getMastery('learner_a', 'learner_a', 'p1_number_bonds_10');
  assert.equal(viewed?.state, 'retention_check_due');
  const summary = await learning.getProgressSummary('learner_a', 'learner_a');
  assert.deepEqual(summary.revisitPrompts, [
    { objectiveId: 'p1_number_bonds_10', nextReviewAt: '2026-01-13T00:00:00.000Z' },
  ]);
});
test('interface: practice and generated items move towards mastery but never confirm it', async () => {
  const variants = [
    { sessionKind: 'practice' as const, itemSource: 'bank' as const, itemReleased: true },
    { sessionKind: 'practice' as const, itemSource: 'generated' as const, itemReleased: false },
    { sessionKind: 'check' as const, itemSource: 'generated' as const, itemReleased: false },
    { sessionKind: 'check' as const, itemSource: 'bank' as const, itemReleased: false },
  ];
  for (const variant of variants) {
    const { engine: learning } = engine();
    let record = await learning.processAttempt({ ...checkAttempts[0]!, ...variant, attemptId: 'v1' });
    record = await learning.processAttempt({ ...checkAttempts[1]!, ...variant, attemptId: 'v2' });
    record = await learning.processAttempt({ ...checkAttempts[2]!, ...variant, attemptId: 'v3' });
    assert.notEqual(record.state, 'demonstrated_independently');
    assert.equal(record.state, 'approaching_independent');
    assert.equal(record.nextReviewAt, null);
    assert.equal(record.progress.hasHistoricalDemonstration, false);
    assert.equal(record.evidenceCount, 3);
    assert.ok(record.strength > 0);
  }
});
test('interface: another learner progress is refused', async () => {
  const { engine: learning } = engine();
  await learning.processAttempt(checkAttempts[0]!);
  await assert.rejects(learning.getProgressSummary('learner_b', 'learner_a'), /only read their own mastery/);
  await assert.rejects(learning.getMastery('learner_b', 'learner_a', 'p1_number_bonds_10'), /only read their own mastery/);
  await assert.rejects(
    learning.recommendNext('learner_b', 'learner_a', { grade: 'P1', pathway: 'Core' }),
    /only read their own mastery/,
  );
  const own = await learning.getProgressSummary('learner_a', 'learner_a');
  assert.equal(own.learnerId, 'learner_a');
  assert.equal(own.objectives.length, 1);
});
