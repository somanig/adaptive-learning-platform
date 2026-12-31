import assert from 'node:assert/strict';
import test from 'node:test';
import { computeDailyStreak, computePoints, toSingaporeDate } from '../pointsStreak';

test('awards ten points for correct and four for incorrect, with one award per id', () => {
  assert.equal(computePoints([
    { id: 'correct-1', outcome: 'correct', created_at: '2026-12-31 01:00:00' },
    { id: 'correct-1', outcome: 'correct', created_at: '2026-12-31 01:00:00' },
    { id: 'incorrect-1', outcome: 'incorrect', created_at: '2026-12-31 01:05:00' },
    { id: 'skipped-1', outcome: 'skipped', created_at: '2026-12-31 01:10:00' },
  ]), 14);
});
test('awards zero points for empty history and skipped answers', () => {
  assert.equal(computePoints([]), 0);
  assert.equal(computePoints([{ id: 'skip', outcome: 'skipped', created_at: '2026-12-31 01:00:00' }]), 0);
});
test('does not deduplicate rows without ids by their position', () => {
  assert.equal(computePoints([
    { outcome: 'correct', created_at: '2026-12-31 01:00:00' },
    { outcome: 'correct', created_at: '2026-12-31 01:00:00' },
  ]), 20);
});
test('converts SQLite UTC timestamps and offset-aware timestamps into SGT dates', () => {
  assert.equal(toSingaporeDate('2026-12-30 16:00:00'), '2026-12-31');
  assert.equal(toSingaporeDate('2026-12-30 15:59:59'), '2026-12-30');
  assert.equal(toSingaporeDate('2026-12-30T16:00:00Z'), '2026-12-31');
  assert.equal(toSingaporeDate('invalid'), null);
  assert.equal(toSingaporeDate(''), null);
});
test('returns zero streak when there are no answered attempts', () => {
  assert.equal(computeDailyStreak([], new Date('2026-12-31T04:00:00Z')), 0);
  assert.equal(computeDailyStreak([
    { id: 'skip', outcome: 'skipped', created_at: '2026-12-31 01:00:00' },
  ], new Date('2026-12-31T04:00:00Z')), 0);
});
test('counts consecutive active dates ending today in Singapore time', () => {
  const now = new Date('2026-12-31T04:00:00Z');
  assert.equal(computeDailyStreak([
    { id: '1', outcome: 'correct', created_at: '2026-12-31 01:00:00' },
    { id: '2', outcome: 'incorrect', created_at: '2026-12-30 16:30:00' },
    { id: '3', outcome: 'correct', created_at: '2026-12-30 02:00:00' },
    { id: '4', outcome: 'correct', created_at: '2026-12-29 02:00:00' },
  ], now), 3);
});
test('continues a streak through yesterday when there is no activity today', () => {
  const now = new Date('2026-12-31T04:00:00Z');
  assert.equal(computeDailyStreak([
    { id: '1', outcome: 'correct', created_at: '2026-12-30 02:00:00' },
    { id: '2', outcome: 'incorrect', created_at: '2026-12-29 02:00:00' },
  ], now), 2);
});
test('breaks a streak at a missing calendar day', () => {
  const now = new Date('2026-12-31T04:00:00Z');
  assert.equal(computeDailyStreak([
    { id: '1', outcome: 'correct', created_at: '2026-12-31 01:00:00' },
    { id: '2', outcome: 'correct', created_at: '2026-12-29 02:00:00' },
  ], now), 1);
});
test('does not extend streaks from invalid or future active dates', () => {
  const now = new Date('2026-12-31T04:00:00Z');
  assert.equal(computeDailyStreak([
    { id: '1', outcome: 'correct', created_at: '2027-01-02 02:00:00' },
  ], now), 0);
});
test('rejects an invalid injected clock', () => {
  assert.throws(() => computeDailyStreak([], new Date('invalid')));
});
