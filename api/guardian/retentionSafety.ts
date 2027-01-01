import { GuardianError } from './errors';
import { RETENTION_POLICY, validateRetentionPolicy } from './retentionPolicy';
import type { RetentionRule, RestorePointRef } from './retentionPorts';

// The gate every retention run passes before it changes a single row.

export type RetentionMode = 'dry-run' | 'apply';

// A run may delete only when a restore point exists and is no older than this.
export const MAX_RESTORE_POINT_AGE_HOURS = 26;

// Nothing may expire before the project held any data. A wrong clock would
// otherwise expire everything in one run.
export const RETENTION_EPOCH_ISO = '2026-01-01T00:00:00.000Z';

export interface RetentionSafetyInput {
  now: Date;
  requestedMode: RetentionMode;
  environment: string | null;
  applyFlagEnabled: boolean;
  latestRestorePoint: RestorePointRef | null;
  policy?: readonly RetentionRule[];
  maxRestorePointAgeHours?: number;
  /** Only set by tests and by an owner-approved manual run on a copy. */
  allowNonProduction?: boolean;
}

export interface RetentionSafetyDecision {
  requestedMode: RetentionMode;
  /** True means count the rows and change nothing. */
  dryRun: boolean;
  /** Plain reasons, safe for a log. Each one names a check that did not pass. */
  reasons: readonly string[];
}

/**
 * Decides whether a run may delete. Every check is a refusal reason, so a run
 * with no reasons is the only run allowed to change data. A refused run still
 * counts what would expire, so the report is never empty.
 */
export function checkRetentionSafety(input: RetentionSafetyInput): RetentionSafetyDecision {
  if (!(input.now instanceof Date) || Number.isNaN(input.now.getTime())) {
    throw new GuardianError('invalid_input', 400, 'The run time is not a valid date.');
  }
  validateRetentionPolicy(input.policy ?? RETENTION_POLICY);

  const reasons: string[] = [];
  const requestedMode = input.requestedMode;

  if (requestedMode !== 'apply') {
    reasons.push('A dry run was asked for, so nothing is deleted.');
  }
  if (input.now.getTime() < Date.parse(RETENTION_EPOCH_ISO)) {
    reasons.push('The run time is before this platform held any data, so the clock is wrong.');
  }
  if ((input.environment ?? '').trim() !== 'production' && !input.allowNonProduction) {
    reasons.push('This is not the production environment.');
  }
  if (!input.applyFlagEnabled) {
    reasons.push('The retention flag is off.');
  }

  const maxAgeHours = input.maxRestorePointAgeHours ?? MAX_RESTORE_POINT_AGE_HOURS;
  const point = input.latestRestorePoint;
  if (!point) {
    reasons.push('No database restore point is recorded, so nothing may be deleted.');
  } else {
    const createdAt = Date.parse(point.createdAt);
    if (!Number.isFinite(createdAt)) {
      reasons.push('The newest database restore point has no usable date.');
    } else {
      const ageHours = (input.now.getTime() - createdAt) / (60 * 60 * 1000);
      if (ageHours > maxAgeHours) {
        reasons.push(
          `The newest database restore point is ${Math.round(ageHours)} hours old, `
          + `and ${maxAgeHours} hours is the limit.`,
        );
      }
    }
  }

  return { requestedMode, dryRun: reasons.length > 0, reasons };
}
