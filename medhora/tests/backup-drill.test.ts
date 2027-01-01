import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import { ensureFreshRestorePoint } from '../../api/backup/guard';
import { BackupGuardError } from '../../api/backup/errors';
import { dumpDatabase, readTableRows, sha256Hex, spotDigests, SPOT_ROWS } from '../scripts/backup-database.mjs';
import {
  compareSpotRows,
  looksLikeLiveDatabase,
  restoreDatabase,
} from '../scripts/restore-database.mjs';
import { isRemoteDatabase, renderReport, runDrill } from '../scripts/backup-restore-drill.mjs';
import { createSqlBackupClient, recordRestorePoint } from '../scripts/backup-guard-step';
import type { RestorePointResult } from '../scripts/backup-restore-drill.mjs';

const SYNTHETIC_MARKER = 'synthetic-learner-not-a-real-child';

let dir: string;
let sourceUrl: string;

async function seedSource(): Promise<void> {
  const db = createClient({ url: sourceUrl });
  try {
    await db.executeMultiple(`
      CREATE TABLE curriculum (
        id TEXT PRIMARY KEY,
        level INTEGER NOT NULL,
        topic TEXT NOT NULL
      );
      CREATE TABLE practice_attempts (
        id TEXT PRIMARY KEY,
        uid TEXT NOT NULL,
        outcome TEXT NOT NULL,
        answer_text TEXT
      );
    `);
    const statements = [];
    for (let index = 0; index < 7; index += 1) {
      statements.push({
        sql: 'INSERT INTO curriculum (id, level, topic) VALUES (?, ?, ?)',
        args: [`curriculum-${index + 1}`, index < 2 ? 2 : 6, `Topic ${index + 1}`],
      });
    }
    for (let index = 0; index < 5; index += 1) {
      statements.push({
        sql: 'INSERT INTO practice_attempts (id, uid, outcome, answer_text) VALUES (?, ?, ?, ?)',
        args: [`attempt-${index + 1}`, SYNTHETIC_MARKER, index % 2 === 0 ? 'correct' : 'incorrect', String(index + 1)],
      });
    }
    await db.batch(statements, 'write');
  } finally {
    db.close();
  }
}

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'medhora-task067-'));
  sourceUrl = `file:${join(dir, 'source.db')}`;
  await seedSource();
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('backup and restore drill with the backup guard', () => {
  it('records a restore point through the shared guard', async () => {
    const guard = await recordRestorePoint(sourceUrl);

    expect(guard.ok).toBe(true);
    expect(guard.restorePoint.databaseName).toBe('source');
    expect(guard.ageMs).toBe(0);
    expect(guard.windowMs).toBe(60 * 60 * 1000);

    const db = createClient({ url: sourceUrl });
    try {
      const rows = await db.execute('SELECT id, database_name FROM restore_points');
      expect(rows.rows).toHaveLength(1);
      const [row] = rows.rows;
      expect(row?.[0]).toBe(guard.restorePoint.id);
      expect(row?.[1]).toBe('source');
    } finally {
      db.close();
    }
  });

  it('refuses a restore point that is older than the window', async () => {
    const old = new Date(Date.now() - 90 * 60 * 1000);
    await expect(
      ensureFreshRestorePoint({ client: createSqlBackupClient(sourceUrl, undefined, old), now: new Date().toISOString() }),
    ).rejects.toBeInstanceOf(BackupGuardError);
  });

  it('backs up, restores to a copy and matches row counts and spot rows', async () => {
    const guard = await recordRestorePoint(sourceUrl);
    const result = await runDrill({ url: sourceUrl, outDir: dir, restorePoint: guard });

    expect(result.error).toBeNull();
    expect(result.pass).toBe(true);
    expect(result.tableCount).toBe(3);
    expect(result.totalRows).toBe(13);
    expect(result.guard?.ran).toBe(true);
    expect(result.guard?.inBackup).toBe(true);
    expect(result.guard?.roundTrip).toBe(true);
    expect(result.mismatches).toEqual([]);
    expect(result.spot.map((entry: { name: string; status: string }) => [entry.name, entry.status])).toEqual([
      ['curriculum', 'ok'],
      ['practice_attempts', 'ok'],
      ['restore_points', 'ok'],
    ]);
    expect(result.tempDeleted).toBe(true);
  });

  it('fails the drill when the guard was never run', async () => {
    // An empty guard result stands for a guard that returned nothing usable.
    const result = await runDrill({
      url: sourceUrl,
      outDir: dir,
      restorePoint: {} as unknown as RestorePointResult,
    });

    expect(result.pass).toBe(false);
    expect(result.error).toMatch(/did not return a restore point/i);
    expect(result.tempDeleted).toBe(true);
  });

  it('runs the guard in its own process when no restore point is passed in', async () => {
    const guardFile = join(dir, 'restore-point.json');
    const binary = join(process.cwd(), 'node_modules', '.bin', 'vite-node');
    execFileSync(binary, ['scripts/backup-guard-step.ts', '--out', guardFile], {
      env: {
        ...process.env,
        TURSO_DATABASE_URL: sourceUrl,
        TURSO_AUTH_TOKEN: '',
        BACKUP_GUARD_STEP_RUN: '1',
      },
      stdio: 'pipe',
      encoding: 'utf8',
    });

    const guard = JSON.parse(readFileSync(guardFile, 'utf8'));
    expect(guard.ok).toBe(true);
    expect(guard.restorePoint.databaseName).toBe('source');

    const result = await runDrill({ url: sourceUrl, outDir: dir, restorePoint: guard });
    expect(result.pass).toBe(true);
    expect(result.guard?.restorePointId).toBe(guard.restorePoint.id);
  }, 120000);

  it('writes a report without any learner row, only counts and checks', async () => {
    const guard = await recordRestorePoint(sourceUrl);
    const reportPath = join(dir, 'report.md');
    const result = await runDrill({ url: sourceUrl, outDir: dir, restorePoint: guard, reportPath });

    const report = readFileSync(reportPath, 'utf8');
    expect(result.pass).toBe(true);
    expect(report).toContain('# Backup and restore drill report');
    expect(report).toContain('- Result: **PASS**');
    expect(report).toContain('- Guard ran: yes');
    expect(report).toContain('- Restore point in the restored copy: yes');
    expect(report).toContain('| practice_attempts | 5 | 5 | ok |');
    expect(report).toContain('- Mismatches: none');
    expect(report).not.toContain(SYNTHETIC_MARKER);
    expect(report).not.toContain('incorrect');
  });

  it('reports a failure with a reason and no row values', () => {
    const report = renderReport({
      pass: false,
      error: 'Refusing to restore into a database that looks like the live database.',
      tempDeleted: true,
    });

    expect(report).toContain('- Result: **FAIL**');
    expect(report).toContain('Refusing to restore into a database');
    expect(report).toContain('- Temporary files deleted: yes');
  });

  it('keeps the manifest free of row values', async () => {
    const dump = await dumpDatabase({ url: sourceUrl, outDir: dir });
    const manifestText = readFileSync(dump.manifestPath, 'utf8');
    const manifest = JSON.parse(manifestText);

    expect(manifest.format).toBe('medhora-db-manifest-v2');
    expect(manifest.spotRows).toBe(SPOT_ROWS);
    expect(manifestText).not.toContain(SYNTHETIC_MARKER);
    expect(manifestText).not.toContain('incorrect');
    for (const table of manifest.tables) {
      expect(table.spot.head).toMatch(/^[0-9a-f]{64}$/);
      expect(table.spot.tail).toMatch(/^[0-9a-f]{64}$/);
      expect(table.ordered).toBe(true);
    }
  });

  it('digests the first and last rows of a table and nothing else', async () => {
    const db = createClient({ url: sourceUrl });
    try {
      const first = await readTableRows(db, 'curriculum');
      const digests = spotDigests(first.rows);
      expect(first.ordered).toBe(true);
      expect(digests.rows).toBe(7);
      expect(digests.head).toBe(sha256Hex(JSON.stringify(first.rows.slice(0, SPOT_ROWS))));
      expect(digests.tail).toBe(sha256Hex(JSON.stringify(first.rows.slice(-SPOT_ROWS))));
      expect(digests.head).not.toBe(digests.tail);
    } finally {
      db.close();
    }
  });
});

describe('spot rows catch a changed value that row counts miss', () => {
  it('fails the restore when a first row gains a different value', async () => {
    const dump = await dumpDatabase({ url: sourceUrl, outDir: dir });
    const manifest = JSON.parse(readFileSync(dump.manifestPath, 'utf8'));
    const dumpJson = JSON.parse(readFileSync(dump.dumpPath, 'utf8'));

    // Change one value in the first row of a table and re-sign the dump, so the
    // hash check passes and only the spot-row digests can notice.
    const attempts = dumpJson.tables.find((table: { name: string }) => table.name === 'practice_attempts');
    expect(attempts.rows).toHaveLength(5);
    attempts.rows[0][attempts.columns.indexOf('answer_text')] = '999';

    const tamperedText = JSON.stringify(dumpJson);
    const tamperedDumpPath = join(dir, 'tampered.dump.json');
    const tamperedManifestPath = join(dir, 'tampered.manifest.json');
    writeFileSync(tamperedDumpPath, tamperedText, 'utf8');
    writeFileSync(
      tamperedManifestPath,
      JSON.stringify({ ...manifest, dumpSha256: sha256Hex(tamperedText) }, null, 2),
      'utf8',
    );

    const restored = await restoreDatabase({
      dumpPath: tamperedDumpPath,
      manifestPath: tamperedManifestPath,
      targetUrl: `file:${join(dir, 'tampered-copy.db')}`,
    });

    expect(restored.comparison.pass).toBe(true);
    expect(restored.spotComparison.pass).toBe(false);
    expect(restored.pass).toBe(false);
    expect(restored.mismatches[0]).toMatch(/first rows do not match the manifest digest/i);
    expect(JSON.stringify(restored.mismatches)).not.toContain('999');
  });

  it('skips the spot check when the manifest has no digests but still compares counts', async () => {
    const dump = await dumpDatabase({ url: sourceUrl, outDir: dir });
    const manifest = JSON.parse(readFileSync(dump.manifestPath, 'utf8'));
    const withoutSpot = {
      ...manifest,
      tables: manifest.tables.map((table: Record<string, unknown>) => ({ name: table.name, rows: table.rows })),
    };

    const db = createClient({ url: `file:${join(dir, 'counts-only.db')}` });
    try {
      const spot = await compareSpotRows(db, withoutSpot);
      expect(spot.pass).toBe(true);
      expect(spot.spot).toEqual([]);
    } finally {
      db.close();
    }
  });
});

describe('restore safety', () => {
  it('refuses to restore into a database that looks live', async () => {
    const dump = await dumpDatabase({ url: sourceUrl, outDir: dir });
    await expect(
      restoreDatabase({
        dumpPath: dump.dumpPath,
        manifestPath: dump.manifestPath,
        targetUrl: 'libsql://adaptive-p6-pilot-example.aws-ap-southeast-1.turso.io',
        liveUrl: sourceUrl,
      }),
    ).rejects.toThrow(/refusing to restore into a database that looks like the live database/i);
  });

  it('refuses a target that is not empty', async () => {
    const dump = await dumpDatabase({ url: sourceUrl, outDir: dir });
    await expect(
      restoreDatabase({
        dumpPath: dump.dumpPath,
        manifestPath: dump.manifestPath,
        targetUrl: sourceUrl,
        allowLive: true,
      }),
    ).rejects.toThrow(/not empty/i);
  });

  it('refuses a dump whose hash does not match the manifest', async () => {
    const dump = await dumpDatabase({ url: sourceUrl, outDir: dir });
    const edited = readFileSync(dump.dumpPath, 'utf8').replace('Topic 1', 'Topic 9');
    writeFileSync(dump.dumpPath, edited, 'utf8');

    await expect(
      restoreDatabase({
        dumpPath: dump.dumpPath,
        manifestPath: dump.manifestPath,
        targetUrl: `file:${join(dir, 'hash-copy.db')}`,
      }),
    ).rejects.toThrow(/hash does not match/i);
  });

  it('treats a remote database as live and needs a clear yes before the guard writes', async () => {
    expect(looksLikeLiveDatabase('libsql://adaptive-p6-pilot-gksomani.aws-ap-southeast-1.turso.io')).toBe(true);
    expect(isRemoteDatabase('libsql://example.turso.io')).toBe(true);
    expect(isRemoteDatabase(sourceUrl)).toBe(false);

    const result = await runDrill({
      url: 'libsql://example.turso.io',
      outDir: dir,
      reportPath: join(dir, 'live-report.md'),
    });
    expect(result.pass).toBe(false);
    expect(result.error).toMatch(/remote/i);
    expect(readFileSync(join(dir, 'live-report.md'), 'utf8')).toContain('- Result: **FAIL**');
  });
});

describe('drill temp files', () => {
  it('deletes the dump and the restored copy', async () => {
    mkdirSync(join(dir, 'drill'), { recursive: true });
    const guard = await recordRestorePoint(sourceUrl);
    const result = await runDrill({ url: sourceUrl, outDir: join(dir, 'drill'), restorePoint: guard });

    expect(result.pass).toBe(true);
    expect(result.tempDeleted).toBe(true);
    expect(readdirSync(join(dir, 'drill'))).toEqual([]);
  });
});
