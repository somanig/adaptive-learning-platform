import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface BackupResult {
  path: string;
  bytes: number;
}

/**
 * Flushes the write-ahead log into the main file so a copy of that one file is
 * complete. A busy checkpoint is not fatal: the sidecar files are copied too.
 */
function checkpointWal(dbPath: string): void {
  try {
    const db = new DatabaseSync(dbPath);
    try {
      db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    } finally {
      db.close();
    }
  } catch {
    // Another writer held the log; the -wal copy below keeps the backup complete.
  }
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
  checkpointWal(dbPath);
  fs.copyFileSync(dbPath, target);
  for (const suffix of ['-wal', '-shm']) {
    const sidecar = `${dbPath}${suffix}`;
    if (fs.existsSync(sidecar) && fs.statSync(sidecar).size > 0) {
      fs.copyFileSync(sidecar, `${target}${suffix}`);
    }
  }
  const bytes = fs.statSync(target).size;
  if (bytes <= 0) throw new Error('Backup copy is empty; refusing to migrate.');
  return { path: target, bytes };
}

export function resolveBackupDirectory(dbPath: string): string {
  return path.dirname(dbPath);
}
