import assert from 'node:assert/strict';
import test from 'node:test';
import { GuardianError } from '../errors';
import { RETENTION_POLICY } from '../retentionPolicy';
import {
  MAX_RESTORE_POINT_AGE_HOURS,
  RETENTION_EPOCH_ISO,
  checkRetentionSafety,
  type RetentionSafetyInput,
} from '../retentionSafety';

const NOW = new Date('2027-03-01T02:00:00.000Z');

function input(overrides: Partial<RetentionSafetyInput> = {}): RetentionSafetyInput {
  return {
    now: NOW,
    requestedMode: 'apply',
    environment: 'production',
    applyFlagEnabled: true,
    latestRestorePoint: { id: 'restore-synthetic', createdAt: '2027-03-01T00:30:00.000Z' },
    ...overrides,
  };
}

test('a production run with the flag on and a fresh restore point may delete', () => {
  const decision = checkRetentionSafety(input());
  assert.equal(decision.dryRun, false);
  assert.deepEqual(decision.reasons, []);
  assert.equal(decision.requestedMode, 'apply');
});

test('a dry run was asked for, so nothing may be deleted', () => {
  const decision = checkRetentionSafety(input({ requestedMode: 'dry-run' }));
  assert.equal(decision.dryRun, true);
  assert.equal(decision.reasons.length, 1);
  assert.match(decision.reasons[0], /dry run/i);
});

test('a non-production environment may not delete', () => {
  const decision = checkRetentionSafety(input({ environment: 'development' }));
  assert.equal(decision.dryRun, true);
  assert.ok(decision.reasons.some((reason) => /not the production environment/i.test(reason)));
});

test('the flag being off stops every delete', () => {
  const decision = checkRetentionSafety(input({ applyFlagEnabled: false }));
  assert.equal(decision.dryRun, true);
  assert.ok(decision.reasons.some((reason) => /flag is off/i.test(reason)));
});

test('no restore point, or a stale one, stops every delete', () => {
  const missing = checkRetentionSafety(input({ latestRestorePoint: null }));
  assert.equal(missing.dryRun, true);
  assert.ok(missing.reasons.some((reason) => /no database restore point/i.test(reason)));

  const stale = checkRetentionSafety(input({
    latestRestorePoint: { id: 'restore-old', createdAt: '2027-02-27T20:00:00.000Z' },
  }));
  assert.equal(stale.dryRun, true);
  assert.ok(stale.reasons.some((reason) => /hours old/.test(reason)));

  const unusable = checkRetentionSafety(input({
    latestRestorePoint: { id: 'restore-bad', createdAt: 'not-a-date' },
  }));
  assert.equal(unusable.dryRun, true);
  assert.ok(unusable.reasons.some((reason) => /no usable date/i.test(reason)));
});

test('a restore point just inside the window is fresh enough', () => {
  const edge = new Date(NOW.getTime() - MAX_RESTORE_POINT_AGE_HOURS * 60 * 60 * 1000 + 60_000);
  const decision = checkRetentionSafety(input({
    latestRestorePoint: { id: 'restore-edge', createdAt: edge.toISOString() },
  }));
  assert.equal(decision.dryRun, false);
});

test('a clock before the platform held data stops every delete', () => {
  const decision = checkRetentionSafety(input({ now: new Date('2025-06-01T00:00:00.000Z') }));
  assert.equal(decision.dryRun, true);
  assert.ok(decision.reasons.some((reason) => /clock is wrong/i.test(reason)));
  assert.ok(Date.parse(RETENTION_EPOCH_ISO) > 0);
});

test('every refusal is reported at once, so one run shows all of them', () => {
  const decision = checkRetentionSafety(input({
    requestedMode: 'dry-run',
    environment: 'development',
    applyFlagEnabled: false,
    latestRestorePoint: null,
  }));
  assert.equal(decision.dryRun, true);
  assert.equal(decision.reasons.length, 4);
});

test('an unsafe policy or a broken clock is refused before anything else runs', () => {
  assert.throws(
    () => checkRetentionSafety(input({ policy: [{ ...RETENTION_POLICY[0], keepDays: 5 }] })),
    (error: unknown) => error instanceof GuardianError && error.status === 500,
  );
  assert.throws(
    () => checkRetentionSafety(input({ now: new Date('nonsense') })),
    (error: unknown) => error instanceof GuardianError && error.status === 400,
  );
});

test('a manual run on a copy may be allowed by the owner', () => {
  const decision = checkRetentionSafety(input({ environment: 'staging', allowNonProduction: true }));
  assert.equal(decision.dryRun, false);
});
