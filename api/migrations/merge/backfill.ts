import { runAttemptMerge, type AttemptMergeReport } from './attempts';
import { assertKnownRoles, assertMergeSchema } from './checks';
import { DEFAULT_BATCH_SIZE, MAX_BATCH_SIZE } from './constants';
import { MergeError } from './errors';
import { readRoleCounts, runRoleRename, type RoleRenameReport } from './roles';
import { writeMergeLog } from './runLog';
import type { SqlClient } from './sqlClient';

export interface BackfillOptions {
  /** False (default) is a dry run that only reads. */
  apply?: boolean;
  batchSize?: number;
  runId?: string;
  now?: string;
}

export interface BackfillReport {
  mode: 'dry_run' | 'apply';
  runId: string;
  attempts: AttemptMergeReport;
  roles: RoleRenameReport;
  logEntriesWritten: number;
}

function validateOptions(options: BackfillOptions): { apply: boolean; batchSize: number; runId: string; now: string } {
  const batchSize = options.batchSize ?? DEFAULT_BATCH_SIZE;
  if (!Number.isSafeInteger(batchSize) || batchSize < 1 || batchSize > MAX_BATCH_SIZE) {
    throw new MergeError('invalid_input', `Batch size must be between 1 and ${MAX_BATCH_SIZE}.`);
  }
  if (options.apply !== undefined && typeof options.apply !== 'boolean') {
    throw new MergeError('invalid_input', 'apply must be a boolean.');
  }
  return {
    apply: options.apply === true,
    batchSize,
    runId: options.runId ?? globalThis.crypto.randomUUID(),
    now: options.now ?? new Date().toISOString(),
  };
}

/**
 * Runs the add-only data merge. The default is a dry run: it checks the
 * schema and roles, counts rows and copies nothing.
 */
export async function runBackfill(
  client: SqlClient,
  options: BackfillOptions = {},
): Promise<BackfillReport> {
  const { apply, batchSize, runId, now } = validateOptions(options);

  await assertMergeSchema(client);
  // Refuse an unknown role before any write, including the attempt copy.
  assertKnownRoles(await readRoleCounts(client));

  const attempts = await runAttemptMerge(client, { apply, batchSize });
  const roles = await runRoleRename(client, { apply });

  let logEntriesWritten = 0;
  if (apply) {
    await writeMergeLog(client, {
      id: `${runId}:attempts`,
      kind: 'attempts',
      mode: 'apply',
      beforeCount: attempts.legacyTotalBefore,
      afterCount: attempts.copiedAfter,
      status: 'ok',
      recordedAt: now,
    });
    await writeMergeLog(client, {
      id: `${runId}:roles`,
      kind: 'roles',
      mode: 'apply',
      beforeCount: roles.parentBefore,
      afterCount: roles.parentAfter,
      status: 'ok',
      recordedAt: now,
    });
    logEntriesWritten = 2;
  }

  return {
    mode: apply ? 'apply' : 'dry_run',
    runId,
    attempts,
    roles,
    logEntriesWritten,
  };
}
