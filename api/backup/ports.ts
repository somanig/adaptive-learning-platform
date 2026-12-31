// Ports for the backup guard and migration runner.
// No vendor, database or file system types. Other modules call these only through
// the small interfaces below and never read their tables.

export const FRESH_RESTORE_POINT_WINDOW_MS = 60 * 60 * 1000;

export interface RestorePoint {
  id: string;
  databaseName: string;
  createdAt: string; // ISO 8601 UTC
}

export interface BackupClient {
  createRestorePoint(): Promise<RestorePoint | null>;
}

export interface MigrationFile {
  name: string;
  sql: string;
}

export interface RestorePointRecord {
  databaseName: string;
  restorePointId: string;
  recordedAt: string; // ISO 8601 UTC
  migrationsApplied: readonly string[];
}

export interface MigrationClient extends BackupClient {
  ensureMigrationsTable(): Promise<void>;
  listAppliedMigrations(): Promise<readonly string[]>;
  applyMigration(name: string, sql: string): Promise<void>;
  recordRestorePoint(record: RestorePointRecord): Promise<void>;
}

export interface BackupGuardOptions {
  client: BackupClient;
  now?: string;
  windowMs?: number;
}

export interface BackupGuardResult {
  restorePoint: RestorePoint;
  ageMs: number;
  windowMs: number;
}

export interface MigrationRunOptions {
  client: MigrationClient;
  files: readonly MigrationFile[];
  databaseName: string;
  dryRun?: boolean;
  now?: string;
  windowMs?: number;
}

export interface MigrationRunReport {
  mode: 'dry_run' | 'apply';
  databaseName: string;
  restorePoint: RestorePoint | null;
  applied: readonly string[];
  skipped: readonly string[];
  recorded: boolean;
  planned: readonly string[];
}
