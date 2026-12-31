import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryIdentityStore } from '../memory';
import { lookupOwnProfile, lookupProfileForCaller } from '../profileLookup';

describe('profile lookup authorization boundaries', () => {
  it('does not disclose whether another student profile exists', async () => {
    const store = new MemoryIdentityStore({ profiles: [{ id: 'student-a', role: 'student' }] });
    const existing = await lookupProfileForCaller(store, 'student-a', 'student-b');
    const absent = await lookupProfileForCaller(store, 'student-a', 'missing-b');
    assert.deepEqual(existing, { ok: false, reason: 'forbidden' });
    assert.deepEqual(absent, { ok: false, reason: 'forbidden' });
  });

  it('refuses a disabled caller before reading any target or guardian link', async () => {
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'guardian-a', role: 'guardian', enabled: false }, { id: 'student-a', role: 'student' }],
      links: [{ guardianId: 'guardian-a', childId: 'student-a', linkedAt: 'now', status: 'active' }],
    });
    assert.deepEqual(await lookupProfileForCaller(store, 'guardian-a', 'student-a'), { ok: false, reason: 'not_found' });
    assert.deepEqual(store.reads, [{ kind: 'profile', id: 'guardian-a' }]);
  });

  it('requires the linked target to be a student profile', async () => {
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'guardian-a', role: 'guardian' }, { id: 'guardian-b', role: 'guardian' }],
      links: [{ guardianId: 'guardian-a', childId: 'guardian-b', linkedAt: 'now', status: 'active' }],
    });
    assert.deepEqual(await lookupProfileForCaller(store, 'guardian-a', 'guardian-b'), { ok: false, reason: 'forbidden' });
  });

  it('refuses a guardian link that is pending or revoked', async () => {
    for (const status of ['pending', 'revoked'] as const) {
      const store = new MemoryIdentityStore({
        profiles: [{ id: 'guardian-a', role: 'guardian' }, { id: 'student-a', role: 'student' }],
        links: [{ guardianId: 'guardian-a', childId: 'student-a', linkedAt: 'now', status }],
      });
      assert.deepEqual(await lookupProfileForCaller(store, 'guardian-a', 'student-a'), { ok: false, reason: 'forbidden' });
    }
  });

  it('refuses malformed ids before performing store reads', async () => {
    const store = new MemoryIdentityStore({ profiles: [{ id: 'student-a', role: 'student' }] });
    assert.deepEqual(await lookupOwnProfile(store, '../student-a'), { ok: false, reason: 'not_found' });
    assert.deepEqual(await lookupProfileForCaller(store, 'student-a', 'bad/id'), { ok: false, reason: 'not_found' });
    assert.deepEqual(store.reads, []);
  });

  it('allows an admin to read another role without a guardian link', async () => {
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'admin-a', role: 'admin' }, { id: 'guardian-a', role: 'guardian' }],
    });
    const result = await lookupProfileForCaller(store, 'admin-a', 'guardian-a');
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.profile.role, 'guardian');
    assert.deepEqual(store.reads.map((entry) => entry.id), ['admin-a', 'guardian-a']);
  });

  it('refuses an admin profile target that is disabled', async () => {
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'admin-a', role: 'admin' }, { id: 'disabled-a', role: 'student', enabled: false }],
    });
    assert.deepEqual(await lookupProfileForCaller(store, 'admin-a', 'disabled-a'), { ok: false, reason: 'disabled' });
  });
});
