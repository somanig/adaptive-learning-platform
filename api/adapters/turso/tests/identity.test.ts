import test from 'node:test';
import assert from 'node:assert/strict';
import { lookupOwnProfile } from '../../../identity/profileLookup';
import { TursoIdentityStore } from '../identity';
import { FakeSqlClient, queryRows } from './fakeSqlClient';

test('reads a profile by id with a bound parameter', async () => {
  const client = new FakeSqlClient().onQuery(/FROM profiles WHERE id = \?/, () =>
    queryRows({ id: 'student-sample', role: 'student', created_at: '2026-12-31T09:00:00.000Z' }));
  const store = new TursoIdentityStore(client);

  const profile = await store.getProfileById('student-sample');

  assert.deepEqual(profile, {
    id: 'student-sample',
    role: 'student',
    createdAt: '2026-12-31T09:00:00.000Z',
  });
  const call = client.calls[0];
  assert.ok(call);
  assert.equal(call.sql, 'SELECT * FROM profiles WHERE id = ?');
  assert.deepEqual(call.params, ['student-sample']);
  assert.equal(call.sql.includes('student-sample'), false);
});

test('maps a disabled profile and fails the own-profile lookup closed', async () => {
  const client = new FakeSqlClient().onQuery(/FROM profiles WHERE id = \?/, () =>
    queryRows({ id: 'student-sample', role: 'student', enabled: 0 }));
  const store = new TursoIdentityStore(client);

  const profile = await store.getProfileById('student-sample');
  assert.equal(profile?.enabled, false);

  const lookup = await lookupOwnProfile(store, 'student-sample');
  assert.deepEqual(lookup, { ok: false, reason: 'disabled' });
});

test('returns null for an unknown profile', async () => {
  const client = new FakeSqlClient().onQuery(/FROM profiles WHERE id = \?/, () => queryRows());
  const store = new TursoIdentityStore(client);

  assert.equal(await store.getProfileById('missing-sample'), null);
});

test('scopes a guardian link read to the caller guardian id', async () => {
  const client = new FakeSqlClient().onQuery(/WHERE learner_id = \? AND guardian_user_id = \? AND status = 'active'/, () =>
    queryRows({
      guardian_id: 'guardian-sample',
      child_id: 'student-sample',
      linked_at: '2026-12-31T09:30:00.000Z',
      status: 'active',
    }));
  const store = new TursoIdentityStore(client);

  const link = await store.getGuardianLinkByChildId('student-sample', 'guardian-sample');

  assert.deepEqual(link, {
    guardianId: 'guardian-sample',
    childId: 'student-sample',
    linkedAt: '2026-12-31T09:30:00.000Z',
    status: 'active',
    active: true,
  });
  const call = client.calls[0];
  assert.ok(call);
  assert.equal(call.sql.includes('student-sample'), false);
  assert.equal(call.sql.includes('guardian-sample'), false);
  assert.deepEqual(call.params, ['student-sample', 'guardian-sample']);
});

test('reads a guardian link by child id alone when no guardian id is given', async () => {
  const client = new FakeSqlClient().onQuery(/FROM guardian_links\s+WHERE learner_id = \? AND status = 'active'/, () =>
    queryRows({
      guardian_id: 'guardian-sample',
      child_id: 'student-sample',
      linked_at: '2026-12-31T09:30:00.000Z',
      status: 'active',
    }));
  const store = new TursoIdentityStore(client);

  const link = await store.getGuardianLinkByChildId('student-sample');

  assert.equal(link?.guardianId, 'guardian-sample');
  const call = client.calls[0];
  assert.ok(call);
  assert.deepEqual(call.params, ['student-sample']);
});

test('returns null when no guardian link exists', async () => {
  const client = new FakeSqlClient().onQuery(/FROM guardian_links/, () => queryRows());
  const store = new TursoIdentityStore(client);

  assert.equal(await store.getGuardianLinkByChildId('student-sample', 'guardian-sample'), null);
});

test('never treats a pending or revoked link row as active access', async () => {
  const client = new FakeSqlClient().onQuery(/FROM guardian_links/, () =>
    queryRows({
      guardian_id: 'guardian-sample',
      child_id: 'student-sample',
      linked_at: '2026-12-31T09:30:00.000Z',
      status: 'revoked',
    }));
  const store = new TursoIdentityStore(client);

  assert.equal(await store.getGuardianLinkByChildId('student-sample', 'guardian-sample'), null);
  const call = client.calls[0];
  assert.ok(call);
  assert.equal(call.sql.includes("status = 'active'"), true);
});
