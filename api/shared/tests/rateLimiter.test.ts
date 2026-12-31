import test from 'node:test';
import assert from 'node:assert/strict';
import { RateLimiter } from '../rateLimiter';

test('allows up to the limit in one window and then refuses', () => {
  let now = 1_000;
  const limiter = new RateLimiter({ answer: { limit: 2, windowMs: 60_000 } }, () => now);
  assert.equal(limiter.check('learner-1', 'answer').allowed, true);
  assert.equal(limiter.check('learner-1', 'answer').remaining, 0);
  const third = limiter.check('learner-1', 'answer');
  assert.equal(third.allowed, false);
  assert.equal(third.retryAfterMs, 60_000);
  now += 30_000;
  assert.equal(limiter.check('learner-1', 'answer').retryAfterMs, 30_000);
});

test('opens a new window after the old one ends', () => {
  let now = 0;
  const limiter = new RateLimiter({ login: { limit: 1, windowMs: 1_000 } }, () => now);
  assert.equal(limiter.check('a', 'login').allowed, true);
  assert.equal(limiter.check('a', 'login').allowed, false);
  now += 1_000;
  assert.equal(limiter.check('a', 'login').allowed, true);
});

test('keeps one learner apart from another', () => {
  const limiter = new RateLimiter({ answer: { limit: 1, windowMs: 60_000 } }, () => 5);
  assert.equal(limiter.check('a', 'answer').allowed, true);
  assert.equal(limiter.check('b', 'answer').allowed, true);
  assert.equal(limiter.check('a', 'answer').allowed, false);
});

test('refuses a bucket that has no rule', () => {
  const limiter = new RateLimiter({}, () => 5);
  const result = limiter.check('a', 'unknown');
  assert.equal(result.allowed, false);
  assert.equal(result.remaining, 0);
});

test('reset clears one key', () => {
  const limiter = new RateLimiter({ answer: { limit: 1, windowMs: 60_000 } }, () => 5);
  limiter.check('a', 'answer');
  limiter.reset('a', 'answer');
  assert.equal(limiter.check('a', 'answer').allowed, true);
});
