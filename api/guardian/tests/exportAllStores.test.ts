import assert from 'node:assert/strict';
import test from 'node:test';
import { grantOrWithdrawConsent } from '../consent';
import { buildChildExport } from '../export';
import { getConsentStatus, linkChildByCode } from '../linking';
import { MemoryAuditSink, MemoryGuardianStore, MemoryLearnerRecords } from '../memory';
import {
  CHILD_ID,
  CHILD_ID_TWO,
  fixedClock,
  guardianActor,
  otherGuardianActor,
  sampleProfile,
} from './helpers';

// Synthetic evidence in every store that keeps child data.
function seedEvidence(records: MemoryLearnerRecords, learnerId: string, tag: string): void {
  records.seedIdentityRow({ id: learnerId, role: 'student', createdAt: '2026-12-30T00:00:00.000Z' });
  records.seedSession({
    id: 'session-' + tag,
    learnerId,
    kind: 'practice',
    objectiveId: 'objective-' + tag,
    startedAt: '2026-12-31T01:00:00.000Z',
    endedAt: null,
  });
  records.seedPracticeAttempt({
    id: 'practice-attempt-' + tag,
    learnerId,
    sessionId: 'session-' + tag,
    itemId: null,
    generatedItemId: 'generated-' + tag,
    response: '10',
    correct: true,
    timeMs: 1200,
    hintsUsed: 1,
    misconceptionCode: null,
    practiceMethod: 'guided',
    at: '2026-12-31T01:01:00.000Z',
  });
  records.seedMisconceptionEvent({
    id: 'misconception-' + tag,
    learnerId,
    objectiveId: 'objective-' + tag,
    code: 'carry-error',
    attemptId: 'practice-attempt-' + tag,
    at: '2026-12-31T01:02:00.000Z',
  });
  records.seedMastery({
    learnerId,
    objectiveId: 'objective-' + tag,
    state: 'secure',
    evidenceCount: 3,
    lastSeen: '2026-12-31T01:03:00.000Z',
    nextReviewAt: '2027-01-07T01:03:00.000Z',
    strength: 0.75,
    progressJson: '{"streak":3}',
  });
  records.seedMasteryAppliedAttempt({
    learnerId,
    attemptId: 'practice-attempt-' + tag,
    appliedAt: '2026-12-31T01:04:00.000Z',
  });
}

async function seedTwoFamilies(): Promise<{
  store: MemoryGuardianStore;
  records: MemoryLearnerRecords;
  audit: MemoryAuditSink;
}> {
  const store = new MemoryGuardianStore();
  const records = new MemoryLearnerRecords();
  const audit = new MemoryAuditSink();
  for (const [learnerId, tag] of [[CHILD_ID, 'one'], [CHILD_ID_TWO, 'two']] as const) {
    store.seedLearnerProfile(sampleProfile(learnerId));
    store.seedLearnerAccount(learnerId);
    store.seedLearnerAttempt({
      id: 'boundary-attempt-' + tag,
      learnerId,
      curriculumId: 'objective-' + tag,
      difficulty: 'easy',
      answerText: '10',
      outcome: 'correct',
      createdAt: '2026-12-31T01:00:00.000Z',
    });
    seedEvidence(records, learnerId, tag);
  }
  const first = await getConsentStatus(store, CHILD_ID, fixedClock);
  await linkChildByCode(store, guardianActor, first.linkCode, fixedClock);
  await grantOrWithdrawConsent(store, audit, guardianActor, {
    learnerId: CHILD_ID, scope: 'all', granted: true,
  }, fixedClock);
  const second = await getConsentStatus(store, CHILD_ID_TWO, fixedClock);
  await linkChildByCode(store, otherGuardianActor, second.linkCode, fixedClock);
  return { store, records, audit };
}

test('export covers every store that keeps child data', async () => {
  const { store, records } = await seedTwoFamilies();

  const exported = await buildChildExport(store, records, guardianActor, CHILD_ID, fixedClock);

  assert.equal(exported.status, 'done');
  assert.equal(exported.profile?.learnerId, CHILD_ID);
  assert.equal(exported.identityRow?.id, CHILD_ID);
  assert.equal(exported.identityRow?.role, 'student');
  assert.deepEqual(exported.attempts.map((row) => row.id), ['boundary-attempt-one']);
  assert.deepEqual(exported.sessions.map((row) => row.id), ['session-one']);
  assert.deepEqual(exported.practiceAttempts.map((row) => row.id), ['practice-attempt-one']);
  assert.equal(exported.practiceAttempts[0]?.practiceMethod, 'guided');
  assert.deepEqual(exported.misconceptionEvents.map((row) => row.id), ['misconception-one']);
  assert.deepEqual(exported.mastery.map((row) => row.objectiveId), ['objective-one']);
  assert.equal(exported.mastery[0]?.strength, 0.75);
  assert.deepEqual(exported.masteryAppliedAttempts.map((row) => row.attemptId), ['practice-attempt-one']);
  assert.equal(exported.links.length, 1);
  assert.equal(exported.consents.length, 1);

  // Nothing from the other family appears anywhere in the download.
  const text = JSON.stringify(exported);
  assert.equal(text.includes(CHILD_ID_TWO), false);
  assert.equal(text.includes('objective-two'), false);
  assert.equal(text.includes('practice-attempt-two'), false);

  const request = await store.getDataRequest(exported.requestId);
  assert.equal(request?.type, 'export');
  assert.equal(request?.status, 'done');
  assert.equal(request?.learnerId, CHILD_ID);
});

test('a wrong guardian exports nothing from another family child', async () => {
  const { store, records } = await seedTwoFamilies();

  await assert.rejects(
    () => buildChildExport(store, records, guardianActor, CHILD_ID_TWO, fixedClock),
    /No active guardian link for this child/,
  );
  assert.deepEqual(await store.listDataRequests(), []);
});

test('export refuses an empty learner id before any store read', async () => {
  const { store, records } = await seedTwoFamilies();

  await assert.rejects(
    () => buildChildExport(store, records, guardianActor, '   ', fixedClock),
    /learnerId is required/,
  );
  assert.deepEqual(await store.listDataRequests(), []);
});
