import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { TokenVerifier, VerifiedToken } from '../ports';
import { TokenVerifierUnavailableError, readSession } from '../sessionRead';

const valid: VerifiedToken = {
  subject: 'verified-user', issuedAt: 1_000, expiresAt: 2_000, authTime: 1_000, emailVerified: true,
};
const authorization = 'Bearer header.payload.signature';
const verifier = (claims: VerifiedToken): TokenVerifier => ({ async verify() { return claims; } });

describe('session validation security boundaries', () => {
  it('rejects every required identity time when malformed', async () => {
    const invalidClaims = [
      { ...valid, issuedAt: Number.NaN },
      { ...valid, expiresAt: Number.POSITIVE_INFINITY },
      { ...valid, authTime: -1.5 },
      { ...valid, subject: 'x'.repeat(129) },
    ];
    for (const claims of invalidClaims) {
      assert.deepEqual(await readSession(authorization, verifier(claims), 1_500), {
        ok: false, status: 401, code: 'invalid_token',
      });
    }
  });

  it('rejects a token issued or authenticated in the future', async () => {
    assert.equal((await readSession(authorization, verifier({ ...valid, issuedAt: 1_501 }), 1_500)).ok, false);
    assert.equal((await readSession(authorization, verifier({ ...valid, authTime: 1_501 }), 1_500)).ok, false);
  });

  it('rejects expiry at the current second', async () => {
    assert.deepEqual(await readSession(authorization, verifier({ ...valid, expiresAt: 1_500 }), 1_500), {
      ok: false, status: 401, code: 'invalid_token',
    });
  });

  it('maps verifier outages to a safe 503 without exposing the original error', async () => {
    const unavailable: TokenVerifier = {
      async verify() { throw new TokenVerifierUnavailableError('private network diagnostic'); },
    };
    const result = await readSession(authorization, unavailable, 1_500);
    assert.deepEqual(result, { ok: false, status: 503, code: 'verifier_unavailable' });
  });

  it('maps rejected or revoked tokens to 401', async () => {
    const rejected: TokenVerifier = { async verify() { throw new Error('token revoked'); } };
    assert.deepEqual(await readSession(authorization, rejected, 1_500), {
      ok: false, status: 401, code: 'invalid_token',
    });
  });

  it('does not accept a non-verified email claim', async () => {
    assert.deepEqual(await readSession(authorization, verifier({ ...valid, emailVerified: false }), 1_500), {
      ok: false, status: 401, code: 'invalid_token',
    });
  });
});
