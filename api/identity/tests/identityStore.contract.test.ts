import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { IdentityStore } from '../ports';
import { MemoryIdentityStore } from '../memory';

describe('IdentityStore port contract', () => {
  it('exposes only profile-by-id and guardian-link-by-child reads', () => {
    const store: IdentityStore = new MemoryIdentityStore();
    assert.equal(typeof store.getProfileById, 'function');
    assert.equal(typeof store.getGuardianLinkByChildId, 'function');
    assert.equal('listProfiles' in store, false);
    assert.equal('listGuardianLinks' in store, false);
  });

  it('reads a profile using the exact supplied stable id', async () => {
    const store = new MemoryIdentityStore({ profiles: [
      { id: 'student-a', role: 'student' },
      { id: 'student-b', role: 'student' },
    ] });
    const result = await store.getProfileById('student-b');
    assert.equal(result?.id, 'student-b');
    assert.deepEqual(store.reads, [{ kind: 'profile', id: 'student-b' }]);
  });

  it('reads a guardian link using the child id and returns the owning guardian id', async () => {
    const store = new MemoryIdentityStore({ links: [
      { guardianId: 'guardian-a', childId: 'student-a', linkedAt: 'now', status: 'active' },
      { guardianId: 'guardian-b', childId: 'student-b', linkedAt: 'now', status: 'active' },
    ] });
    const result = await store.getGuardianLinkByChildId('student-b');
    assert.equal(result?.guardianId, 'guardian-b');
    assert.equal(result?.childId, 'student-b');
    assert.deepEqual(store.reads, [{ kind: 'guardian-link', id: 'student-b' }]);
  });

  it('returns null for unknown ids rather than a default identity', async () => {
    const store: IdentityStore = new MemoryIdentityStore();
    assert.equal(await store.getProfileById('unseeded-user'), null);
    assert.equal(await store.getGuardianLinkByChildId('unseeded-child'), null);
  });

  it('does not mutate the stored link when a consumer changes nested consent data', async () => {
    const store = new MemoryIdentityStore({ links: [{
      guardianId: 'guardian-a', childId: 'student-a', linkedAt: 'now', status: 'active',
      consents: [{ guardianId: 'guardian-a', scope: 'practice', grantedAt: 'now', withdrawnAt: null }],
    }] });
    const link = await store.getGuardianLinkByChildId('student-a');
    if (link?.consents?.[0]) link.consents[0].withdrawnAt = 'withdrawn';
    const reread = await store.getGuardianLinkByChildId('student-a');
    assert.equal(reread?.consents?.[0]?.withdrawnAt, null);
  });
});
