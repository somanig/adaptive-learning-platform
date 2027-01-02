import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { createClient } from '@libsql/client';
import { dumpDatabase, databaseNameFromUrl, sha256Hex } from '../medhora/scripts/backup-database.mjs';
import {
  compareWithManifest,
  looksLikeLiveDatabase,
  restoreDatabase,
} from '../medhora/scripts/restore-database.mjs';
import { runDrill } from '../medhora/scripts/backup-restore-drill.mjs';

function tempDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

async function buildSyntheticDatabase(path: string): Promise<void> {
  const db = createClient({ url: `file:${path}` });
  try {
    await db.execute(
      'CREATE TABLE synthetic_students (uid TEXT PRIMARY KEY, level INTEGER NOT NULL, note TEXT)',
    );
    await db.execute(
      'CREATE TABLE synthetic_attempts (id TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES synthetic_students(uid), score REAL, correct INTEGER NOT NULL, payload BLOB, extra TEXT)',
    );
    await db.execute('CREATE INDEX idx_synthetic_attempts_uid ON synthetic_attempts(uid)');
    await db.execute(
      "INSERT INTO synthetic_students (uid, level, note) VALUES ('syn-u1', 4, 'synthetic only'), ('syn-u2', 6, NULL)",
    );
    await db.execute({
      sql: 'INSERT INTO synthetic_attempts (id, uid, score, correct, payload, extra) VALUES (?, ?, ?, ?, ?, ?)',
      args: ['syn-a1', 'syn-u1', 1.5, 1, new Uint8Array([1, 2, 3]), "quote ' and \"double\""],
    });
    await db.execute({
      sql: 'INSERT INTO synthetic_attempts (id, uid, score, correct, payload, extra) VALUES (?, ?, ?, ?, ?, ?)',
      args: ['syn-a2', 'syn-u2', null, 0, null, null],
    });
    await db.execute(
      "INSERT INTO synthetic_attempts (id, uid, score, correct, payload, extra) VALUES ('syn-a3', 'syn-u2', 0.25, 1, NULL, 'third row')",
    );
  } finally {
    db.close();
  }
}

async function readAllRows(path: string) {
  const db = createClient({ url: `file:${path}` });
  try {
    const students = await db.execute('SELECT uid, level, note FROM synthetic_students ORDER BY uid');
    const attempts = await db.execute(
      'SELECT id, uid, score, correct, payload, extra FROM synthetic_attempts ORDER BY id',
    );
    return {
      students: students.rows.map((r) => [r[0], r[1], r[2]]),
      attempts: attempts.rows.map((r) => [
        r[0],
        r[1],
        r[2],
        r[3],
        r[4] instanceof Uint8Array ? Buffer.from(r[4]).toString('hex') : r[4],
        r[5],
      ]),
    };
  } finally {
    db.close();
  }
}

describe('database backup and restore drill', () => {
  test('backup then restore into a second copy keeps every table and row', async () => {
    const dir = tempDir('medhora-backup-test-');
    const sourcePath = join(dir, 'source.db');
    await buildSyntheticDatabase(sourcePath);

    const backup = await dumpDatabase({ url: `file:${sourcePath}`, outDir: dir });
    const manifest = JSON.parse(readFileSync(backup.manifestPath, 'utf8'));
    assert.equal(manifest.sourceDatabase, 'source');
    assert.equal(manifest.tableCount, 2);
    assert.deepEqual(
      manifest.tables.map((table: { name: string; rows: number }) => ({ name: table.name, rows: table.rows })),
      [
        { name: 'synthetic_attempts', rows: 3 },
        { name: 'synthetic_students', rows: 2 },
      ],
    );
    // Every table carries a digest of its first and last rows for the spot check.
    for (const table of manifest.tables) {
      assert.match(table.spot.head, /^[0-9a-f]{64}$/);
      assert.match(table.spot.tail, /^[0-9a-f]{64}$/);
      assert.equal(table.ordered, true);
    }
    assert.equal(manifest.dumpSha256, sha256Hex(readFileSync(backup.dumpPath, 'utf8')));
    assert.ok(!JSON.stringify(manifest).includes('file:'), 'manifest must not contain a URL');
    assert.ok(!JSON.stringify(manifest).includes('authToken'), 'manifest must not contain a token field');

    const restoredPath = join(dir, 'restored.db');
    const restore = await restoreDatabase({
      dumpPath: backup.dumpPath,
      manifestPath: backup.manifestPath,
      targetUrl: `file:${restoredPath}`,
    });
    assert.equal(restore.pass, true);
    assert.deepEqual(restore.comparison.mismatches, []);
    assert.deepEqual(restore.spotComparison.mismatches, []);
    assert.deepEqual(
      restore.spotComparison.spot.map((entry: { name: string; status: string }) => [entry.name, entry.status]),
      [
        ['synthetic_attempts', 'ok'],
        ['synthetic_students', 'ok'],
      ],
    );
    assert.deepEqual(await readAllRows(restoredPath), await readAllRows(sourcePath));

    const db = createClient({ url: `file:${restoredPath}` });
    try {
      const indexes = await db.execute(
        "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_synthetic_attempts_uid'",
      );
      assert.equal(indexes.rows.length, 1, 'indexes must be restored');
    } finally {
      db.close();
    }
  });

  test('compare fails when a row count in the manifest is changed', async () => {
    const dir = tempDir('medhora-compare-test-');
    const sourcePath = join(dir, 'source.db');
    await buildSyntheticDatabase(sourcePath);
    const backup = await dumpDatabase({ url: `file:${sourcePath}`, outDir: dir });

    const manifest = JSON.parse(readFileSync(backup.manifestPath, 'utf8'));
    manifest.tables.find((t: { name: string }) => t.name === 'synthetic_attempts').rows += 1;
    writeFileSync(backup.manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

    const restoredPath = join(dir, 'restored.db');
    const restore = await restoreDatabase({
      dumpPath: backup.dumpPath,
      manifestPath: backup.manifestPath,
      targetUrl: `file:${restoredPath}`,
    });
    assert.equal(restore.pass, false);
    assert.ok(
      restore.comparison.mismatches.some((m: string) =>
        m.includes('synthetic_attempts row count is 3, manifest says 4'),
      ),
    );

    const db = createClient({ url: `file:${restoredPath}` });
    try {
      const comparison = await compareWithManifest(db, manifest);
      assert.equal(comparison.pass, false);
    } finally {
      db.close();
    }
  });

  test('restore refuses a target that looks like the live database without allow-live', async () => {
    const dir = tempDir('medhora-live-guard-test-');
    const sourcePath = join(dir, 'source.db');
    await buildSyntheticDatabase(sourcePath);
    const backup = await dumpDatabase({ url: `file:${sourcePath}`, outDir: dir });

    assert.equal(looksLikeLiveDatabase('libsql://adaptive-p6-pilot-gksomani.aws-ap-southeast-1.turso.io'), true);
    assert.equal(looksLikeLiveDatabase('file:/tmp/local.db'), false);
    await assert.rejects(
      () =>
        restoreDatabase({
          dumpPath: backup.dumpPath,
          targetUrl: 'libsql://adaptive-p6-pilot-gksomani.aws-ap-southeast-1.turso.io',
          allowLive: false,
        }),
      /Refusing to restore/,
    );
  });

  test('drill passes on synthetic data, prints no rows and deletes temp files', async () => {
    const dir = tempDir('medhora-drill-test-');
    const sourcePath = join(dir, 'source.db');
    await buildSyntheticDatabase(sourcePath);
    const outDir = join(dir, 'out');
    const result = await runDrill({ url: `file:${sourcePath}`, outDir });
    assert.equal(result.pass, true);
    assert.ok(result.guard, 'the drill must report the guard result');
    assert.equal(result.guard.ran, true);
    assert.equal(result.guard.inBackup, true);
    assert.equal(result.guard.roundTrip, true);
    assert.equal(result.liveTargetRefused, true);
    assert.equal(result.tableCount, 3);
    assert.equal(result.totalRows, 6);
    assert.equal(result.tempDeleted, true);
    assert.deepEqual(readdirSync(outDir), []);
    assert.ok(!JSON.stringify(result).includes('synthetic only'), 'summary must not contain rows');

    // The CLI also exits zero on pass.
    const cliOut = execFileSync(process.execPath, ['medhora/scripts/backup-restore-drill.mjs', '--out', outDir], {
      encoding: 'utf8',
      env: { ...process.env, TURSO_DATABASE_URL: `file:${sourcePath}`, TURSO_AUTH_TOKEN: '' },
    });
    assert.match(cliOut, /Backup and restore drill: PASS/);
    assert.deepEqual(readdirSync(outDir), []);
  });

  test('drill exits non-zero on failure and deletes temp files', async () => {
    const dir = tempDir('medhora-drill-fail-test-');

    // A source with no data tables makes the drill fail and exit non-zero. The
    // guard would create its own restore point table, so nothing else is left.
    const outDir = join(dir, 'out');
    let failed = false;
    try {
      execFileSync(process.execPath, ['medhora/scripts/backup-restore-drill.mjs', '--out', outDir], {
        encoding: 'utf8',
        env: { ...process.env, TURSO_DATABASE_URL: `file:${join(dir, 'missing.db')}`, TURSO_AUTH_TOKEN: '' },
      });
    } catch (error) {
      failed = true;
      const stdout = String((error as { stdout?: Buffer }).stdout ?? '');
      assert.match(stdout, /Backup and restore drill: FAIL/);
    }
    assert.equal(failed, true);
    assert.deepEqual(readdirSync(outDir), []);
    assert.equal(existsSync(join(outDir, 'medhora-drill-')), false);
  });

  test('database name from URL never includes the token or full URL', () => {
    const tokenParam = ['?auth', 'Token=secret'].join('');
    const name = databaseNameFromUrl(
      `libsql://adaptive-p6-pilot-gksomani.aws-ap-southeast-1.turso.io${tokenParam}`,
    );
    assert.equal(name, 'adaptive-p6-pilot');
    assert.ok(!name.includes('secret'));
    assert.equal(databaseNameFromUrl('file:/tmp/example.db'), 'example');
  });
});
