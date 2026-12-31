import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryIdentityStore } from '../memory';

describe('MemoryIdentityStore', () => {
  it('returns defensive copies and records caller-scoped read keys', async () => {
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'student-a', role: 'student' }],
      links: [{ guardianId: 'guardian-a', childId: 'student-a', linkedAt: 'now', active: true }],
    });
    const profile = await store.getProfileById('student-a');
    if (profile) profile.role = 'admin';
    const link = await store.getGuardianLinkByChildId('student-a');
    if (link) link.active = false;
    assert.equal((await store.getProfileById('student-a'))?.role, 'student');
    assert.equal((await store.getGuardianLinkByChildId('student-a'))?.active, true);
    assert.deepEqual(store.reads.map((read) => read.kind), ['profile', 'guardian-link', 'profile', 'guardian-link']);
  });
  it('supports replacing seeded profile and guardian link records', async () => {
    const store = new MemoryIdentityStore();
    store.putProfile({ id: 'guardian-a', role: 'guardian' });
    store.putGuardianLink({ guardianId: 'guardian-a', childId: 'student-a', linkedAt: 'now', active: true });
    assert.equal((await store.getProfileById('guardian-a'))?.role, 'guardian');
    assert.equal((await store.getGuardianLinkByChildId('student-a'))?.guardianId, 'guardian-a');
  });
});
