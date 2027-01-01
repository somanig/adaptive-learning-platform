import assert from 'node:assert/strict';
import test from 'node:test';
import { grantOrWithdrawConsent } from '../consent';
import { deleteChildData } from '../deletion';
import { getConsentStatus, linkChildByCode } from '../linking';
import { MemoryAuditSink, MemoryGuardianStore, MemoryLearnerRecords } from '../memory';
import { CHILD_ID, fixedClock, guardianActor, otherGuardianActor, sampleProfile } from './helpers';

async function seededStore(): Promise<{ store: MemoryGuardianStore; audit: MemoryAuditSink }> {
  const store = new MemoryGuardianStore();
  const audit = new MemoryAuditSink();
  store.seedLearnerAccount(CHILD_ID);
  store.seedLearnerProfile(sampleProfile(CHILD_ID));
  store.seedLearnerAttempt({
    id: 'delete-attempt-one',
    learnerId: CHILD_ID,
    curriculumId: 'objective-delete',
    difficulty: 'easy',
    answerText: '7',
    outcome: 'correct',
    createdAt: '2026-12-31T01:00:00.000Z',
  });
  const status = await getConsentStatus(store, CHILD_ID, fixedClock);
  await linkChildByCode(store, guardianActor, status.linkCode, fixedClock);
  await grantOrWithdrawConsent(store, audit, guardianActor, {
    learnerId: CHILD_ID, scope: 'all', granted: true,
  }, fixedClock);
  return { store, audit };
}

test('deletion removes linked records and keeps one audit line without child data', async () => {
  const { store, audit } = await seededStore();
  assert.deepEqual(await store.listDataRequests(), []);
  const result = await deleteChildData(store, new MemoryLearnerRecords(), audit, guardianActor, CHILD_ID, fixedClock);
  assert.equal(result.status, 'done');
  assert.deepEqual(result.deleted, {
    learnerProfileDeleted: 1,
    learnerAttemptsDeleted: 1,
    learnerAccountDeleted: 1,
    identityRowDeleted: 0,
    sessionsDeleted: 0,
    practiceAttemptsDeleted: 0,
    misconceptionEventsDeleted: 0,
    masteryRecordsDeleted: 0,
    masteryLedgerDeleted: 0,
    consentsDeleted: 1,
    linksDeleted: 1,
  });

  assert.equal(await store.getLearnerProfile(CHILD_ID), null);
  assert.deepEqual(await store.listLearnerAttempts(CHILD_ID), []);
  assert.deepEqual(await store.listConsentsByLearner(CHILD_ID), []);
  assert.deepEqual(await store.listLinksByLearner(CHILD_ID), []);
  assert.equal(await store.findPendingLinkByLearner(CHILD_ID), null);

  const requests = await store.listDataRequests();
  assert.equal(requests.length, 1);
  assert.equal(requests[0]?.type, 'delete');
  assert.equal(requests[0]?.status, 'done');
  assert.equal(requests[0]?.learnerId, null);
  assert.equal(requests[0]?.requestedBy, guardianActor.userId);
  assert.ok(requests[0]?.completedAt);

  const entries = (await audit.list()).filter((entry) => entry.action === 'guardian.data_deleted');
  assert.equal(entries.length, 1);
  assert.equal(entries[0]?.actor, guardianActor.userId);
  assert.equal(entries[0]?.target, null);
  assert.deepEqual(entries[0]?.counts, { ...result.deleted });
  const auditText = JSON.stringify(entries[0]);
  assert.equal(auditText.includes(CHILD_ID), false);
  assert.equal(auditText.includes('Sample Learner'), false);
  assert.equal(auditText.includes('objective-delete'), false);
});

test('a wrong guardian cannot delete another family child', async () => {
  const { store, audit } = await seededStore();
  await assert.rejects(
    () => deleteChildData(store, new MemoryLearnerRecords(), audit, otherGuardianActor, CHILD_ID, fixedClock),
    /No active guardian link for this child/,
  );
  assert.ok(await store.getLearnerProfile(CHILD_ID));
  assert.deepEqual(await store.listDataRequests(), []);
  assert.equal((await audit.list()).filter((entry) => entry.action === 'guardian.data_deleted').length, 0);
});

test('deletion refuses a missing learner id', async () => {
  const { store, audit } = await seededStore();
  await assert.rejects(
    () => deleteChildData(store, new MemoryLearnerRecords(), audit, guardianActor, '   ', fixedClock),
    /learnerId is required/,
  );
});
