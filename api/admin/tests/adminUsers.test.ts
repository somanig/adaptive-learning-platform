import assert from 'node:assert/strict';
import test from 'node:test';
import { listUsers, readUser, setUserEnabled, setUserRole } from '../users';
import { adminOne, makeOptions, makeStore, student } from './helpers';

test('admin lists users with safe fields and can search by id', async () => {
  const store = makeStore();
  const result = await listUsers(store, adminOne);
  assert.equal(result.ok, true);
  assert.equal(result.status, 200);
  assert.deepEqual(result.users?.map((user) => user.id), [
    'admin-1', 'admin-2', 'guardian-1', 'reviewer-1', 'student-1', 'student-2',
  ]);
  for (const user of result.users ?? []) {
    assert.deepEqual(Object.keys(user).sort(), ['createdAt', 'enabled', 'id', 'role']);
  }

  const searched = await listUsers(store, adminOne, { search: 'student' });
  assert.deepEqual(searched.users?.map((user) => user.id), ['student-1', 'student-2']);
  assert.equal((await listUsers(store, adminOne, { search: 'x'.repeat(101) })).status, 400);
});

test('admin toggles one enabled flag and records the action once', async () => {
  const store = makeStore();
  const options = makeOptions();
  const enabled = await setUserEnabled(
    store,
    adminOne,
    { userId: 'student-2', enabled: true },
    options,
  );
  assert.equal(enabled.status, 200);
  assert.equal(enabled.user?.enabled, true);
  assert.equal((await store.getUser('student-2'))?.enabled, true);
  assert.equal((await store.getUser('student-1'))?.enabled, true);

  const disabled = await setUserEnabled(
    store,
    adminOne,
    { userId: 'student-1', enabled: false },
    options,
  );
  assert.equal(disabled.user?.enabled, false);

  const audit = await store.listAudit();
  assert.equal(audit.length, 2);
  assert.equal(audit[0].action, 'user.disabled');
  assert.equal(audit[0].actor, 'admin-1');
  assert.equal(audit[0].target, 'student-1');
  assert.equal(audit[1].action, 'user.enabled');
  assert.equal(audit[1].at, '2026-12-31T10:00:00.000Z');
});

test('admin toggling validates input and refuses a missing user', async () => {
  const store = makeStore();
  assert.equal(
    (await setUserEnabled(store, adminOne, { userId: 'bad id!', enabled: true })).status,
    400,
  );
  assert.equal(
    (await setUserEnabled(store, adminOne, { userId: 'student-1', enabled: 'yes' })).status,
    400,
  );
  assert.equal(
    (await setUserEnabled(store, adminOne, { userId: 'missing-user', enabled: true })).status,
    404,
  );
  assert.equal((await store.listAudit()).length, 0);
});

test('admin changes one role, refuses unknown roles and audits the change', async () => {
  const store = makeStore();
  const options = makeOptions();
  const changed = await setUserRole(
    store,
    adminOne,
    { userId: 'student-2', role: 'reviewer' },
    options,
  );
  assert.equal(changed.status, 200);
  assert.equal(changed.user?.role, 'reviewer');
  assert.equal((await store.getUser('student-2'))?.role, 'reviewer');

  const refused = await setUserRole(
    store,
    adminOne,
    { userId: 'student-1', role: 'superuser' },
  );
  assert.equal(refused.status, 400);
  assert.equal((await store.getUser('student-1'))?.role, 'student');
  assert.equal(
    (await setUserRole(store, adminOne, { userId: 'missing-user', role: 'admin' })).status,
    404,
  );

  const audit = await store.listAudit();
  assert.equal(audit.length, 1);
  assert.equal(audit[0].action, 'user.role_changed');
  assert.equal(audit[0].actor, 'admin-1');
  assert.equal(audit[0].target, 'student-2');
  assert.equal(audit[0].at, '2026-12-31T10:00:00.000Z');

  const single = await readUser(store, adminOne, 'student-1');
  assert.equal(single.user?.role, 'student');
  assert.equal((await readUser(store, adminOne, 'missing-user')).status, 404);
  assert.equal((await listUsers(store, student)).status, 403);
});
