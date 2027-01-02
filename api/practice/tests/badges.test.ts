import assert from 'node:assert/strict';
import test from 'node:test';
import { computeDailyBadges } from '../badges';

test('awards nothing before the first finished daily task', () => {
  const badges = computeDailyBadges([], '2026-12-31');
  assert.equal(badges.length, 4);
  assert.ok(badges.every((badge) => !badge.earned && badge.earnedOn === null));
});

test('awards the first daily task badge on the day it was finished', () => {
  const badges = computeDailyBadges(['2026-12-31'], '2026-12-31');
  const earned = badges.filter((badge) => badge.earned);
  assert.deepEqual(earned.map((badge) => badge.id), ['first-daily-task']);
  assert.equal(earned[0]?.earnedOn, '2026-12-31');
});

test('awards the three day badge only after three days in a row', () => {
  const twoDays = computeDailyBadges(['2026-12-29', '2026-12-30'], '2026-12-30');
  assert.equal(twoDays.find((badge) => badge.id === 'three-days-running')?.earned, false);

  const threeDays = computeDailyBadges(['2026-12-29', '2026-12-30', '2026-12-31'], '2026-12-31');
  const badge = threeDays.find((item) => item.id === 'three-days-running');
  assert.equal(badge?.earned, true);
  assert.equal(badge?.earnedOn, '2026-12-31');
});

test('a gap restarts the run, so a broken week does not earn the week badge', () => {
  const dates = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-07', '2026-12-08'];
  const badges = computeDailyBadges(dates, '2026-12-08');
  assert.equal(badges.find((badge) => badge.id === 'three-days-running')?.earnedOn, '2026-12-03');
  assert.equal(badges.find((badge) => badge.id === 'full-week')?.earned, false);
});

test('awards the ten task badge on the tenth finished day', () => {
  const dates = [
    '2026-12-01', '2026-12-03', '2026-12-05', '2026-12-07', '2026-12-09',
    '2026-12-11', '2026-12-13', '2026-12-15', '2026-12-17', '2026-12-19',
  ];
  const badges = computeDailyBadges(dates, '2026-12-19');
  assert.equal(badges.find((badge) => badge.id === 'ten-daily-tasks')?.earnedOn, '2026-12-19');
  assert.equal(badges.find((badge) => badge.id === 'full-week')?.earned, false);
});

test('ignores a duplicate date and a date that is still in the future', () => {
  const badges = computeDailyBadges(['2026-12-31', '2026-12-31', '2027-01-05'], '2026-12-31');
  assert.equal(badges.find((badge) => badge.id === 'first-daily-task')?.earnedOn, '2026-12-31');
  assert.equal(badges.find((badge) => badge.id === 'ten-daily-tasks')?.earned, false);
});

test('rejects a malformed today date', () => {
  assert.throws(() => computeDailyBadges([], '31/12/2026'), /YYYY-MM-DD/);
});

test('badge wording never ranks or labels a child', () => {
  const text = computeDailyBadges(['2026-12-31'], '2026-12-31')
    .map((badge) => `${badge.title} ${badge.detail}`)
    .join(' ')
    .toLowerCase();
  for (const banned of ['weak', 'slow', 'behind', 'rank', 'score', 'ability', 'top']) {
    assert.equal(text.includes(banned), false, `badge text must not contain "${banned}"`);
  }
});
