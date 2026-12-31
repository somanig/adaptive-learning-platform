import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Database } from './database';

export interface MigrationFile {
  version: string;
  sql: string;
}

export interface MigrationRunResult {
  applied: string[];
  backupPath: string | null;
}

export interface MigrationOptions {
  dbPath: string;
  /** Copies the database somewhere safe and returns the copy's location. Throws when it cannot. */
  backup: (dbPath: string) => string;
  migrationsDir?: string;
  now?: () => string;
}

export const DEFAULT_MIGRATIONS_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'migrations',
);

export function loadMigrations(dir: string = DEFAULT_MIGRATIONS_DIR): MigrationFile[] {
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.sql'))
    .sort()
    .map((name) => ({
      version: name.replace(/\.sql$/, ''),
      sql: fs.readFileSync(path.join(dir, name), 'utf8'),
    }));
}

function ensureMigrationTable(db: Database): void {
  db.exec(
    'CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL, backup_path TEXT NOT NULL)',
  );
}

function appliedVersions(db: Database): Set<string> {
  const rows = db.all('SELECT version FROM schema_migrations');
  return new Set(rows.map((row) => String(row.version)));
}

/**
 * Applies pending add-only migrations. A restore point is taken first, and the
 * run refuses to continue when it cannot be taken.
 */
export function applyMigrations(db: Database, options: MigrationOptions): MigrationRunResult {
  ensureMigrationTable(db);
  const applied = appliedVersions(db);
  const pending = loadMigrations(options.migrationsDir).filter((m) => !applied.has(m.version));
  if (pending.length === 0) return { applied: [], backupPath: null };

  const backupPath = options.backup(options.dbPath);
  const now = options.now ?? ((): string => new Date().toISOString());
  for (const migration of pending) {
    db.exec(migration.sql);
    db.run('INSERT INTO schema_migrations (version, applied_at, backup_path) VALUES (?, ?, ?)', [
      migration.version,
      now(),
      backupPath,
    ]);
  }
  return { applied: pending.map((m) => m.version), backupPath };
}
