import { FRESH_RESTORE_POINT_WINDOW_MS } from './ports';
import { BackupGuardError } from './errors';
import type { BackupClient, BackupGuardOptions, BackupGuardResult, RestorePoint } from './ports';

function parseTime(value: string): number {
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) {
    throw new BackupGuardError('invalid_input', 'Restore point time is not a valid ISO date.');
  }
  return parsed;
}

/** True when the restore point was created inside the allowed window. */
export function isFreshRestorePoint(
  point: RestorePoint,
  now: string,
  windowMs: number = FRESH_RESTORE_POINT_WINDOW_MS,
): boolean {
  const createdAt = parseTime(point.createdAt);
  const current = parseTime(now);
  const ageMs = current - createdAt;
  // A restore point created slightly after the check time is still fresh.
  return ageMs <= windowMs;
}

/** Age in milliseconds. Negative means the point is in the future. */
export function restorePointAgeMs(point: RestorePoint, now: string): number {
  return parseTime(now) - parseTime(point.createdAt);
}

/**
 * Creates or checks a fresh restore point. Throws BackupGuardError when the
 * backup is missing, the backup call fails, or the point is too old.
 */
export async function ensureFreshRestorePoint(
  options: BackupGuardOptions,
): Promise<BackupGuardResult> {
  const { client } = options;
  const now = options.now ?? new Date().toISOString();
  const windowMs = options.windowMs ?? FRESH_RESTORE_POINT_WINDOW_MS;

  let point: RestorePoint | null;
  try {
    point = await client.createRestorePoint();
  } catch (error) {
    throw new BackupGuardError(
      'failed_backup',
      `Restore point creation failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  if (!point || !point.id || !point.createdAt || !point.databaseName) {
    throw new BackupGuardError('missing_backup', 'No restore point was returned.');
  }

  const ageMs = Math.max(0, restorePointAgeMs(point, now));
  if (ageMs > windowMs) {
    throw new BackupGuardError(
      'stale_backup',
      `Restore point is ${ageMs} ms old; the allowed window is ${windowMs} ms.`,
    );
  }

  return { restorePoint: point, ageMs, windowMs };
}
