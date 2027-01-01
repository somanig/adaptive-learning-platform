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

async function seedTwoChildren(): Promise<MemoryGuardianStore> {
  const store = new MemoryGuardianStore();
  store.seedLearnerProfile(sampleProfile(CHILD_ID));
  store.seedLearnerProfile(sampleProfile(CHILD_ID_TWO));
  store.seedLearnerAttempt({
    id: 'attempt-child-one',
    learnerId: CHILD_ID,
    curriculumId: 'objective-one',
    difficulty: 'easy',
    answerText: '10',
    outcome: 'correct',
    createdAt: '2026-12-31T01:00:00.000Z',
  });
  store.seedLearnerAttempt({
    id: 'attempt-child-two',
    learnerId: CHILD_ID_TWO,
    curriculumId: 'objective-two',
    difficulty: 'hard',
    answerText: '0',
    outcome: 'incorrect',
    createdAt: '2026-12-31T02:00:00.000Z',
  });
  const first = await getConsentStatus(store, CHILD_ID, fixedClock);
  await linkChildByCode(store, guardianActor, first.linkCode, fixedClock);
  const second = await getConsentStatus(store, CHILD_ID_TWO, fixedClock);
  await linkChildByCode(store, otherGuardianActor, second.linkCode, fixedClock);
  return store;
}

test('export returns only the linked child records', async () => {
  const store = await seedTwoChildren();
  const audit = new MemoryAuditSink();
  await grantOrWithdrawConsent(store, audit, guardianActor, {
    learnerId: CHILD_ID, scope: 'all', granted: true,
  }, fixedClock);
  await grantOrWithdrawConsent(store, audit, otherGuardianActor, {
    learnerId: CHILD_ID_TWO, scope: 'all', granted: true,
  }, fixedClock);

  const exported = await buildChildExport(store, new MemoryLearnerRecords(), guardianActor, CHILD_ID, fixedClock);
  assert.equal(exported.profile?.learnerId, CHILD_ID);
  assert.deepEqual(exported.attempts.map((attempt) => attempt.id), ['attempt-child-one']);
  assert.deepEqual(exported.links.map((link) => link.learnerId), [CHILD_ID]);
  assert.equal(exported.consents.length, 1);
  assert.equal(exported.consents[0]?.guardianId, guardianActor.userId);
  assert.equal(JSON.stringify(exported).includes(CHILD_ID_TWO), false);
  assert.equal(JSON.stringify(exported).includes('objective-two'), false);

  const request = await store.getDataRequest(exported.requestId);
  assert.equal(request?.type, 'export');
  assert.equal(request?.status, 'done');
  assert.equal(request?.requestedBy, guardianActor.userId);
  assert.equal(request?.learnerId, CHILD_ID);
  assert.ok(request?.completedAt);
});

test('a wrong guardian cannot export another family child', async () => {
  const store = await seedTwoChildren();
  await assert.rejects(
    () => buildChildExport(store, new MemoryLearnerRecords(), guardianActor, CHILD_ID_TWO, fixedClock),
    /No active guardian link for this child/,
  );
  // No export request is written on refusal.
  assert.deepEqual(await store.listDataRequests(), []);
  await assert.rejects(
    () => buildChildExport(store, new MemoryLearnerRecords(), guardianActor, '', fixedClock),
    /learnerId is required/,
  );
});

test('export works for an unconsented linked child and marks one request done', async () => {
  const store = await seedTwoChildren();
  const exported = await buildChildExport(store, new MemoryLearnerRecords(), guardianActor, CHILD_ID, fixedClock);
  assert.equal(exported.status, 'done');
  assert.equal(exported.consents.length, 0);
  const requests = await store.listDataRequests();
  assert.equal(requests.length, 1);
  assert.equal(requests[0]?.status, 'done');
});
