import assert from 'node:assert/strict';
import test from 'node:test';
import { GuardianError } from '../errors';
import {
  MAX_KEEP_DAYS,
  RETAINED_WITHOUT_EXPIRY,
  RETENTION_FLOOR_DAYS,
  RETENTION_POLICY,
  cutoffBefore,
  validateRetentionPolicy,
} from '../retentionPolicy';

test('the policy keeps every kind of child data for at least the floor', () => {
  for (const rule of RETENTION_POLICY) {
    assert.ok(rule.keepDays >= RETENTION_FLOOR_DAYS, `${rule.target} keeps too little`);
    assert.ok(rule.keepDays <= MAX_KEEP_DAYS, `${rule.target} keeps too much`);
    assert.ok(rule.label.trim().length > 0);
    assert.ok(rule.reason.trim().length > 0);
  }
  assert.equal(validateRetentionPolicy(), undefined);
});

test('the policy names each data type once and runs notes before attempts before sessions', () => {
  const targets = RETENTION_POLICY.map((rule) => rule.target);
  assert.equal(new Set(targets).size, targets.length);
  assert.ok(targets.indexOf('misconception_notes') < targets.indexOf('practice_attempts'));
  assert.ok(targets.indexOf('practice_attempts') < targets.indexOf('practice_sessions'));
});

test('only the saved answer is anonymised, and only after 90 days', () => {
  const answers = RETENTION_POLICY.find((rule) => rule.target === 'attempt_answers');
  assert.ok(answers);
  assert.equal(answers.action, 'anonymise');
  assert.equal(answers.keepDays, 90);
  const deletes = RETENTION_POLICY.filter((rule) => rule.action === 'delete');
  assert.ok(deletes.length > 0);
});

test('the cut-off is the run time minus the keep period', () => {
  const now = new Date('2027-03-01T00:00:00.000Z');
  assert.equal(cutoffBefore(now, 90), '2026-12-01T00:00:00.000Z');
  assert.equal(cutoffBefore(now, 1), '2027-02-28T00:00:00.000Z');
});

test('the cut-off refuses a bad clock and a bad keep period', () => {
  assert.throws(
    () => cutoffBefore(new Date('nonsense'), 90),
    (error: unknown) => error instanceof GuardianError && error.code === 'invalid_input',
  );
  assert.throws(() => cutoffBefore(new Date('2027-03-01T00:00:00.000Z'), 1.5), GuardianError);
  assert.throws(() => cutoffBefore(new Date('2027-03-01T00:00:00.000Z'), -1), GuardianError);
});

test('a policy that keeps too little or repeats a type is refused', () => {
  const short = [{ ...RETENTION_POLICY[0], keepDays: 7 }];
  assert.throws(
    () => validateRetentionPolicy(short),
    (error: unknown) => error instanceof GuardianError && error.code === 'invalid_input',
  );
  const repeated = [RETENTION_POLICY[0], RETENTION_POLICY[0]];
  assert.throws(() => validateRetentionPolicy(repeated), GuardianError);
  const unlabelled = [{ ...RETENTION_POLICY[0], label: '  ' }];
  assert.throws(() => validateRetentionPolicy(unlabelled), GuardianError);
  const badAction = [{ ...RETENTION_POLICY[0], action: 'archive' as 'delete' }];
  assert.throws(() => validateRetentionPolicy(badAction), GuardianError);
  assert.throws(() => validateRetentionPolicy([]), GuardianError);
});

test('accounts, consents and decision audit lines are named as kept, not expired', () => {
  const labels = RETAINED_WITHOUT_EXPIRY.map((item) => item.label.toLowerCase()).join(' | ');
  assert.match(labels, /account/);
  assert.match(labels, /consent/);
  assert.match(labels, /decision audit/);
  for (const item of RETAINED_WITHOUT_EXPIRY) {
    assert.ok(!/delete after|expire/i.test(item.reason), item.label);
  }
});
