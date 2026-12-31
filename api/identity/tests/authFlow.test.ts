import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { TokenVerifier } from '../ports';
import { MemoryIdentityStore } from '../memory';
import { guardAdminRequest, guardRequest } from '../requestGuard';

const NOW = 1_500;
const validToken = 'header.payload.signature';
function verifierFor(token: string, subject: string): TokenVerifier {
  return { async verify(candidate) {
    if (candidate !== token) throw new Error('invalid token');
    return { subject, issuedAt: 1_000, expiresAt: 2_000, authTime: 1_000, emailVerified: true };
  } };
}
function request(token?: string, extraHeaders: Record<string, string> = {}): Request {
  return new Request('https://identity.test/api/me', {
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extraHeaders },
  });
}

describe('ported authentication flow assertions', () => {
  it('rejects a request without a Firebase bearer token before reading the store', async () => {
    const store = new MemoryIdentityStore();
    const result = await guardRequest(request(), verifierFor(validToken, 'student-a'), store, ['student'], NOW);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.response.status, 401);
    assert.deepEqual(store.reads, []);
  });

  it('rejects a bad Firebase token before reading the store', async () => {
    const store = new MemoryIdentityStore();
    const result = await guardRequest(request('bad-token'), verifierFor(validToken, 'student-a'), store, ['student'], NOW);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.response.status, 401);
    assert.deepEqual(store.reads, []);
  });

  it('accepts a verified token and records identity under its verified subject', async () => {
    const store = new MemoryIdentityStore({ profiles: [{ id: 'student-a', role: 'student' }] });
    const result = await guardRequest(request(validToken), verifierFor(validToken, 'student-a'), store, ['student'], NOW);
    assert.deepEqual(result, { ok: true, identity: { userId: 'student-a', role: 'student' } });
    assert.deepEqual(store.reads, [{ kind: 'profile', id: 'student-a' }]);
  });

  it('does not accept a caller-supplied development UID or role', async () => {
    const store = new MemoryIdentityStore({ profiles: [
      { id: 'student-a', role: 'student' }, { id: 'admin-a', role: 'admin' },
    ] });
    const result = await guardAdminRequest(
      request(validToken, { 'X-User-Id': 'admin-a', 'X-Role': 'admin' }),
      verifierFor(validToken, 'student-a'), store, NOW,
    );
    assert.equal(result.ok, false);
    assert.deepEqual(store.reads, [{ kind: 'profile', id: 'student-a' }]);
  });

  it('refuses an account that is not enabled and refuses an unknown stored role', async () => {
    const disabledStore = new MemoryIdentityStore({ profiles: [{ id: 'student-a', role: 'student', enabled: false }] });
    const disabled = await guardRequest(request(validToken), verifierFor(validToken, 'student-a'), disabledStore, ['student'], NOW);
    assert.equal(disabled.ok, false);
    if (!disabled.ok) assert.equal(disabled.response.status, 403);
    const unknownStore = new MemoryIdentityStore({ profiles: [{ id: 'student-a', role: 'superuser' }] });
    const unknown = await guardRequest(request(validToken), verifierFor(validToken, 'student-a'), unknownStore, ['admin'], NOW);
    assert.equal(unknown.ok, false);
    if (!unknown.ok) assert.equal(unknown.response.status, 403);
  });

  it('accepts admin access only when the stored role is admin', async () => {
    const adminStore = new MemoryIdentityStore({ profiles: [{ id: 'admin-a', role: 'admin' }] });
    const adminResult = await guardAdminRequest(request(validToken), verifierFor(validToken, 'admin-a'), adminStore, NOW);
    assert.equal(adminResult.ok, true);
    const guardianStore = new MemoryIdentityStore({ profiles: [{ id: 'guardian-a', role: 'guardian' }] });
    const guardianResult = await guardAdminRequest(request(validToken), verifierFor(validToken, 'guardian-a'), guardianStore, NOW);
    assert.equal(guardianResult.ok, false);
  });
});
