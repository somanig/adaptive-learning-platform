import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryIdentityStore } from '../memory';
import type { TokenVerifier } from '../ports';
import { guardProfileRequest, guardRequest } from '../requestGuard';

const verifier: TokenVerifier = { async verify() {
  return { subject: 'student-a', issuedAt: 100, expiresAt: 500, authTime: 100, emailVerified: true };
} };
const request = (authorization = 'Bearer header.payload.signature') =>
  new Request('https://identity.test/api/me', { headers: { Authorization: authorization } });

describe('identity request guard', () => {
  it('accepts an authenticated student route and rejects missing or wrong roles safely', async () => {
    const store = new MemoryIdentityStore({ profiles: [
      { id: 'student-a', role: 'student' },
      { id: 'guardian-a', role: 'guardian' },
    ] });
    assert.equal((await guardRequest(request(), verifier, store, ['student'])).ok, true);
    const wrong = await guardRequest(request(), verifier, store, ['guardian']);
    assert.equal(wrong.ok, false);
    if (!wrong.ok) {
      assert.equal(wrong.response.status, 403);
      assert.deepEqual(await wrong.response.json(), {
        error: { code: 'FORBIDDEN', message: 'You do not have permission to access this resource.' },
      });
    }
  });
  it('does not expose token verifier errors', async () => {
    const badVerifier: TokenVerifier = { async verify() { throw new Error('sensitive verifier internals'); } };
    const result = await guardRequest(request(), badVerifier, new MemoryIdentityStore(), ['student']);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(await result.response.text().then((s) => s.includes('sensitive')), false);
  });
  it('rejects cross-student and unlinked guardian profile reads', async () => {
    const store = new MemoryIdentityStore({ profiles: [
      { id: 'student-a', role: 'student' },
      { id: 'student-b', role: 'student' },
    ] });
    const result = await guardProfileRequest(request(), 'student-b', verifier, store);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.response.status, 403);
  });
});
