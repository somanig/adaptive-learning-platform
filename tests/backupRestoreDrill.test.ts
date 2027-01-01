import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { createClient } from '@libsql/client';
import { dumpDatabase, databaseNameFromUrl, sha256Hex } from '../medhora/scripts/backup-database.mjs';
import {
  compareRows,
  compareWithManifest,
  looksLikeLiveDatabase,
  restoreDatabase,
  rowDigest,
  spotSampleIndexes,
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
      manifest.tables,
      [
        { name: 'synthetic_attempts', rows: 3 },
        { name: 'synthetic_students', rows: 2 },
      ],
    );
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
    assert.equal(result.tableCount, 2);
    assert.equal(result.totalRows, 5);
    assert.equal(result.tempDeleted, true);
    assert.deepEqual(readdirSync(outDir), []);
    assert.ok(!JSON.stringify(result).includes('synthetic only'), 'summary must not contain rows');

    // Row values are compared, not only row counts.
    assert.equal(result.fingerprintedRows, 5);
    assert.equal(result.spotChecked, 5);
    assert.equal(result.spotMatched, 5);
    assert.equal(result.rowTables?.length, 2);
    type RowTable = { fingerprintOk: boolean; spotChecked: number; spotMatched: number };
    assert.ok(result.rowTables.every((table: RowTable) => table.fingerprintOk));
    assert.ok(result.rowTables.every((table: RowTable) => table.spotChecked === table.spotMatched));

    // The CLI also exits zero on pass.
    const cliOut = execFileSync(process.execPath, ['medhora/scripts/backup-restore-drill.mjs', '--out', outDir], {
      encoding: 'utf8',
      env: { ...process.env, TURSO_DATABASE_URL: `file:${sourcePath}`, TURSO_AUTH_TOKEN: '' },
    });
    assert.match(cliOut, /Backup and restore drill: PASS/);
    assert.match(cliOut, /Spot rows: 5 checked, 5 matched/);
    assert.match(cliOut, /Rows fingerprinted: 5/);
    assert.deepEqual(readdirSync(outDir), []);
  });

  test('a changed value in the restored copy fails the compare', async () => {
    const dir = tempDir('medhora-row-compare-test-');
    const sourcePath = join(dir, 'source.db');
    await buildSyntheticDatabase(sourcePath);
    const backup = await dumpDatabase({ url: `file:${sourcePath}`, outDir: dir });

    const restoredPath = join(dir, 'restored.db');
    const restore = await restoreDatabase({
      dumpPath: backup.dumpPath,
      manifestPath: backup.manifestPath,
      targetUrl: `file:${restoredPath}`,
    });
    assert.equal(restore.pass, true);
    assert.equal(restore.rows.pass, true);
    assert.equal(restore.rows.checked, 5);

    const db = createClient({ url: `file:${restoredPath}` });
    try {
      // Same row count, different value: only the row check can catch this.
      await db.execute("UPDATE synthetic_students SET level = 5 WHERE uid = 'syn-u1'");
      const rows = await compareRows(db, backup.dump);
      assert.equal(rows.pass, false);
      assert.ok(rows.mismatches.some((item: string) => item.includes('synthetic_students')));
      assert.equal(rows.matched, rows.checked - 1);
      const text = JSON.stringify(rows);
      assert.ok(!text.includes('synthetic only'), 'row check must not print values');
      assert.ok(!text.includes('syn-u1'), 'row check must not print keys');
    } finally {
      db.close();
    }
  });

  test('a deleted row fails both the count and the row check', async () => {
    const dir = tempDir('medhora-row-delete-test-');
    const sourcePath = join(dir, 'source.db');
    await buildSyntheticDatabase(sourcePath);
    const backup = await dumpDatabase({ url: `file:${sourcePath}`, outDir: dir });
    const restoredPath = join(dir, 'restored.db');
    await restoreDatabase({
      dumpPath: backup.dumpPath,
      manifestPath: backup.manifestPath,
      targetUrl: `file:${restoredPath}`,
    });

    const db = createClient({ url: `file:${restoredPath}` });
    try {
      await db.execute("DELETE FROM synthetic_attempts WHERE id = 'syn-a2'");
      const rows = await compareRows(db, backup.dump);
      assert.equal(rows.pass, false);
      assert.ok(rows.mismatches.some((item: string) => item.includes('do not match the dump')));
      const attempts = rows.tables.find((table: { name: string }) => table.name === 'synthetic_attempts');
      assert.ok(attempts);
      assert.equal(attempts.fingerprintOk, false);
      assert.equal(attempts.rows, 2);
    } finally {
      db.close();
    }
  });

  test('row digests ignore how a value arrived and the spot sample is repeatable', () => {
    const columns = ['id', 'level', 'payload'];
    assert.equal(rowDigest(columns, [3]), rowDigest(columns, [BigInt(3)]));
    assert.equal(
      rowDigest(columns, [new Uint8Array([1, 2])]),
      rowDigest(columns, [{ $type: 'base64', value: Buffer.from([1, 2]).toString('base64') }]),
    );
    assert.notEqual(rowDigest(columns, [3]), rowDigest(columns, [4]));
    assert.deepEqual(spotSampleIndexes(5, 5), [0, 1, 2, 3, 4]);
    assert.deepEqual(spotSampleIndexes(40, 5), [0, 10, 20, 29, 39]);
    assert.deepEqual(spotSampleIndexes(40, 5), spotSampleIndexes(40, 5));
  });

  test('drill exits non-zero on failure and deletes temp files', async () => {
    const dir = tempDir('medhora-drill-fail-test-');

    // A missing source database makes the drill fail and exit non-zero.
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
