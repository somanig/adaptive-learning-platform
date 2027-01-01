import assert from 'node:assert/strict';
import test from 'node:test';
import { grantOrWithdrawConsent } from '../consent';
import { deleteChildData } from '../deletion';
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
    response: 'synthetic-answer-' + tag,
    correct: true,
    timeMs: 1200,
    hintsUsed: 0,
    misconceptionCode: null,
    practiceMethod: 'independent',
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
    evidenceCount: 2,
    lastSeen: '2026-12-31T01:03:00.000Z',
    nextReviewAt: null,
    strength: 0.5,
    progressJson: '{"streak":2}',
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
      answerText: 'synthetic-boundary-' + tag,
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

test('deletion clears every store and keeps one audit line with counts only', async () => {
  const { store, records, audit } = await seedTwoFamilies();
  const auditBefore = await audit.list();

  const result = await deleteChildData(store, records, audit, guardianActor, CHILD_ID, fixedClock);

  assert.equal(result.status, 'done');
  assert.deepEqual(result.deleted, {
    learnerProfileDeleted: 1,
    learnerAttemptsDeleted: 1,
    learnerAccountDeleted: 1,
    identityRowDeleted: 1,
    sessionsDeleted: 1,
    practiceAttemptsDeleted: 1,
    misconceptionEventsDeleted: 1,
    masteryRecordsDeleted: 1,
    masteryLedgerDeleted: 1,
    consentsDeleted: 1,
    linksDeleted: 1,
  });

  // Every store is empty for the deleted child.
  assert.equal(await store.getLearnerProfile(CHILD_ID), null);
  assert.deepEqual(await store.listLearnerAttempts(CHILD_ID), []);
  assert.deepEqual(await store.listConsentsByLearner(CHILD_ID), []);
  assert.deepEqual(await store.listLinksByLearner(CHILD_ID), []);
  assert.equal(await records.getIdentityRow(CHILD_ID), null);
  assert.deepEqual(await records.listSessions(CHILD_ID), []);
  assert.deepEqual(await records.listPracticeAttempts(CHILD_ID), []);
  assert.deepEqual(await records.listMisconceptionEvents(CHILD_ID), []);
  assert.deepEqual(await records.listMastery(CHILD_ID), []);
  assert.deepEqual(await records.listMasteryAppliedAttempts(CHILD_ID), []);

  // The other family keeps every row.
  assert.equal((await records.listSessions(CHILD_ID_TWO)).length, 1);
  assert.equal((await records.listPracticeAttempts(CHILD_ID_TWO)).length, 1);
  assert.equal((await records.listMisconceptionEvents(CHILD_ID_TWO)).length, 1);
  assert.equal((await records.listMastery(CHILD_ID_TWO)).length, 1);
  assert.equal((await records.listMasteryAppliedAttempts(CHILD_ID_TWO)).length, 1);
  assert.equal((await records.getIdentityRow(CHILD_ID_TWO))?.id, CHILD_ID_TWO);
  assert.equal((await store.listLinksByLearner(CHILD_ID_TWO)).length, 1);

  // Audit lines are never removed: the earlier consent line survives.
  const entries = await audit.list();
  assert.ok(entries.length > auditBefore.length);
  for (const entry of auditBefore) {
    assert.ok(entries.some((kept) => kept.id === entry.id));
  }

  const deletedLines = entries.filter((entry) => entry.action === 'guardian.data_deleted');
  assert.equal(deletedLines.length, 1);
  assert.equal(deletedLines[0]?.actor, guardianActor.userId);
  assert.equal(deletedLines[0]?.target, null);
  assert.deepEqual(deletedLines[0]?.counts, { ...result.deleted });
  const auditText = JSON.stringify(deletedLines[0]);
  for (const secret of [CHILD_ID, 'Sample Learner', 'objective-one', 'synthetic-answer-one']) {
    assert.equal(auditText.includes(secret), false);
  }

  const requests = (await store.listDataRequests()).filter((row) => row.type === 'delete');
  assert.equal(requests.length, 1);
  assert.equal(requests[0]?.learnerId, null);
  assert.equal(requests[0]?.status, 'done');
});

test('a repeat call removes nothing and adds no second audit line', async () => {
  const { store, records, audit } = await seedTwoFamilies();
  await deleteChildData(store, records, audit, guardianActor, CHILD_ID, fixedClock);

  // The store-level deletes are idempotent.
  assert.equal(await records.deleteSessions(CHILD_ID), 0);
  assert.equal(await records.deletePracticeAttempts(CHILD_ID), 0);
  assert.equal(await records.deleteMastery(CHILD_ID), 0);
  assert.equal(await records.deleteIdentityRow(CHILD_ID), 0);
  assert.equal(await store.deleteLearnerProfile(CHILD_ID), 0);

  // With the link gone, a second request is refused and records nothing.
  await assert.rejects(
    () => deleteChildData(store, records, audit, guardianActor, CHILD_ID, fixedClock),
    /No active guardian link for this child/,
  );
  const deletedLines = (await audit.list()).filter((entry) => entry.action === 'guardian.data_deleted');
  assert.equal(deletedLines.length, 1);
  assert.equal((await store.listDataRequests()).filter((row) => row.type === 'delete').length, 1);
});

test('a wrong guardian deletes nothing', async () => {
  const { store, records, audit } = await seedTwoFamilies();

  await assert.rejects(
    () => deleteChildData(store, records, audit, otherGuardianActor, CHILD_ID, fixedClock),
    /No active guardian link for this child/,
  );
  assert.equal((await store.getLearnerProfile(CHILD_ID))?.learnerId, CHILD_ID);
  assert.equal((await records.listSessions(CHILD_ID)).length, 1);
  assert.equal((await records.listMastery(CHILD_ID)).length, 1);
  assert.equal((await records.getIdentityRow(CHILD_ID))?.id, CHILD_ID);
  assert.equal((await audit.list()).filter((entry) => entry.action === 'guardian.data_deleted').length, 0);
});

test('a student role cannot delete a child', async () => {
  const { store, records, audit } = await seedTwoFamilies();

  await assert.rejects(
    () => deleteChildData(store, records, audit, { userId: CHILD_ID, role: 'student' }, CHILD_ID, fixedClock),
    /Guardian access required/,
  );
  assert.equal((await records.listSessions(CHILD_ID)).length, 1);
});
