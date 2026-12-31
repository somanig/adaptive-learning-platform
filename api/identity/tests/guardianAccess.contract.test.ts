import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryIdentityStore } from '../memory';
import { getGuardianChildLink, hasActiveGuardianConsent } from '../guardianAccess';
import type { GuardianConsentScope } from '../ports';

describe('guardian ownership and consent contract', () => {
  const scopes: GuardianConsentScope[] = ['practice', 'analytics', 'all'];

  it('rejects a guardian id that does not match the link owner', async () => {
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'guardian-a', role: 'guardian' }, { id: 'guardian-b', role: 'guardian' }],
      links: [{ guardianId: 'guardian-a', childId: 'student-a', linkedAt: 'now', status: 'active' }],
    });
    assert.deepEqual(await getGuardianChildLink(store, 'guardian-b', 'student-a'), {
      ok: false, reason: 'link_missing',
    });
  });

  it('does not treat a child account as a guardian even when a link points at it', async () => {
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'student-a', role: 'student' }],
      links: [{ guardianId: 'student-a', childId: 'student-b', linkedAt: 'now', status: 'active' }],
    });
    assert.deepEqual(await getGuardianChildLink(store, 'student-a', 'student-b'), {
      ok: false, reason: 'not_guardian',
    });
  });

  it('requires the requested consent scope or an all-scope grant', async () => {
    for (const scope of scopes) {
      const store = new MemoryIdentityStore({
        profiles: [{ id: 'guardian-a', role: 'guardian' }],
        links: [{
          guardianId: 'guardian-a', childId: 'student-a', linkedAt: 'now', status: 'active',
          consents: [{ guardianId: 'guardian-a', scope, grantedAt: 'now', withdrawnAt: null }],
        }],
      });
      const practice = await hasActiveGuardianConsent(store, 'guardian-a', 'student-a', 'practice');
      const analytics = await hasActiveGuardianConsent(store, 'guardian-a', 'student-a', 'analytics');
      assert.equal(practice, scope === 'practice' || scope === 'all');
      assert.equal(analytics, scope === 'analytics' || scope === 'all');
    }
  });

  it('does not infer consent from a link with no consent rows', async () => {
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'guardian-a', role: 'guardian' }],
      links: [{ guardianId: 'guardian-a', childId: 'student-a', linkedAt: 'now', status: 'active' }],
    });
    assert.equal(await hasActiveGuardianConsent(store, 'guardian-a', 'student-a'), false);
  });

  it('keeps consent scope separate from link ownership and active status', async () => {
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'guardian-a', role: 'guardian' }],
      links: [{
        guardianId: 'guardian-a', childId: 'student-a', linkedAt: 'now', status: 'active',
        consents: [
          { guardianId: 'guardian-a', scope: 'practice', grantedAt: 'now', withdrawnAt: null },
          { guardianId: 'guardian-a', scope: 'analytics', grantedAt: 'now', withdrawnAt: 'withdrawn' },
        ],
      }],
    });
    assert.equal(await hasActiveGuardianConsent(store, 'guardian-a', 'student-a', 'practice'), true);
    assert.equal(await hasActiveGuardianConsent(store, 'guardian-a', 'student-a', 'analytics'), false);
  });
});
