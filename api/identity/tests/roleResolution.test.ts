import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryIdentityStore } from '../memory';
import { isEnabledAdmin, isEnabledStudent, resolveEnabledRole } from '../roleResolution';

describe('server-side enabled role resolution', () => {
  it('returns only one of the three roles from the stored enabled profile', async () => {
    const store = new MemoryIdentityStore({ profiles: [
      { id: 'student-a', role: 'student' },
      { id: 'guardian-a', role: 'guardian' },
      { id: 'admin-a', role: 'admin' },
    ] });
    assert.equal(await resolveEnabledRole(store, 'student-a'), 'student');
    assert.equal(await resolveEnabledRole(store, 'guardian-a'), 'guardian');
    assert.equal(await resolveEnabledRole(store, 'admin-a'), 'admin');
  });
  it('refuses disabled, missing, malformed and unknown role profiles', async () => {
    const store = new MemoryIdentityStore({ profiles: [
      { id: 'disabled-a', role: 'admin', enabled: false },
      { id: 'unknown-a', role: 'owner' },
    ] });
    assert.equal(await resolveEnabledRole(store, 'disabled-a'), null);
    assert.equal(await resolveEnabledRole(store, 'missing-a'), null);
    assert.equal(await resolveEnabledRole(store, '../admin'), null);
    assert.equal(await resolveEnabledRole(store, 'unknown-a'), null);
  });
  it('checks admin by the stored role only', async () => {
    const store = new MemoryIdentityStore({ profiles: [
      { id: 'admin-a', role: 'admin' },
      { id: 'student-a', role: 'student' },
      { id: 'disabled-a', role: 'admin', enabled: false },
    ] });
    assert.equal(await isEnabledAdmin(store, 'admin-a'), true);
    assert.equal(await isEnabledAdmin(store, 'student-a'), false);
    assert.equal(await isEnabledAdmin(store, 'disabled-a'), false);
    assert.equal(await isEnabledStudent(store, 'student-a'), true);
  });
  it('reads only the requested user profile', async () => {
    const store = new MemoryIdentityStore({ profiles: [
      { id: 'admin-a', role: 'admin' }, { id: 'student-a', role: 'student' },
    ] });
    await isEnabledAdmin(store, 'admin-a');
    assert.deepEqual(store.reads, [{ kind: 'profile', id: 'admin-a' }]);
  });
});
