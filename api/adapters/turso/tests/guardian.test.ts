import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import type { ConsentRecord, DataRequest, GuardianLink, LearnerAttempt, LearnerProfile } from '../../../guardian/ports';
import { TursoGuardianStore } from '../guardian';
import { openTestDatabase, type TestDatabase } from './tursoTestDb';

let db: TestDatabase;
let store: TursoGuardianStore;

before(async () => {
  db = await openTestDatabase();
  store = new TursoGuardianStore(db.sql);
});

after(() => db.close());

const link: GuardianLink = {
  id: 'link-synthetic-1',
  guardianId: null,
  learnerId: 'learner-synthetic-1',
  linkCode: 'ABC234',
  status: 'pending',
  createdAt: '2026-12-31T09:00:00.000Z',
  updatedAt: '2026-12-31T09:00:00.000Z',
};

function makeConsent(overrides: Partial<ConsentRecord> = {}): ConsentRecord {
  return {
    id: 'consent-synthetic-1',
    learnerId: 'learner-synthetic-1',
    guardianId: 'guardian-synthetic-1',
    scope: 'practice',
    version: 'v1',
    grantedAt: '2026-12-31T09:10:00.000Z',
    withdrawnAt: null,
    ...overrides,
  };
}

test('guardian links activate by code and stay scoped to guardian and learner', async () => {
  await store.createPendingLink(link);
  assert.deepEqual(await store.findPendingLinkByCode('ABC234'), link);
  assert.deepEqual(await store.findPendingLinkByLearner('learner-synthetic-1'), link);

  const active = await store.activateLink('link-synthetic-1', 'guardian-synthetic-1', '2026-12-31T09:05:00.000Z');
  assert.deepEqual(active, {
    ...link,
    guardianId: 'guardian-synthetic-1',
    linkCode: null,
    status: 'active',
    updatedAt: '2026-12-31T09:05:00.000Z',
  });
  assert.equal(await store.findPendingLinkByCode('ABC234'), null);
  assert.deepEqual(await store.getActiveLink('guardian-synthetic-1', 'learner-synthetic-1'), active);
  assert.equal(await store.getActiveLink('guardian-synthetic-2', 'learner-synthetic-1'), null);
  assert.equal((await store.listActiveLinksByGuardian('guardian-synthetic-1')).length, 1);
  assert.equal((await store.listActiveLinksByLearner('learner-synthetic-1')).length, 1);
  assert.equal((await store.listLinksByLearner('learner-synthetic-1')).length, 1);
  assert.equal(await store.activateLink('link-missing', 'guardian-synthetic-1', '2026-12-31T09:06:00.000Z'), null);
});

test('consent queries join only active guardian links and keep the first withdrawal time', async () => {
  const practice = makeConsent();
  const all = makeConsent({ id: 'consent-synthetic-2', scope: 'all', grantedAt: '2026-12-31T09:11:00.000Z' });
  await store.createConsent(practice);
  await store.createConsent(all);
  assert.deepEqual(await store.findActiveConsent('learner-synthetic-1', 'guardian-synthetic-1', 'practice'), practice);
  assert.equal((await store.listActiveConsentsForGuardianChild('learner-synthetic-1', 'guardian-synthetic-1')).length, 2);
  assert.equal((await store.listActiveConsentsByLearner('learner-synthetic-1')).length, 2);

  const practiceWithdrawn = await store.withdrawConsent('consent-synthetic-1', '2026-12-31T10:00:00.000Z');
  assert.equal(practiceWithdrawn?.withdrawnAt, '2026-12-31T10:00:00.000Z');
  const again = await store.withdrawConsent('consent-synthetic-1', '2026-12-31T11:00:00.000Z');
  assert.equal(again?.withdrawnAt, '2026-12-31T10:00:00.000Z');
  assert.equal(await store.withdrawConsent('consent-missing', '2026-12-31T10:00:00.000Z'), null);
  assert.equal((await store.listActiveConsentsByLearner('learner-synthetic-1')).length, 1);

  const withdrawn = await store.withdrawConsents(
    'learner-synthetic-1',
    'guardian-synthetic-1',
    ['all'],
    '2026-12-31T12:00:00.000Z',
  );
  assert.equal(withdrawn, 1);
  assert.equal((await store.listConsentsForGuardianChild('learner-synthetic-1', 'guardian-synthetic-1')).length, 2);
  assert.equal((await store.listActiveConsentsForGuardianChild('learner-synthetic-1', 'guardian-synthetic-1')).length, 0);
});

test('data requests and learner data boundary persist and delete', async () => {
  const request: DataRequest = {
    id: 'request-synthetic-1',
    type: 'export',
    requestedBy: 'guardian-synthetic-1',
    learnerId: 'learner-synthetic-1',
    status: 'pending',
    createdAt: '2026-12-31T09:20:00.000Z',
    completedAt: null,
  };
  await store.createDataRequest(request);
  assert.deepEqual(await store.getDataRequest('request-synthetic-1'), request);
  const done = await store.completeDataRequest('request-synthetic-1', '2026-12-31T09:21:00.000Z', false);
  assert.equal(done?.status, 'done');
  assert.equal(done?.learnerId, 'learner-synthetic-1');
  assert.equal(await store.completeDataRequest('request-missing', '2026-12-31T09:21:00.000Z', true), null);

  const deleteRequest: DataRequest = {
    ...request,
    id: 'request-synthetic-2',
    type: 'delete',
    learnerId: null,
  };
  await store.createDataRequest(deleteRequest);
  const cleared = await store.completeDataRequest('request-synthetic-2', '2026-12-31T09:22:00.000Z', true);
  assert.equal(cleared?.learnerId, null);
  assert.equal((await store.listDataRequests()).length, 2);

  const profile: LearnerProfile = {
    learnerId: 'learner-synthetic-1',
    persona: 'explorer',
    fullName: 'Sample Learner',
    age: null,
    primaryLevel: 6,
    mathsPathway: 'standard',
    createdAt: '2026-12-30T09:00:00.000Z',
    updatedAt: '2026-12-31T09:00:00.000Z',
  };
  await db.sql.execute(
    `INSERT INTO guardian_learner_profiles
       (learner_id, persona, full_name, age, primary_level, maths_pathway, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [profile.learnerId, profile.persona, profile.fullName, profile.age, profile.primaryLevel,
      profile.mathsPathway, profile.createdAt, profile.updatedAt],
  );
  const attempt: LearnerAttempt = {
    id: 'attempt-synthetic-1',
    learnerId: 'learner-synthetic-1',
    curriculumId: 'objective-synthetic-1',
    difficulty: 'standard',
    answerText: '5',
    outcome: 'correct',
    createdAt: '2026-12-31T09:30:00.000Z',
  };
  await db.sql.execute(
    `INSERT INTO guardian_learner_attempts (id, learner_id, curriculum_id, difficulty, answer_text, outcome, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [attempt.id, attempt.learnerId, attempt.curriculumId, attempt.difficulty, attempt.answerText, attempt.outcome, attempt.createdAt],
  );
  await db.sql.execute('INSERT INTO guardian_learner_accounts (learner_id) VALUES (?)', [profile.learnerId]);

  assert.deepEqual(await store.getLearnerProfile('learner-synthetic-1'), profile);
  assert.deepEqual(await store.listLearnerAttempts('learner-synthetic-1'), [attempt]);

  assert.equal(await store.deleteLearnerAttempts('learner-synthetic-1'), 1);
  assert.equal(await store.deleteLearnerProfile('learner-synthetic-1'), 1);
  assert.equal(await store.deleteLearnerAccount('learner-synthetic-1'), 1);
  assert.equal(await store.getLearnerProfile('learner-synthetic-1'), null);
  assert.equal((await store.listLearnerAttempts('learner-synthetic-1')).length, 0);
  assert.equal(await store.deleteConsentsByLearner('learner-synthetic-1'), 2);
  assert.equal(await store.deleteLinksByLearner('learner-synthetic-1'), 1);
  assert.equal((await store.listDataRequests()).length, 2);
});
