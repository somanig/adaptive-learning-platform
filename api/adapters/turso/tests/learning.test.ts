import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import type { MasteryRecord } from '../../../learning/ports';
import type { ObjectiveProgressRecord } from '../../../content/types/domain';
import type { PracticeAttempt, PracticeSession } from '../../../practice/ports';
import { TursoContentStore } from '../content';
import { TursoPracticeStore } from '../practice';
import { TursoAttemptsReader, TursoMasteryStore } from '../learning';
import { openTestDatabase, type TestDatabase } from './tursoTestDb';

let db: TestDatabase;
let reader: TursoAttemptsReader;
let mastery: TursoMasteryStore;

before(async () => {
  db = await openTestDatabase();
  reader = new TursoAttemptsReader(db.sql);
  mastery = new TursoMasteryStore(db.sql);
});

after(() => db.close());

const session: PracticeSession = {
  id: 'session-synthetic-1',
  learnerId: 'learner-synthetic-1',
  kind: 'check',
  objectiveId: 'objective-synthetic-1',
  startedAt: '2026-12-31T09:00:00.000Z',
  endedAt: null,
};

function makeAttempt(overrides: Partial<PracticeAttempt> = {}): PracticeAttempt {
  return {
    id: 'attempt-synthetic-1',
    sessionId: 'session-synthetic-1',
    learnerId: 'learner-synthetic-1',
    itemId: 'item-synthetic-1',
    generatedItemId: null,
    response: '5',
    correct: true,
    outcome: 'correct',
    timeMs: 1200,
    hintsUsed: 0,
    misconceptionCode: null,
    at: '2026-12-31T09:01:00.000Z',
    ...overrides,
  };
}

test('attempts reader joins session kind and bank release status, newest first', async () => {
  const content = new TursoContentStore(db.sql);
  await content.putItem({
    id: 'item-synthetic-1', objectiveId: 'objective-synthetic-1', source: 'bank',
    difficulty: 3, stem: 'What is 2 + 3?', format: 'numeric', status: 'released', version: 1,
  });
  const practice = new TursoPracticeStore(db.sql);
  await practice.createSession(session);
  await practice.createAttemptIfAbsent(makeAttempt());
  await practice.createAttemptIfAbsent(makeAttempt({
    id: 'attempt-synthetic-2', itemId: null, generatedItemId: 'generated-synthetic-1',
    correct: false, outcome: 'incorrect', misconceptionCode: 'addition_slip',
    at: '2026-12-31T09:02:00.000Z',
  }));
  await practice.createAttemptIfAbsent(makeAttempt({
    id: 'attempt-synthetic-3', learnerId: 'learner-synthetic-other',
    at: '2026-12-31T09:03:00.000Z',
  }));

  const recent = await reader.listRecentAttempts('learner-synthetic-1');
  assert.equal(recent.length, 2);
  assert.deepEqual(recent[0], {
    attemptId: 'attempt-synthetic-2',
    learnerId: 'learner-synthetic-1',
    objectiveId: 'objective-synthetic-1',
    sessionKind: 'check',
    itemSource: 'generated',
    itemReleased: false,
    correct: false,
    hintsUsed: 0,
    misconceptionCode: 'addition_slip',
    at: '2026-12-31T09:02:00.000Z',
  });
  assert.deepEqual(recent[1], {
    attemptId: 'attempt-synthetic-1',
    learnerId: 'learner-synthetic-1',
    objectiveId: 'objective-synthetic-1',
    sessionKind: 'check',
    itemSource: 'bank',
    itemReleased: true,
    correct: true,
    hintsUsed: 0,
    at: '2026-12-31T09:01:00.000Z',
  });

  const limited = await reader.listRecentAttempts('learner-synthetic-1', { limit: 1 });
  assert.equal(limited.length, 1);
  assert.equal(limited[0]?.attemptId, 'attempt-synthetic-2');
  assert.deepEqual(await reader.listRecentAttempts('learner-synthetic-1', { limit: 0 }), []);
  assert.deepEqual(await reader.listRecentAttempts('learner-missing'), []);
});

test('mastery records and applied attempts persist through the mastery store only', async () => {
  const progress = {
    objectiveId: 'objective-synthetic-1',
    status: 'in_progress',
    attempts: 2,
    confidence: 'low',
    misconceptionTags: [],
    lastObservedAt: '2026-12-31T09:02:00.000Z',
  } as unknown as ObjectiveProgressRecord;
  const record: MasteryRecord = {
    learnerId: 'learner-synthetic-1',
    objectiveId: 'objective-synthetic-1',
    state: 'in_progress',
    evidenceCount: 2,
    lastSeen: '2026-12-31T09:02:00.000Z',
    nextReviewAt: null,
    strength: 0.4,
    progress,
  };
  assert.equal(await mastery.getMastery('learner-synthetic-1', 'objective-synthetic-1'), null);
  await mastery.saveMastery(record);
  assert.deepEqual(await mastery.getMastery('learner-synthetic-1', 'objective-synthetic-1'), record);

  const updated: MasteryRecord = {
    ...record,
    objectiveId: 'objective-synthetic-2',
    state: 'evidence_gathering',
    evidenceCount: 1,
    nextReviewAt: '2027-01-05T09:00:00.000Z',
  };
  await mastery.saveMastery(updated);
  await mastery.saveMastery({ ...record, strength: 0.6, nextReviewAt: '2027-01-03T09:00:00.000Z' });
  const list = await mastery.listMasteryByLearner('learner-synthetic-1');
  assert.deepEqual(list.map((entry) => entry.objectiveId), ['objective-synthetic-1', 'objective-synthetic-2']);
  assert.equal(list[0]?.strength, 0.6);
  assert.equal(list[0]?.nextReviewAt, '2027-01-03T09:00:00.000Z');
  assert.equal(list[1]?.nextReviewAt, '2027-01-05T09:00:00.000Z');

  assert.equal(await mastery.hasProcessedAttempt('learner-synthetic-1', 'attempt-synthetic-1'), false);
  await mastery.markAttemptProcessed('learner-synthetic-1', 'attempt-synthetic-1');
  await mastery.markAttemptProcessed('learner-synthetic-1', 'attempt-synthetic-1');
  assert.equal(await mastery.hasProcessedAttempt('learner-synthetic-1', 'attempt-synthetic-1'), true);
  assert.equal(await mastery.hasProcessedAttempt('learner-synthetic-other', 'attempt-synthetic-1'), false);
});
