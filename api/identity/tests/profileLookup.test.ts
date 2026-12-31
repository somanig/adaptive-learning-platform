import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryIdentityStore } from '../memory';
import { lookupProfileForCaller, lookupOwnProfile } from '../profileLookup';

const profiles = [
  { id: 'student-a', role: 'student' },
  { id: 'student-b', role: 'student' },
  { id: 'guardian-a', role: 'guardian' },
  { id: 'guardian-b', role: 'guardian' },
  { id: 'admin-a', role: 'admin' },
  { id: 'mystery', role: 'superuser' },
] as const;

describe('caller-scoped profile lookup', () => {
  it('lets a student read their own profile only', async () => {
    const store = new MemoryIdentityStore({ profiles });
    assert.equal((await lookupProfileForCaller(store, 'student-a', 'student-a')).ok, true);
    assert.deepEqual(await lookupProfileForCaller(store, 'student-a', 'student-b'), { ok: false, reason: 'forbidden' });
    assert.deepEqual(store.reads.map((read) => read.id), ['student-a', 'student-a']);
  });

  it('lets a guardian read only an actively linked child', async () => {
    const store = new MemoryIdentityStore({
      profiles,
      links: [{ guardianId: 'guardian-a', childId: 'student-a', linkedAt: '2026-01-01', active: true }],
    });
    assert.equal((await lookupProfileForCaller(store, 'guardian-a', 'student-a')).ok, true);
    assert.deepEqual(await lookupProfileForCaller(store, 'guardian-a', 'student-b'), { ok: false, reason: 'forbidden' });
    assert.deepEqual(await lookupProfileForCaller(store, 'guardian-b', 'student-a'), { ok: false, reason: 'forbidden' });
  });

  it('allows an admin to read an existing enabled profile by role only', async () => {
    const store = new MemoryIdentityStore({ profiles });
    const result = await lookupProfileForCaller(store, 'admin-a', 'student-b');
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.profile.id, 'student-b');
  });

  it('refuses unknown, missing and disabled profiles', async () => {
    const store = new MemoryIdentityStore({ profiles: [...profiles, { id: 'disabled', role: 'student', enabled: false }] });
    assert.deepEqual(await lookupProfileForCaller(store, 'mystery', 'student-a'), { ok: false, reason: 'forbidden' });
    assert.deepEqual(await lookupOwnProfile(store, 'missing'), { ok: false, reason: 'not_found' });
    assert.deepEqual(await lookupOwnProfile(store, 'disabled'), { ok: false, reason: 'disabled' });
  });

  it('reads only caller, link and target records needed for each guardian access decision', async () => {
    const store = new MemoryIdentityStore({
      profiles,
      links: [{ guardianId: 'guardian-a', childId: 'student-a', linkedAt: 'now', active: true }],
    });
    await lookupProfileForCaller(store, 'guardian-a', 'student-a');
    assert.deepEqual(store.reads, [
      { kind: 'profile', id: 'guardian-a' },
      { kind: 'guardian-link', id: 'student-a', guardianId: 'guardian-a' },
      { kind: 'profile', id: 'student-a' },
    ]);
  });

  it('allows separate guardians to read the same child only through their own link', async () => {
    const store = new MemoryIdentityStore({
      profiles: [
        { id: 'guardian-a', role: 'guardian' }, { id: 'guardian-b', role: 'guardian' },
        { id: 'student-a', role: 'student' },
      ],
      links: [
        { guardianId: 'guardian-a', childId: 'student-a', linkedAt: 'now', status: 'active' },
        { guardianId: 'guardian-b', childId: 'student-a', linkedAt: 'now', status: 'active' },
      ],
    });
    assert.equal((await lookupProfileForCaller(store, 'guardian-a', 'student-a')).ok, true);
    assert.equal((await lookupProfileForCaller(store, 'guardian-b', 'student-a')).ok, true);
    assert.deepEqual(store.reads.filter((read) => read.kind === 'guardian-link').map((read) => read.guardianId),
      ['guardian-a', 'guardian-b']);
  });
});
