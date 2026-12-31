import assert from 'node:assert/strict';
import test from 'node:test';
import { readAuditView } from '../auditView';
import { getAdminDashboard } from '../dashboard';
import { MemoryDashboardSource } from '../memory';
import { createRelease, listReleases, releaseTopics, withdrawTopics } from '../releases';
import { getReviewQueueView } from '../reviewQueue';
import { listReviewDecisions, recordReviewDecision } from '../reviewDecision';
import { getEnabledRole, requireAdminActor, requireEnabledAdmin } from '../roles';
import { listUsers, readUser, setUserEnabled, setUserRole } from '../users';
import {
  adminOne,
  guardian,
  makeOptions,
  makeStore,
  missingActor,
  reviewer,
  student,
  unknownRole,
} from './helpers';

const nonAdmins = [
  { label: 'missing caller', actor: missingActor },
  { label: 'unknown role', actor: unknownRole },
  { label: 'student', actor: student },
  { label: 'guardian', actor: guardian },
  { label: 'reviewer', actor: reviewer },
];

test('requireAdminActor accepts only the admin role', () => {
  assert.equal(requireAdminActor(adminOne).ok, true);
  for (const { actor } of nonAdmins) {
    const guard = requireAdminActor(actor);
    assert.equal(guard.ok, false);
    assert.equal(guard.error, 'Administrator access required.');
  }
});

test('getEnabledRole returns null for disabled, missing or unknown users', async () => {
  const store = makeStore();
  assert.equal(await getEnabledRole(store, 'student-2'), null);
  assert.equal(await getEnabledRole(store, 'missing-user'), null);
  assert.equal(await getEnabledRole(store, 'admin-1'), 'admin');
  assert.equal((await requireEnabledAdmin(store, { id: 'admin-1', role: 'admin' })).ok, true);
  assert.equal((await requireEnabledAdmin(store, { id: 'missing-user', role: 'admin' })).ok, false);
});

test('every admin action refuses a non-admin caller', async () => {
  for (const { label, actor } of nonAdmins) {
    const store = makeStore();
    const options = makeOptions();

    const users = await listUsers(store, actor);
    assert.equal(users.status, 403, label);
    assert.equal((await readUser(store, actor, 'student-1')).status, 403, label);
    assert.equal(
      (await setUserEnabled(store, actor, { userId: 'student-2', enabled: true }, options)).status,
      403, label,
    );
    assert.equal(
      (await setUserRole(store, actor, { userId: 'student-2', role: 'reviewer' }, options)).status,
      403, label,
    );
    assert.equal((await getReviewQueueView(store, actor, 'topic-a')).status, 403, label);
    assert.equal(
      (await recordReviewDecision(store, actor, {
        topicId: 'topic-a', itemId: 'question-a', dimension: 'curriculum',
        decision: 'approve', note: 'Synthetic.', digest: 'v1',
      }, options)).status,
      403, label,
    );
    assert.equal((await listReviewDecisions(store, actor, 'topic-a')).status, 403, label);
    assert.equal((await releaseTopics(store, ['topic-a'], actor, options)).status, 403, label);
    assert.equal((await createRelease(store, 'topic-a', actor, options)).status, 403, label);
    assert.equal(
      (await withdrawTopics(store, ['topic-a'], actor, 'Synthetic reason.', options)).status,
      403, label,
    );
    assert.equal((await listReleases(store, actor)).status, 403, label);
    assert.equal(
      (await getAdminDashboard(store, new MemoryDashboardSource(), actor)).status,
      403, label,
    );
    assert.equal((await readAuditView(store, actor)).status, 403, label);

    const savedUser = await store.getUser('student-2');
    assert.equal(savedUser?.enabled, false, label);
    assert.equal((await store.listReleases()).length, 0, label);
    assert.equal((await store.listReviewDecisions()).length, 0, label);
    assert.equal((await store.listAudit()).length, 0, label);
  }
});
