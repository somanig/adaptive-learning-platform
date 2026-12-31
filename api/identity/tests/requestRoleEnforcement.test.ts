import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryIdentityStore } from '../memory';
import type { TokenVerifier } from '../ports';
import { guardRequest } from '../requestGuard';

const NOW = 200;
const tokenVerifier = (subject: string): TokenVerifier => ({ async verify() {
  return { subject, issuedAt: 100, expiresAt: 500, authTime: 100, emailVerified: true };
} });

describe('request role enforcement', () => {
  it('does not accept a role or user id supplied in request headers', async () => {
    const request = new Request('https://identity.test', { headers: {
      Authorization: 'Bearer header.payload.signature', 'X-Role': 'admin', 'X-User-Id': 'admin-a',
    } });
    const result = await guardRequest(request, tokenVerifier('student-a'),
      new MemoryIdentityStore({ profiles: [{ id: 'student-a', role: 'student' }] }), ['admin'], NOW);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.response.status, 403);
  });

  it('fails closed when the stored role is unknown', async () => {
    const request = new Request('https://identity.test', {
      headers: { Authorization: 'Bearer header.payload.signature' },
    });
    const result = await guardRequest(request, tokenVerifier('unknown-a'),
      new MemoryIdentityStore({ profiles: [{ id: 'unknown-a', role: 'superuser' }] }), ['admin'], NOW);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.response.status, 403);
  });

  it('uses the UID from the verified token to scope the profile read', async () => {
    const request = new Request('https://identity.test', {
      headers: { Authorization: 'Bearer header.payload.signature', 'X-User-Id': 'student-b' },
    });
    const store = new MemoryIdentityStore({ profiles: [
      { id: 'student-a', role: 'student' }, { id: 'student-b', role: 'admin' },
    ] });
    const result = await guardRequest(request, tokenVerifier('student-a'), store, ['student'], NOW);
    assert.equal(result.ok, true);
    assert.deepEqual(store.reads, [{ kind: 'profile', id: 'student-a' }]);
  });
});
