import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { TokenVerifier } from '../ports';
import { MemoryIdentityStore } from '../memory';
import { guardGuardianChildRequest, guardRequest } from '../requestGuard';
import { hasActiveGuardianConsent } from '../guardianAccess';

const NOW = 1_500;
const tokenVerifier = (subject: string): TokenVerifier => ({ async verify() {
  return { subject, issuedAt: 1_000, expiresAt: 2_000, authTime: 1_000, emailVerified: true };
} });
const request = () => new Request('https://identity.test/api/guardian/children', {
  headers: { Authorization: 'Bearer header.payload.signature' },
});

describe('ported guardian identity assertions', () => {
  it('rejects missing sign-in and a student on a guardian-only route', async () => {
    const store = new MemoryIdentityStore({ profiles: [{ id: 'student-a', role: 'student' }] });
    const missing = await guardRequest(new Request('https://identity.test'), tokenVerifier('student-a'), store, ['guardian'], NOW);
    const wrongRole = await guardRequest(request(), tokenVerifier('student-a'), store, ['guardian'], NOW);
    assert.equal(missing.ok, false);
    assert.equal(wrongRole.ok, false);
    if (!missing.ok) assert.equal(missing.response.status, 401);
    if (!wrongRole.ok) assert.equal(wrongRole.response.status, 403);
  });

  it('lets a guardian access their own linked child only', async () => {
    const store = new MemoryIdentityStore({
      profiles: [
        { id: 'guardian-a', role: 'guardian' }, { id: 'guardian-b', role: 'guardian' },
        { id: 'student-a', role: 'student' },
      ],
      links: [{ guardianId: 'guardian-a', childId: 'student-a', linkedAt: '2026-01-01', status: 'active' }],
    });
    const own = await guardGuardianChildRequest(request(), 'student-a', tokenVerifier('guardian-a'), store, NOW);
    const other = await guardGuardianChildRequest(request(), 'student-a', tokenVerifier('guardian-b'), store, NOW);
    assert.equal(own.ok, true);
    assert.equal(other.ok, false);
    if (!other.ok) assert.equal(other.response.status, 403);
  });

  it('requires active, guardian-owned consent for practice access', async () => {
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'guardian-a', role: 'guardian' }],
      links: [{
        guardianId: 'guardian-a', childId: 'student-a', linkedAt: '2026-01-01', status: 'active',
        consents: [{ guardianId: 'guardian-a', scope: 'all', grantedAt: '2026-01-02', withdrawnAt: null }],
      }],
    });
    assert.equal(await hasActiveGuardianConsent(store, 'guardian-a', 'student-a', 'practice'), true);
  });

  it('blocks practice after the guardian withdraws the practice consent', async () => {
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'guardian-a', role: 'guardian' }],
      links: [{
        guardianId: 'guardian-a', childId: 'student-a', linkedAt: '2026-01-01', status: 'active',
        consents: [{ guardianId: 'guardian-a', scope: 'all', grantedAt: '2026-01-02', withdrawnAt: '2026-01-03' }],
      }],
    });
    assert.equal(await hasActiveGuardianConsent(store, 'guardian-a', 'student-a', 'practice'), false);
  });
});
