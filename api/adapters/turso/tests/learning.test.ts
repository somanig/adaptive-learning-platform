import test from 'node:test';
import assert from 'node:assert/strict';
import type { ObjectiveProgressRecord } from '../../../content/types/domain';
import { LearningEngine } from '../../../learning/engine';
import type { AttemptEvidence, MasteryRecord } from '../../../learning/ports';
import { TursoAttemptsReader, TursoMasteryStore } from '../learning';
import { FakeSqlClient, executeCount, queryRows } from './fakeSqlClient';

function makeProgress(): ObjectiveProgressRecord {
  return {
    objectiveId: 'objective-sample',
    status: 'evidence_gathering',
    attempts: 1,
    distinctEvidenceGroups: 1,
    guidedCorrect: 1,
    guidedTotal: 1,
    independentCorrect: 0,
    independentTotal: 0,
    transferCorrect: 0,
    transferTotal: 0,
    retentionCorrect: 0,
    retentionTotal: 0,
    skippedCount: 0,
    hintsUsed: 0,
    maxHintLevelUsed: 0,
    confidence: 'low',
    misconceptionTags: [],
    criteria: {
      sufficientEvidence: false,
      independenceMet: false,
      varietyMet: false,
      coverageMet: false,
      consistencyMet: false,
      transferMet: false,
      noUnresolvedContradiction: true,
    },
    evidenceGroupIds: ['group-sample'],
    hasHistoricalDemonstration: false,
    lastObservedAt: '2026-12-31T09:00:00.000Z',
    stateHistory: [],
    updatedAt: '2026-12-31T09:00:00.000Z',
  };
}

test('mastery store maps rows and writes one row per learner and objective', async () => {
  const record: MasteryRecord = {
    learnerId: 'learner-sample',
    objectiveId: 'objective-sample',
    state: 'evidence_gathering',
    evidenceCount: 1,
    lastSeen: '2026-12-31T09:00:00.000Z',
    nextReviewAt: null,
    strength: 0.25,
    progress: makeProgress(),
  };
  const client = new FakeSqlClient()
    .onExecute(/^INSERT INTO mastery/, () => executeCount(1))
    .onQuery(/FROM mastery WHERE learner_id = \? AND objective_id = \?/, () =>
      queryRows({
        learner_id: 'learner-sample',
        objective_id: 'objective-sample',
        state: 'evidence_gathering',
        evidence_count: 1,
        last_seen: '2026-12-31T09:00:00.000Z',
        next_review_at: null,
        strength: 0.25,
        progress_json: JSON.stringify(record.progress),
      }))
    .onQuery(/FROM mastery WHERE learner_id = \? ORDER BY objective_id ASC/, () => queryRows())
    .onQuery(/FROM mastery_applied_attempts WHERE learner_id = \? AND attempt_id = \?/, () =>
      queryRows({ attempt_id: 'attempt-sample' }))
    .onExecute(/^INSERT INTO mastery_applied_attempts/, () => executeCount(1));
  const store = new TursoMasteryStore(client);

  await store.saveMastery(record);
  const save = client.calls[0];
  assert.ok(save);
  assert.ok(save.sql.includes('ON CONFLICT(learner_id, objective_id) DO UPDATE SET'));
  assert.deepEqual(save.params, [
    'learner-sample', 'objective-sample', 'evidence_gathering', 1,
    '2026-12-31T09:00:00.000Z', null, 0.25, JSON.stringify(record.progress),
  ]);
  assert.equal(save.sql.includes('learner-sample'), false);

  assert.deepEqual(await store.getMastery('learner-sample', 'objective-sample'), record);
  assert.deepEqual(await store.listMasteryByLearner('learner-sample'), []);
  assert.equal(await store.hasProcessedAttempt('learner-sample', 'attempt-sample'), true);

  await store.markAttemptProcessed('learner-sample', 'attempt-sample');
  const mark = client.calls[4];
  assert.ok(mark);
  assert.ok(mark.sql.includes('ON CONFLICT(learner_id, attempt_id) DO NOTHING'));
  assert.equal(mark.params[0], 'learner-sample');
  assert.equal(mark.params[1], 'attempt-sample');
  assert.equal(typeof mark.params[2], 'string');
});

test('attempts reader is read-only and fails closed on the released flag', async () => {
  const client = new FakeSqlClient().onQuery(/FROM attempts a/, () =>
    queryRows(
      {
        id: 'attempt-sample',
        learner_id: 'learner-sample',
        generated_item_id: null,
        correct: 1,
        hints_used: 0,
        misconception_code: null,
        at: '2026-12-31T09:10:00.000Z',
        kind: 'check',
        objective_id: 'objective-sample',
        item_released: 1,
      },
      {
        id: 'attempt-generated',
        learner_id: 'learner-sample',
        generated_item_id: 'generated-sample',
        correct: 1,
        hints_used: 1,
        misconception_code: 'M1',
        at: '2026-12-31T09:00:00.000Z',
        kind: 'practice',
        objective_id: 'objective-sample',
        item_released: 0,
      },
    ));
  const reader = new TursoAttemptsReader(client);

  const attempts = await reader.listRecentAttempts('learner-sample', { limit: 5 });

  assert.equal(attempts.length, 2);
  assert.deepEqual(attempts[0], {
    attemptId: 'attempt-sample',
    learnerId: 'learner-sample',
    objectiveId: 'objective-sample',
    sessionKind: 'check',
    itemSource: 'bank',
    itemReleased: true,
    correct: true,
    hintsUsed: 0,
    misconceptionCode: undefined,
    at: '2026-12-31T09:10:00.000Z',
  });
  assert.equal(attempts[1]?.itemSource, 'generated');
  assert.equal(attempts[1]?.itemReleased, false);
  assert.equal(attempts[1]?.misconceptionCode, 'M1');
  assert.equal(client.calls.length, 1);
  const call = client.calls[0];
  assert.ok(call);
  assert.equal(call.kind, 'query');
  assert.ok(call.sql.includes('JOIN sessions s'));
  assert.ok(call.sql.includes('LEFT JOIN items i'));
  assert.equal(call.sql.includes('mastery'), false);
  assert.deepEqual(call.params, ['learner-sample', 5]);
});

test('mastery writes only through the learning engine MasteryStore', async () => {
  const client = new FakeSqlClient()
    .onQuery(/FROM mastery_applied_attempts WHERE learner_id = \? AND attempt_id = \?/, () => queryRows())
    .onQuery(/FROM mastery WHERE learner_id = \? AND objective_id = \?/, () => queryRows())
    .onExecute(/^INSERT INTO mastery/, () => executeCount(1))
    .onExecute(/^INSERT INTO mastery_applied_attempts/, () => executeCount(1));
  const engine = new LearningEngine(
    new TursoAttemptsReader(client),
    new TursoMasteryStore(client),
    undefined,
    undefined,
    () => new Date('2026-12-31T10:00:00.000Z'),
  );
  const attempt: AttemptEvidence = {
    attemptId: 'attempt-sample',
    learnerId: 'learner-sample',
    objectiveId: 'objective-sample',
    sessionKind: 'practice',
    itemSource: 'bank',
    itemReleased: true,
    correct: true,
    hintsUsed: 0,
    at: '2026-12-31T09:00:00.000Z',
  };

  const record = await engine.processAttempt(attempt);

  assert.equal(record.learnerId, 'learner-sample');
  const writes = client.calls.filter((call) => call.kind === 'execute');
  assert.equal(writes.length, 2);
  assert.ok(writes[0]?.sql.startsWith('INSERT INTO mastery\n'));
  assert.ok(writes[1]?.sql.startsWith('INSERT INTO mastery_applied_attempts'));
  for (const write of writes) {
    assert.equal(write.sql.includes('learner-sample'), false);
    assert.equal(write.params.includes('learner-sample'), true);
  }
});
