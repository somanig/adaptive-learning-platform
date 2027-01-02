// Backup guard step for the restore drill (TASK-067).
//
// Runs the shared backup guard from api/backup against the database the drill is
// about to back up. The guard writes one restore point row (a backup marker, not
// learner data) into the `restore_points` table and refuses a stale or missing
// point. The restore drill then checks that the marker survived the round trip.
//
// Usage: vite-node scripts/backup-guard-step.ts --out <restore-point.json>

import { writeFileSync } from 'node:fs';
import { createClient } from '@libsql/client';
import { ensureFreshRestorePoint } from '../../api/backup/guard';
import type { BackupClient, RestorePoint } from '../../api/backup/ports';
import { databaseNameFromUrl } from './backup-database.mjs';

export type GuardStepResult = {
  ok: true;
  restorePoint: RestorePoint;
  ageMs: number;
  windowMs: number;
};

const RESTORE_POINTS_SQL =
  'CREATE TABLE IF NOT EXISTS restore_points (id TEXT PRIMARY KEY, database_name TEXT NOT NULL, created_at TEXT NOT NULL)';

/** A backup client that records the restore point in the database itself. */
export function createSqlBackupClient(url: string, authToken?: string, now?: Date): BackupClient {
  const client = createClient(authToken ? { url, authToken } : { url });
  const databaseName = databaseNameFromUrl(url);
  return {
    async createRestorePoint(): Promise<RestorePoint> {
      const id = crypto.randomUUID();
      const createdAt = (now ?? new Date()).toISOString();
      try {
        await client.execute(RESTORE_POINTS_SQL);
        await client.execute({
          sql: 'INSERT INTO restore_points (id, database_name, created_at) VALUES (?, ?, ?)',
          args: [id, databaseName, createdAt],
        });
      } finally {
        client.close();
      }
      return { id, databaseName, createdAt };
    },
  };
}

export async function recordRestorePoint(
  url: string,
  authToken?: string,
  now?: Date,
): Promise<GuardStepResult> {
  const result = await ensureFreshRestorePoint({ client: createSqlBackupClient(url, authToken, now), now: now?.toISOString() });
  return {
    ok: true,
    restorePoint: result.restorePoint,
    ageMs: result.ageMs,
    windowMs: result.windowMs,
  };
}

function parseArgs(argv: string[]): { out?: string } {
  const args: { out?: string } = {};
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--out') args.out = argv[index + 1];
  }
  return args;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
  if (!url) throw new Error('TURSO_DATABASE_URL is required.');

  const result = await recordRestorePoint(url, authToken || undefined);
  const text = JSON.stringify(result);
  if (args.out) writeFileSync(args.out, text + '\n', 'utf8');
  console.log(`Backup guard: passed. Restore point ${result.restorePoint.id} on ${result.restorePoint.databaseName}.`);
}

// vite-node does not pass the script path in argv, so the caller marks the run.
if (process.env.BACKUP_GUARD_STEP_RUN === '1') {
  main().catch((error) => {
    console.error(`Backup guard failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
}
