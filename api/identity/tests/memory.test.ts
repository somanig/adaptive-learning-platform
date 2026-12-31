import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryIdentityStore } from '../memory';

describe('MemoryIdentityStore', () => {
  it('returns defensive profile and guardian-link copies', async () => {
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'student-a', role: 'student' }],
      links: [{
        guardianId: 'guardian-a', childId: 'student-a', linkedAt: 'now', status: 'active',
        consents: [{ guardianId: 'guardian-a', scope: 'practice', grantedAt: 'now', withdrawnAt: null }],
      }],
    });
    const profile = await store.getProfileById('student-a');
    if (profile) profile.role = 'admin';
    const link = await store.getGuardianLinkByChildId('student-a');
    if (link?.consents?.[0]) link.consents[0].withdrawnAt = 'later';
    const storedLink = await store.getGuardianLinkByChildId('student-a');
    assert.equal((await store.getProfileById('student-a'))?.role, 'student');
    assert.equal(storedLink?.status, 'active');
    assert.equal(storedLink?.consents?.[0]?.withdrawnAt, null);
  });

  it('records exact profile and guardian-link lookup keys', async () => {
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'guardian-a', role: 'guardian' }],
      links: [{ guardianId: 'guardian-a', childId: 'student-a', linkedAt: 'now', active: true }],
    });
    await store.getProfileById('guardian-a');
    await store.getGuardianLinkByChildId('student-a');
    assert.deepEqual(store.reads, [
      { kind: 'profile', id: 'guardian-a' },
      { kind: 'guardian-link', id: 'student-a' },
    ]);
  });

  it('supports replacing seeded profile and guardian-link records without mutating prior copies', async () => {
    const store = new MemoryIdentityStore();
    store.putProfile({ id: 'guardian-a', role: 'guardian' });
    store.putGuardianLink({ guardianId: 'guardian-a', childId: 'student-a', linkedAt: 'now', status: 'active' });
    const firstRead = await store.getGuardianLinkByChildId('student-a');
    store.putGuardianLink({ guardianId: 'guardian-b', childId: 'student-a', linkedAt: 'later', status: 'revoked' });
    assert.equal((await store.getProfileById('guardian-a'))?.role, 'guardian');
    assert.equal(firstRead?.guardianId, 'guardian-a');
    assert.equal((await store.getGuardianLinkByChildId('student-a'))?.guardianId, 'guardian-b');
  });

  it('does not fabricate missing profiles or links', async () => {
    const store = new MemoryIdentityStore();
    assert.equal(await store.getProfileById('missing'), null);
    assert.equal(await store.getGuardianLinkByChildId('missing'), null);
  });
});
