import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryIdentityStore } from '../memory';
import type { TokenVerifier } from '../ports';
import { guardAdminRequest, guardGuardianChildRequest, guardProfileRequest, guardRequest } from '../requestGuard';

const verifierFor = (subject: string): TokenVerifier => ({ async verify() {
  return { subject, issuedAt: 100, expiresAt: 500, authTime: 100, emailVerified: true };
} });
const request = (authorization = 'Bearer header.payload.signature') =>
  new Request('https://identity.test/api/me', { headers: { Authorization: authorization } });

describe('identity request guard', () => {
  it('accepts an authenticated student route and rejects missing or wrong roles safely', async () => {
    const verifier = verifierFor('student-a');
    const store = new MemoryIdentityStore({ profiles: [
      { id: 'student-a', role: 'student' }, { id: 'guardian-a', role: 'guardian' },
    ] });
    assert.equal((await guardRequest(request(), verifier, store, ['student'], 200)).ok, true);
    const wrong = await guardRequest(request(), verifier, store, ['guardian'], 200);
    assert.equal(wrong.ok, false);
    if (!wrong.ok) {
      assert.equal(wrong.response.status, 403);
      assert.equal(wrong.response.headers.get('Cache-Control'), 'no-store');
      assert.deepEqual(await wrong.response.json(), {
        error: { code: 'FORBIDDEN', message: 'You do not have permission to access this resource.' },
      });
    }
  });

  it('does not expose token verifier errors', async () => {
    const badVerifier: TokenVerifier = { async verify() { throw new Error('sensitive verifier internals'); } };
    const result = await guardRequest(request(), badVerifier, new MemoryIdentityStore(), ['student'], 200);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(await result.response.text().then((s) => s.includes('sensitive')), false);
  });

  it('rejects cross-student profile reads with 403 after a valid session', async () => {
    const store = new MemoryIdentityStore({ profiles: [
      { id: 'student-a', role: 'student' }, { id: 'student-b', role: 'student' },
    ] });
    const result = await guardProfileRequest(request(), 'student-b', verifierFor('student-a'), store, 200);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.response.status, 403);
  });

  it('allows a guardian to access only a child linked to that guardian', async () => {
    const store = new MemoryIdentityStore({
      profiles: [{ id: 'guardian-a', role: 'guardian' }, { id: 'guardian-b', role: 'guardian' }],
      links: [{ guardianId: 'guardian-a', childId: 'student-a', linkedAt: 'now', status: 'active' }],
    });
    const ownChild = await guardGuardianChildRequest(request(), 'student-a', verifierFor('guardian-a'), store, 200);
    const otherChild = await guardGuardianChildRequest(request(), 'student-a', verifierFor('guardian-b'), store, 200);
    assert.equal(ownChild.ok, true);
    assert.equal(otherChild.ok, false);
    if (!otherChild.ok) assert.equal(otherChild.response.status, 403);
  });

  it('allows admin access based only on the stored admin role', async () => {
    const adminStore = new MemoryIdentityStore({ profiles: [{ id: 'admin-a', role: 'admin' }] });
    const result = await guardAdminRequest(request(), verifierFor('admin-a'), adminStore, 200);
    assert.equal(result.ok, true);
    const studentStore = new MemoryIdentityStore({ profiles: [{ id: 'student-a', role: 'student' }] });
    const denied = await guardAdminRequest(request(), verifierFor('student-a'), studentStore, 200);
    assert.equal(denied.ok, false);
    if (!denied.ok) assert.equal(denied.response.status, 403);
  });
});
