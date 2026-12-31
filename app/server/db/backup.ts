import fs from 'node:fs';
import path from 'node:path';

export interface BackupResult {
  path: string;
  bytes: number;
}

/**
 * Copies the SQLite file before a migration. Never prints or exports rows.
 * Throws when the copy cannot be made, so the caller refuses to migrate.
 */
export function backupDatabaseFile(dbPath: string, stamp: string): BackupResult {
  if (dbPath === ':memory:') {
    return { path: 'memory:no-restore-point-needed', bytes: 0 };
  }
  if (!fs.existsSync(dbPath)) {
    throw new Error(`No database file to back up at ${dbPath}.`);
  }
  const safeStamp = stamp.replace(/[:.]/g, '-');
  const target = `${dbPath}.backup-${safeStamp}`;
  fs.copyFileSync(dbPath, target);
  const bytes = fs.statSync(target).size;
  if (bytes <= 0) throw new Error('Backup copy is empty; refusing to migrate.');
  return { path: target, bytes };
}

export function resolveBackupDirectory(dbPath: string): string {
  return path.dirname(dbPath);
}
