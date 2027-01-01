import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTestApp, requestJson, VALID_TOKEN } from './helpers';

const LOGIN_IP = { 'CF-Connecting-IP': '203.0.113.30' };
const REPORT_IP = { 'CF-Connecting-IP': '203.0.113.31' };
const REPORT_BODY = { itemId: 'item-synthetic-1', reason: 'wrong_answer' };

describe('api worker route limits for login and report', () => {
  it('allows 10 login calls per IP per minute, then answers a safe 429', async () => {
    const { app } = createTestApp();
    for (let count = 0; count < 10; count += 1) {
      const response = await app.fetch(
        requestJson('/api/auth/login', 'POST', null, {}, LOGIN_IP),
      );
      assert.equal(response.status, 501);
    }
    const eleventh = await app.fetch(requestJson('/api/auth/login', 'POST', null, {}, LOGIN_IP));
    assert.equal(eleventh.status, 429);
    assert.equal(eleventh.headers.get('Cache-Control'), 'no-store');
    assert.equal(eleventh.headers.get('Retry-After'), '60');
    assert.deepEqual(await eleventh.json(), {
      error: 'rate_limited',
      message: 'Too many requests. Please try again later.',
    });
    const otherIp = await app.fetch(
      requestJson('/api/auth/login', 'POST', null, {}, { 'CF-Connecting-IP': '203.0.113.32' }),
    );
    assert.equal(otherIp.status, 501);
  });

  it('allows 5 report calls per student per minute, then answers a safe 429', async () => {
    const { app } = createTestApp({ subject: 'student-a' });
    for (let count = 0; count < 5; count += 1) {
      const response = await app.fetch(
        requestJson('/api/report', 'POST', VALID_TOKEN, REPORT_BODY, REPORT_IP),
      );
      assert.ok(response.status < 400, `report ${count + 1} was refused`);
    }
    const sixth = await app.fetch(
      requestJson('/api/report', 'POST', VALID_TOKEN, REPORT_BODY, REPORT_IP),
    );
    assert.equal(sixth.status, 429);
    assert.equal(sixth.headers.get('Retry-After'), '60');
    assert.deepEqual(await sixth.json(), {
      error: 'rate_limited',
      message: 'Too many requests. Please try again later.',
    });
  });

  it('gives the report route a tighter limit than the login route', async () => {
    const { app } = createTestApp({ subject: 'student-a' });
    for (let count = 0; count < 5; count += 1) {
      await app.fetch(requestJson('/api/report', 'POST', VALID_TOKEN, REPORT_BODY, REPORT_IP));
    }
    assert.equal(
      (await app.fetch(requestJson('/api/report', 'POST', VALID_TOKEN, REPORT_BODY, REPORT_IP))).status,
      429,
    );
    for (let count = 0; count < 5; count += 1) {
      const login = await app.fetch(requestJson('/api/auth/login', 'POST', null, {}, REPORT_IP));
      assert.equal(login.status, 501);
    }
  });

  it('does not count health checks against the login limit', async () => {
    const { app } = createTestApp();
    for (let count = 0; count < 10; count += 1) {
      assert.equal((await app.fetch(requestJson('/api/health', 'GET', null))).status, 200);
    }
    assert.equal(
      (await app.fetch(requestJson('/api/auth/login', 'POST', null, {}, LOGIN_IP))).status,
      501,
    );
  });
});
