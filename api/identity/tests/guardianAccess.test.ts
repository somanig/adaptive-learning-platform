import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getGuardianChildLink, hasActiveGuardianConsent, isActiveGuardianLink, isGuardianUser, verifyActiveGuardianLink } from '../guardianAccess';
import { MemoryIdentityStore } from '../memory';
import type { GuardianLink } from '../ports';

const activeLink: GuardianLink = {
  guardianId: 'guardian-a', childId: 'student-a', linkedAt: '2026-01-01', status: 'active',
  consents: [
    { guardianId: 'guardian-a', scope: 'practice', grantedAt: '2026-01-02', withdrawnAt: null },
    { guardianId: 'guardian-a', scope: 'analytics', grantedAt: '2026-01-02', withdrawnAt: '2026-01-03' },
  ],
};

describe('guardian link and consent ownership', () => {
  it('recognizes only an enabled guardian profile', async () => {
    const store = new MemoryIdentityStore({ profiles: [
      { id: 'guardian-a', role: 'guardian' },
      { id: 'student-a', role: 'student' },
      { id: 'disabled-g', role: 'guardian', enabled: false },
      { id: 'legacy-parent', role: 'parent' },
    ] });
    assert.equal(await isGuardianUser(store, 'guardian-a'), true);
    assert.equal(await isGuardianUser(store, 'student-a'), false);
    assert.equal(await isGuardianUser(store, 'disabled-g'), false);
    assert.equal(await isGuardianUser(store, 'legacy-parent'), false);
    assert.equal(await isGuardianUser(store, 'bad/id'), false);
  });

  it('requires the active link to belong to the authenticated guardian', async () => {
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'guardian-a', role: 'guardian' }, { id: 'guardian-b', role: 'guardian' }],
      links: [activeLink],
    });
    assert.equal((await getGuardianChildLink(store, 'guardian-a', 'student-a')).ok, true);
    assert.deepEqual(await getGuardianChildLink(store, 'guardian-b', 'student-a'), { ok: false, reason: 'link_missing' });
    assert.equal(await verifyActiveGuardianLink(store, 'guardian-a', 'student-a'), true);
    assert.equal(await verifyActiveGuardianLink(store, 'guardian-b', 'student-a'), false);
  });

  it('refuses pending, revoked and absent links', async () => {
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'guardian-a', role: 'guardian' }],
      links: [
        { guardianId: 'guardian-a', childId: 'pending-child', linkedAt: 'now', status: 'pending' },
        { guardianId: 'guardian-a', childId: 'revoked-child', linkedAt: 'now', status: 'revoked' },
      ],
    });
    assert.equal(isActiveGuardianLink({ guardianId: 'guardian-a', childId: 'legacy-child', linkedAt: 'now', active: true }), true);
    assert.equal((await getGuardianChildLink(store, 'guardian-a', 'pending-child')).ok, false);
    assert.equal((await getGuardianChildLink(store, 'guardian-a', 'revoked-child')).ok, false);
    assert.equal((await getGuardianChildLink(store, 'guardian-a', 'missing-child')).ok, false);
  });

  it('requires consent to be owned by the same guardian and not withdrawn', async () => {
    const link: GuardianLink = { ...activeLink, consents: [
      { guardianId: 'guardian-b', scope: 'practice', grantedAt: 'now', withdrawnAt: null },
      { guardianId: 'guardian-a', scope: 'practice', grantedAt: 'now', withdrawnAt: 'later' },
    ] };
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'guardian-a', role: 'guardian' }],
      links: [link],
    });
    assert.equal(await hasActiveGuardianConsent(store, 'guardian-a', 'student-a'), false);
  });

  it('allows practice or all consent for practice, not analytics-only consent', async () => {
    const analyticsOnly: GuardianLink = { ...activeLink, consents: [
      { guardianId: 'guardian-a', scope: 'analytics', grantedAt: 'now', withdrawnAt: null },
    ] };
    const practiceStore = new MemoryIdentityStore({
      profiles: [{ id: 'guardian-a', role: 'guardian' }],
      links: [activeLink],
    });
    const analyticsStore = new MemoryIdentityStore({
      profiles: [{ id: 'guardian-a', role: 'guardian' }],
      links: [analyticsOnly],
    });
    assert.equal(await hasActiveGuardianConsent(practiceStore, 'guardian-a', 'student-a', 'practice'), true);
    assert.equal(await hasActiveGuardianConsent(practiceStore, 'guardian-a', 'student-a', 'analytics'), false);
    assert.equal(await hasActiveGuardianConsent(analyticsStore, 'guardian-a', 'student-a', 'practice'), false);
    assert.equal(await hasActiveGuardianConsent(analyticsStore, 'guardian-a', 'student-a', 'analytics'), true);
  });

  it('does not allow an inactive link to carry forward old consent', async () => {
    const revoked: GuardianLink = { ...activeLink, status: 'revoked' };
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'guardian-a', role: 'guardian' }],
      links: [revoked],
    });
    assert.equal(await hasActiveGuardianConsent(store, 'guardian-a', 'student-a'), false);
  });
});
