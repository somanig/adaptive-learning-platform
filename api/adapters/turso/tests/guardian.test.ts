import test from 'node:test';
import assert from 'node:assert/strict';
import type { AuditSink } from '../../../guardian/ports';
import { deleteChildData } from '../../../guardian/deletion';
import { TursoAuditSink, TursoGuardianStore } from '../guardian';
import { FakeSqlClient, executeCount, queryRows } from './fakeSqlClient';

test('consent join returns only active consents from an active guardian link', async () => {
  const client = new FakeSqlClient().onQuery(/JOIN guardian_links/, () =>
    queryRows({
      id: 'consent-sample',
      learner_id: 'learner-sample',
      guardian_user_id: 'guardian-sample',
      scope: 'practice',
      version: 'v1',
      granted_at: '2026-12-31T09:00:00.000Z',
      withdrawn_at: null,
    }));
  const store = new TursoGuardianStore(client);

  const consents = await store.listActiveConsentsByLearner('learner-sample');

  assert.equal(consents.length, 1);
  assert.deepEqual(consents[0], {
    id: 'consent-sample',
    learnerId: 'learner-sample',
    guardianId: 'guardian-sample',
    scope: 'practice',
    version: 'v1',
    grantedAt: '2026-12-31T09:00:00.000Z',
    withdrawnAt: null,
  });
  const call = client.calls[0];
  assert.ok(call);
  assert.ok(call.sql.includes("l.status = 'active'"));
  assert.ok(call.sql.includes('c.withdrawn_at IS NULL'));
  assert.deepEqual(call.params, ['learner-sample']);
  assert.equal(call.sql.includes('learner-sample'), false);
});

test('pending link lookup, activation and deletion use bound parameters', async () => {
  const client = new FakeSqlClient()
    .onQuery(/FROM guardian_links\s+WHERE status = 'pending' AND link_code = \?/, () =>
      queryRows({
        id: 'link-sample',
        guardian_user_id: null,
        learner_id: 'learner-sample',
        link_code: 'CODE-SAMPLE',
        status: 'pending',
        created_at: '2026-12-31T09:00:00.000Z',
        updated_at: '2026-12-31T09:00:00.000Z',
      }))
    .onExecute(/^UPDATE guardian_links SET guardian_user_id = \?/, () => executeCount(1))
    .onQuery(/FROM guardian_links WHERE id = \?/, () =>
      queryRows({
        id: 'link-sample',
        guardian_user_id: 'guardian-sample',
        learner_id: 'learner-sample',
        link_code: null,
        status: 'active',
        created_at: '2026-12-31T09:00:00.000Z',
        updated_at: '2026-12-31T09:05:00.000Z',
      }))
    .onExecute(/^DELETE FROM guardian_links WHERE learner_id = \?/, () => executeCount(2));
  const store = new TursoGuardianStore(client);

  const pending = await store.findPendingLinkByCode('CODE-SAMPLE');
  assert.equal(pending?.id, 'link-sample');
  assert.deepEqual(client.calls[0]?.params, ['CODE-SAMPLE']);

  const active = await store.activateLink('link-sample', 'guardian-sample', '2026-12-31T09:05:00.000Z');
  assert.equal(active?.status, 'active');
  assert.equal(active?.guardianId, 'guardian-sample');
  assert.equal(active?.linkCode, null);
  assert.deepEqual(client.calls[1]?.params, [
    'guardian-sample', '2026-12-31T09:05:00.000Z', 'link-sample',
  ]);

  assert.equal(await store.deleteLinksByLearner('learner-sample'), 2);
  assert.deepEqual(client.calls[3]?.params, ['learner-sample']);
});

test('learner data boundary reads the profile and attempts for one learner only', async () => {
  const client = new FakeSqlClient()
    .onQuery(/FROM medhora_profiles WHERE uid = \?/, () =>
      queryRows({
        uid: 'learner-sample',
        persona: 'student',
        full_name: 'Sample Learner',
        age: 11,
        primary_level: 5,
        maths_pathway: 'standard',
        created_at: '2026-12-31T09:00:00.000Z',
        updated_at: '2026-12-31T09:00:00.000Z',
      }))
    .onQuery(/FROM practice_attempts WHERE uid = \?/, () =>
      queryRows({
        id: 'attempt-sample',
        uid: 'learner-sample',
        curriculum_id: 'objective-sample',
        difficulty: '2',
        answer_text: '42',
        outcome: 'correct',
        created_at: '2026-12-31T09:10:00.000Z',
      }));
  const store = new TursoGuardianStore(client);

  const profile = await store.getLearnerProfile('learner-sample');
  assert.deepEqual(profile, {
    learnerId: 'learner-sample',
    persona: 'student',
    fullName: 'Sample Learner',
    age: 11,
    primaryLevel: 5,
    mathsPathway: 'standard',
    createdAt: '2026-12-31T09:00:00.000Z',
    updatedAt: '2026-12-31T09:00:00.000Z',
  });
  const attempts = await store.listLearnerAttempts('learner-sample');
  assert.deepEqual(attempts, [{
    id: 'attempt-sample',
    learnerId: 'learner-sample',
    curriculumId: 'objective-sample',
    difficulty: '2',
    answerText: '42',
    outcome: 'correct',
    createdAt: '2026-12-31T09:10:00.000Z',
  }]);
  for (const call of client.calls) {
    assert.deepEqual(call.params, ['learner-sample']);
    assert.equal(call.sql.includes('learner-sample'), false);
  }
});

test('delete leaves one audit line without child data and clears the learner id', async () => {
  const client = new FakeSqlClient()
    .onQuery(/FROM guardian_links\s+WHERE guardian_user_id = \? AND learner_id = \?/, () =>
      queryRows({
        id: 'link-sample',
        guardian_user_id: 'guardian-sample',
        learner_id: 'learner-sample',
        link_code: null,
        status: 'active',
        created_at: '2026-12-31T09:00:00.000Z',
        updated_at: '2026-12-31T09:00:00.000Z',
      }))
    .onExecute(/^INSERT INTO data_requests/, () => executeCount(1))
    .onExecute(/^DELETE FROM practice_attempts WHERE uid = \?/, () => executeCount(2))
    .onExecute(/^DELETE FROM medhora_profiles WHERE uid = \?/, () => executeCount(1))
    .onExecute(/^DELETE FROM users WHERE uid = \?/, () => executeCount(1))
    .onExecute(/^DELETE FROM consents WHERE learner_id = \?/, () => executeCount(1))
    .onExecute(/^DELETE FROM guardian_links WHERE learner_id = \?/, () => executeCount(1))
    .onExecute(/^UPDATE data_requests SET status = 'done'/, () => executeCount(1))
    .onQuery(/FROM data_requests WHERE id = \?/, () =>
      queryRows({
        id: 'request-sample',
        type: 'delete',
        requested_by: 'guardian-sample',
        learner_id: null,
        status: 'done',
        created_at: '2026-12-31T10:00:00.000Z',
        completed_at: '2026-12-31T10:00:00.000Z',
      }))
    .onExecute(/^INSERT INTO audit_log/, () => executeCount(1));
  const store = new TursoGuardianStore(client);
  const audit: AuditSink = new TursoAuditSink(client);

  const result = await deleteChildData(
    store,
    audit,
    { userId: 'guardian-sample', role: 'guardian' },
    'learner-sample',
    () => new Date('2026-12-31T10:00:00.000Z'),
  );

  assert.deepEqual(result.deleted, {
    learnerAttemptsDeleted: 2,
    learnerProfileDeleted: 1,
    learnerAccountDeleted: 1,
    consentsDeleted: 1,
    linksDeleted: 1,
  });

  const auditCalls = client.calls.filter((call) => call.sql.startsWith('INSERT INTO audit_log'));
  assert.equal(auditCalls.length, 1);
  const auditCall = auditCalls[0];
  assert.ok(auditCall);
  assert.equal(auditCall.params[2], 'guardian.data_deleted');
  assert.equal(auditCall.params[3], null);
  const auditText = [auditCall.sql, ...auditCall.params.map((value) => String(value))].join(' ');
  assert.equal(auditText.includes('learner-sample'), false);
  assert.equal(auditText.includes('Sample Learner'), false);

  const completeCall = client.calls.find((call) =>
    call.sql.startsWith("UPDATE data_requests SET status = 'done'"));
  assert.ok(completeCall);
  assert.equal(completeCall.params[0], '2026-12-31T10:00:00.000Z');
  assert.equal(completeCall.params[1], 1);
  assert.equal(typeof completeCall.params[2], 'string');
});
