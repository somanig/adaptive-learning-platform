import { ensureFreshRestorePoint } from './guard';
import type {
  MigrationClient,
  MigrationFile,
  MigrationRunOptions,
  MigrationRunReport,
  RestorePoint,
} from './ports';

/**
 * Runs or previews migrations. In apply mode it takes a fresh restore point
 * first, applies each SQL file in order, then records the restore point.
 * In dry-run mode it changes nothing: no backup, no SQL, no record.
 */
export async function runMigrations(
  options: MigrationRunOptions,
): Promise<MigrationRunReport> {
  const { client, files, databaseName } = options;
  const dryRun = options.dryRun === true;
  const now = options.now ?? new Date().toISOString();
  const windowMs = options.windowMs;
  const planned = files.map((file) => file.name);

  if (dryRun) {
    return {
      mode: 'dry_run',
      databaseName,
      restorePoint: null,
      applied: [],
      skipped: [],
      recorded: false,
      planned,
    };
  }

  const guard = await ensureFreshRestorePoint({
    client,
    now,
    windowMs,
  });

  await client.ensureMigrationsTable();
  const appliedBefore = new Set(await client.listAppliedMigrations());

  const applied: string[] = [];
  const skipped: string[] = [];
  for (const file of files) {
    if (appliedBefore.has(file.name)) {
      skipped.push(file.name);
      continue;
    }
    await client.applyMigration(file.name, file.sql);
    applied.push(file.name);
  }

  const record = {
    databaseName,
    restorePointId: guard.restorePoint.id,
    recordedAt: now,
    migrationsApplied: applied,
  };
  await client.recordRestorePoint(record);

  const restorePoint: RestorePoint = guard.restorePoint;
  return {
    mode: 'apply',
    databaseName,
    restorePoint,
    applied,
    skipped,
    recorded: true,
    planned,
  };
}
