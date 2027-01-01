import {
  checkRetentionSafety,
  runRetention,
  type RetentionRunReport,
} from '../guardian';
import { isFlagEnabled } from '../shared';
import { createLibsqlClient, LibsqlSqlClient } from '../adapters/turso/libsqlClient';
import { TursoRetentionStore } from '../adapters/turso/retention';
import { TursoSharedStore } from '../adapters/turso/shared';
import { SharedGuardianAuditSink } from './audit';
import type { WorkerEnv } from './env';
import { resolveRetentionMode, type RetentionJob } from './scheduled';

// Builds the real retention job from the Worker environment. It returns null when
// the database values are missing, so a Worker without secrets counts nothing and
// deletes nothing.

export const RETENTION_APPLY_FLAG = 'retention.apply';
export const RETENTION_MAX_ROWS_VAR = 'RETENTION_MAX_ROWS';

function readMaxRows(env: WorkerEnv): number | undefined {
  const raw = (env.RETENTION_MAX_ROWS ?? '').trim();
  if (raw === '') return undefined;
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : undefined;
}

export function createTursoRetentionJob(env: WorkerEnv): RetentionJob | null {
  const url = (env.TURSO_DATABASE_URL ?? '').trim();
  if (url === '') return null;
  const authToken = (env.TURSO_AUTH_TOKEN ?? '').trim();
  return {
    async run(at: Date): Promise<RetentionRunReport> {
      const client = createLibsqlClient(authToken ? { url, authToken } : { url });
      try {
        const sql = new LibsqlSqlClient(client);
        const store = new TursoRetentionStore(sql);
        const shared = new TursoSharedStore(sql);
        const safety = checkRetentionSafety({
          now: at,
          requestedMode: resolveRetentionMode(env) === 'apply' ? 'apply' : 'dry-run',
          environment: env.ENVIRONMENT ?? null,
          applyFlagEnabled: await isFlagEnabled(shared, RETENTION_APPLY_FLAG),
          latestRestorePoint: await store.latestRestorePoint(),
        });
        return await runRetention({
          store,
          audit: new SharedGuardianAuditSink(shared),
          now: at,
          safety,
          maxRowsPerRun: readMaxRows(env),
        });
      } finally {
        client.close();
      }
    },
  };
}
