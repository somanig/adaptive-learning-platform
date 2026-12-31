import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryIdentityStore } from '../memory';
import type { TokenVerifier } from '../ports';
import { guardRequest } from '../requestGuard';

describe('request role enforcement', () => {
  it('does not accept a role supplied in request headers', async () => {
    const verifier: TokenVerifier = { async verify() {
      return { subject: 'student-a', issuedAt: 100, expiresAt: 500, authTime: 100, emailVerified: true };
    } };
    const request = new Request('https://identity.test', { headers: {
      Authorization: 'Bearer header.payload.signature', 'X-Role': 'admin', 'X-User-Id': 'admin-a',
    } });
    const result = await guardRequest(request, verifier,
      new MemoryIdentityStore({ profiles: [{ id: 'student-a', role: 'student' }] }), ['admin']);
    assert.equal(result.ok, false);
  });
  it('fails closed when the stored role is unknown', async () => {
    const verifier: TokenVerifier = { async verify() {
      return { subject: 'unknown-a', issuedAt: 100, expiresAt: 500, authTime: 100, emailVerified: true };
    } };
    const result = await guardRequest(new Request('https://identity.test', {
      headers: { Authorization: 'Bearer header.payload.signature' },
    }), verifier, new MemoryIdentityStore({ profiles: [{ id: 'unknown-a', role: 'superuser' }] }), ['admin']);
    assert.equal(result.ok, false);
  });
});
