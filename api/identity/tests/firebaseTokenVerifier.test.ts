import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FirebaseTokenVerifier } from '../firebaseTokenVerifier';
import { TokenVerifierUnavailableError } from '../sessionRead';

describe('FirebaseTokenVerifier', () => {
  it('rejects an invalid protected-header algorithm before fetching signing keys', async () => {
    let fetches = 0;
    const verifier = new FirebaseTokenVerifier('identity-test-project', async () => {
      fetches += 1;
      return new Response('{}');
    });
    await assert.rejects(() => verifier.verify('eyJhbGciOiJIUzI1NiJ9.e30.c2ln'), /Invalid token header/);
    assert.equal(fetches, 0);
  });

  it('surfaces signing-key network failures as verifier-unavailable errors', async () => {
    const verifier = new FirebaseTokenVerifier('identity-test-project', async () => {
      throw new Error('network details must not reach the caller');
    });
    await assert.rejects(
      () => verifier.verify('eyJhbGciOiJSUzI1NiIsImtpZCI6Im5vLWtleSJ9.e30.c2ln'),
      (error: unknown) => error instanceof TokenVerifierUnavailableError,
    );
  });

  it('rejects malformed key-set responses', async () => {
    const verifier = new FirebaseTokenVerifier('identity-test-project', async () =>
      new Response('[]', { headers: { 'Cache-Control': 'max-age=60' } }));
    await assert.rejects(
      () => verifier.verify('eyJhbGciOiJSUzI1NiIsImtpZCI6Im5vLWtleSJ9.e30.c2ln'),
      (error: unknown) => error instanceof TokenVerifierUnavailableError,
    );
  });

  it('requires a configured project id', () => {
    assert.throws(() => new FirebaseTokenVerifier('  '), /project id is required/);
  });
});
