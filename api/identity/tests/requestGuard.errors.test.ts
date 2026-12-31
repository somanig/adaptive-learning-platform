import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { TokenVerifier } from '../ports';
import { MemoryIdentityStore } from '../memory';
import { guardAdminRequest, guardRequest } from '../requestGuard';

const request = (authorization = 'Bearer header.payload.signature') =>
  new Request('https://identity.test/protected', { headers: { Authorization: authorization } });
const verifier: TokenVerifier = { async verify() {
  return { subject: 'student-a', issuedAt: 100, expiresAt: 500, authTime: 100, emailVerified: true };
} };

describe('safe request guard errors', () => {
  it('returns 401 for absent bearer credentials without exposing implementation detail', async () => {
    const result = await guardRequest(request(''), verifier, new MemoryIdentityStore(), ['student'], 200);
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.response.status, 401);
      assert.equal(result.response.headers.get('Cache-Control'), 'no-store');
      assert.equal((await result.response.text()).includes('Firebase'), false);
    }
  });

  it('returns 403 for a valid but un-enrolled identity', async () => {
    const result = await guardRequest(request(), verifier, new MemoryIdentityStore(), ['student'], 200);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.response.status, 403);
  });

  it('returns 403 for a valid identity with the wrong role', async () => {
    const store = new MemoryIdentityStore({ profiles: [{ id: 'student-a', role: 'student' }] });
    const result = await guardAdminRequest(request(), verifier, store, 200);
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.response.status, 403);
      const body = await result.response.text();
      assert.equal(body.includes('student-a'), false);
      assert.equal(body.includes('stack'), false);
    }
  });

  it('returns a generic message when a verifier rejects a token', async () => {
    const rejecting: TokenVerifier = { async verify() { throw new Error('private signature trace'); } };
    const result = await guardRequest(request(), rejecting, new MemoryIdentityStore(), ['student'], 200);
    assert.equal(result.ok, false);
    if (!result.ok) {
      const body = await result.response.text();
      assert.equal(body.includes('private signature trace'), false);
      assert.equal(body.includes('stack'), false);
    }
  });
});
