import assert from 'node:assert/strict';
import test from 'node:test';
import { grantOrWithdrawConsent, isConsentActive, requirePracticeConsent } from '../consent';
import { deleteChildData } from '../deletion';
import { isGuardianError } from '../errors';
import { buildChildExport } from '../export';
import { getConsentStatus, linkChildByCode, listLinkedChildren } from '../linking';
import { MemoryAuditSink, MemoryGuardianStore, MemoryLearnerRecords } from '../memory';
import {
  CHILD_ID,
  GUARDIAN_ID,
  fixedClock,
  guardianActor,
  mutableClock,
  sampleProfile,
  studentActor,
} from './helpers';

function seedFamily(store: MemoryGuardianStore): void {
  store.seedLearnerAccount(CHILD_ID);
  store.seedLearnerProfile(sampleProfile(CHILD_ID));
  store.seedLearnerAttempt({
    id: 'sample-attempt-1',
    learnerId: CHILD_ID,
    curriculumId: 'sample-objective-1',
    difficulty: 'easy',
    answerText: '10',
    outcome: 'correct',
    createdAt: '2026-12-31T01:00:00.000Z',
  });
}

test('guardian journey: link, consent, export, withdraw and delete', async () => {
  const store = new MemoryGuardianStore();
  const audit = new MemoryAuditSink();
  const clock = mutableClock();
  seedFamily(store);

  // 1. Child checks consent status: blocked, receives a short link code.
  const status1 = await getConsentStatus(store, CHILD_ID, clock);
  assert.equal(status1.active, false);
  assert.equal(status1.linked, false);
  assert.match(status1.linkCode ?? '', /^[A-Z0-9]{6}$/);

  // 2. Child is blocked from practice before consent.
  await assert.rejects(() => requirePracticeConsent(store, CHILD_ID), (error: unknown) => {
    assert.ok(isGuardianError(error));
    assert.equal(error.code, 'consent_required');
    assert.equal(error.status, 403);
    return true;
  });

  // 3. Guardian links the child by the code.
  const link = await linkChildByCode(store, guardianActor, status1.linkCode, clock);
  assert.deepEqual(link, { linked: true, learnerId: CHILD_ID });

  // 4. Guardian lists linked children.
  const children = await listLinkedChildren(store, guardianActor);
  assert.equal(children.length, 1);
  assert.equal(children[0]?.learnerId, CHILD_ID);
  assert.equal(children[0]?.consentActive, false);
  assert.equal(children[0]?.fullName, 'Sample Learner');

  // 5. Guardian gives consent for all scopes.
  const granted = await grantOrWithdrawConsent(
    store,
    audit,
    guardianActor,
    { learnerId: CHILD_ID, scope: 'all', granted: true },
    clock,
  );
  assert.deepEqual(granted, { ok: true, learnerId: CHILD_ID, scope: 'all', granted: true });

  // 6. Child consent status is active and practice is allowed.
  const status2 = await getConsentStatus(store, CHILD_ID, clock);
  assert.equal(status2.active, true);
  assert.equal(status2.linked, true);
  assert.equal(status2.linkCode, null);
  assert.deepEqual(status2.scopes, ['all']);
  await requirePracticeConsent(store, CHILD_ID);

  // 7. Guardian exports child data; the request is marked done.
  const exported = await buildChildExport(store, new MemoryLearnerRecords(), guardianActor, CHILD_ID, clock);
  assert.equal(exported.status, 'done');
  assert.equal(exported.profile?.learnerId, CHILD_ID);
  assert.equal(exported.attempts.length, 1);
  assert.equal(exported.links.length, 1);
  assert.equal(exported.consents.length, 1);
  assert.equal((await store.getDataRequest(exported.requestId))?.status, 'done');

  // 8. Guardian withdraws consent: practice is blocked again, audit line kept.
  await grantOrWithdrawConsent(
    store,
    audit,
    guardianActor,
    { learnerId: CHILD_ID, scope: 'all', granted: false },
    clock,
  );
  const status3 = await getConsentStatus(store, CHILD_ID, clock);
  assert.equal(status3.active, false);
  assert.equal(await isConsentActive(store, CHILD_ID), false);
  await assert.rejects(() => requirePracticeConsent(store, CHILD_ID), /Guardian consent is required/);
  const withdrawAudit = (await audit.list()).find((entry) => entry.action === 'guardian.consent_withdrawn');
  assert.ok(withdrawAudit);
  assert.equal(withdrawAudit.target, null);
  assert.equal(JSON.stringify(withdrawAudit).includes(CHILD_ID), false);

  // 9. Guardian deletes child data: records gone, one audit line without child data.
  const deletion = await deleteChildData(store, new MemoryLearnerRecords(), audit, guardianActor, CHILD_ID, clock);
  assert.equal(deletion.status, 'done');
  assert.equal(deletion.deleted.learnerAttemptsDeleted, 1);
  assert.equal(deletion.deleted.learnerProfileDeleted, 1);
  assert.equal(deletion.deleted.learnerAccountDeleted, 1);
  assert.equal(deletion.deleted.consentsDeleted, 1);
  assert.equal(deletion.deleted.linksDeleted, 1);

  assert.equal(await store.getLearnerProfile(CHILD_ID), null);
  assert.deepEqual(await store.listLearnerAttempts(CHILD_ID), []);
  assert.deepEqual(await store.listLinksByLearner(CHILD_ID), []);
  assert.deepEqual(await store.listConsentsByLearner(CHILD_ID), []);

  const deleteRequests = (await store.listDataRequests()).filter((request) => request.type === 'delete');
  assert.equal(deleteRequests.length, 1);
  assert.equal(deleteRequests[0]?.status, 'done');
  assert.equal(deleteRequests[0]?.learnerId, null);
  assert.equal(deleteRequests[0]?.requestedBy, GUARDIAN_ID);

  const deleteAudit = (await audit.list()).filter((entry) => entry.action === 'guardian.data_deleted');
  assert.equal(deleteAudit.length, 1);
  assert.equal(deleteAudit[0]?.target, null);
  const auditText = JSON.stringify(deleteAudit[0]);
  assert.equal(auditText.includes(CHILD_ID), false);
  assert.equal(auditText.includes('Sample Learner'), false);
});

test('a student and an unknown role cannot use guardian operations', async () => {
  const store = new MemoryGuardianStore();
  const audit = new MemoryAuditSink();
  await assert.rejects(() => listLinkedChildren(store, studentActor), /Guardian access required/);
  await assert.rejects(
    () => grantOrWithdrawConsent(store, audit, studentActor, {
      learnerId: CHILD_ID, scope: 'all', granted: true,
    }),
    /Guardian access required/,
  );
  await assert.rejects(() => buildChildExport(store, new MemoryLearnerRecords(), studentActor, CHILD_ID), /Guardian access required/);
  await assert.rejects(() => deleteChildData(store, new MemoryLearnerRecords(), audit, studentActor, CHILD_ID), /Guardian access required/);
  await assert.rejects(
    () => linkChildByCode(store, { userId: 'sample-user-y', role: 'parent' }, 'ABC234', fixedClock),
    /Guardian access required/,
  );
});
