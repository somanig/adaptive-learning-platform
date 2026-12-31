import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { TokenVerifier, VerifiedToken } from '../ports';
import { extractBearerToken, readSession } from '../sessionRead';

const validClaims: VerifiedToken = {
  subject: 'student-a', issuedAt: 100, expiresAt: 500, authTime: 100, emailVerified: true,
};
const verifier: TokenVerifier = { async verify(token) {
  if (token !== 'header.payload.signature') throw new Error('rejected');
  return validClaims;
} };

describe('session read', () => {
  it('extracts a well-formed bearer JWT', () => {
    assert.equal(extractBearerToken('Bearer header.payload.signature'), 'header.payload.signature');
    assert.equal(extractBearerToken('Basic abc.def.ghi'), null);
    assert.equal(extractBearerToken('Bearer not-a-jwt'), null);
    assert.equal(extractBearerToken(undefined), null);
  });
  it('refuses a missing token and a bad or expired token', async () => {
    assert.deepEqual(await readSession(null, verifier, 200), { ok: false, status: 401, code: 'missing_token' });
    assert.deepEqual(await readSession('Bearer a.b.c', verifier, 200), { ok: false, status: 401, code: 'invalid_token' });
    const expired: TokenVerifier = { async verify() { return { ...validClaims, expiresAt: 199 }; } };
    assert.deepEqual(await readSession('Bearer header.payload.signature', expired, 200), { ok: false, status: 401, code: 'invalid_token' });
  });
  it('requires verified email and non-future issue/auth times', async () => {
    for (const claims of [
      { ...validClaims, emailVerified: false },
      { ...validClaims, issuedAt: 201 },
      { ...validClaims, authTime: 201 },
      { ...validClaims, subject: '' },
    ]) {
      const invalid: TokenVerifier = { async verify() { return claims; } };
      assert.equal((await readSession('Bearer header.payload.signature', invalid, 200)).ok, false);
    }
  });
  it('returns the verified subject, not a caller-supplied identity', async () => {
    const result = await readSession('Bearer header.payload.signature', verifier, 200);
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.session.userId, 'student-a');
  });
});
