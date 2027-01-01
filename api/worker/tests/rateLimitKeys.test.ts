import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { TokenVerifier } from '../../identity';
import { createTestApp, requestJson } from './helpers';

// Two made-up users, each with its own token, share one app and one limiter.
const TWO_USER_VERIFIER: TokenVerifier = {
  async verify(token: string) {
    if (token === 'token-a.sig.one') {
      return { subject: 'student-a', issuedAt: 1_000, expiresAt: 2_000, authTime: 1_000, emailVerified: true };
    }
    if (token === 'token-b.sig.two') {
      return { subject: 'student-b', issuedAt: 1_000, expiresAt: 2_000, authTime: 1_000, emailVerified: true };
    }
    throw new Error('invalid token');
  },
};

describe('api worker rate limit keys', () => {
  it('limits signed-in callers by user id on one shared limiter', async () => {
    const { app } = createTestApp({
      rules: { read: { limit: 1, windowMs: 60_000 } },
      overrides: { verifier: TWO_USER_VERIFIER },
    });
    const first = await app.fetch(requestJson('/api/me', 'GET', 'token-a.sig.one'));
    const second = await app.fetch(requestJson('/api/me', 'GET', 'token-a.sig.one'));
    const otherUser = await app.fetch(requestJson('/api/me', 'GET', 'token-b.sig.two'));
    assert.equal(first.status, 200);
    assert.equal(second.status, 429);
    assert.equal(otherUser.status, 200);
  });

  it('limits public callers by client IP on one shared limiter', async () => {
    const { app } = createTestApp({
      rules: { health: { limit: 1, windowMs: 60_000 } },
    });
    const first = await app.fetch(
      requestJson('/api/health', 'GET', null, undefined, { 'CF-Connecting-IP': '203.0.113.10' }),
    );
    const sameIp = await app.fetch(
      requestJson('/api/health', 'GET', null, undefined, { 'CF-Connecting-IP': '203.0.113.10' }),
    );
    const otherIp = await app.fetch(
      requestJson('/api/health', 'GET', null, undefined, { 'CF-Connecting-IP': '203.0.113.11' }),
    );
    assert.equal(first.status, 200);
    assert.equal(sameIp.status, 429);
    assert.equal(otherIp.status, 200);
  });

  it('puts public callers without an IP header in one closed bucket', async () => {
    const { app } = createTestApp({
      rules: { health: { limit: 1, windowMs: 60_000 } },
    });
    assert.equal((await app.fetch(requestJson('/api/health', 'GET', null))).status, 200);
    assert.equal((await app.fetch(requestJson('/api/health', 'GET', null))).status, 429);
  });

  it('keeps the user key separate from the IP key', async () => {
    const { app } = createTestApp({
      rules: { read: { limit: 1, windowMs: 60_000 }, health: { limit: 1, windowMs: 60_000 } },
      overrides: { verifier: TWO_USER_VERIFIER },
    });
    const ip = { 'CF-Connecting-IP': '203.0.113.20' };
    assert.equal((await app.fetch(requestJson('/api/health', 'GET', null, undefined, ip))).status, 200);
    assert.equal((await app.fetch(requestJson('/api/me', 'GET', 'token-a.sig.one', undefined, ip))).status, 200);
    assert.equal((await app.fetch(requestJson('/api/me', 'GET', 'token-a.sig.one', undefined, ip))).status, 429);
  });
});
