// Backup and restore drill:
// 1. Take a backup of the database into a temporary folder.
// 2. Restore the dump into a fresh local copy.
// 3. Compare table list and row counts with the manifest.
// 4. Print a short pass/fail summary (no learner rows) and delete temp files.
// Exits non-zero on any mismatch.

import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { dumpDatabase } from './backup-database.mjs';
import { restoreDatabase } from './restore-database.mjs';

function parseArgs(argv) {
  const args = { out: tmpdir() };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--out') args.out = argv[++i];
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/backup-restore-drill.mjs --out <folder>');
      process.exit(0);
    }
  }
  return args;
}

function sanitize(message, secrets) {
  let text = String(message ?? '');
  for (const secret of secrets) {
    if (secret && secret.length > 3) text = text.split(secret).join('[redacted]');
  }
  return text;
}

/**
 * @param {{ url?: string, authToken?: string, outDir?: string, now?: Date }} [options]
 */
export async function runDrill({ url, authToken, outDir, now = new Date() } = {}) {
  if (!url) throw new Error('TURSO_DATABASE_URL is not set.');
  const base = resolve(String(outDir || tmpdir()));
  mkdirSync(base, { recursive: true });
  const tempDir = mkdtempSync(join(base, 'medhora-drill-'));

  /** @type {any} */
  let result = { pass: false, error: null };
  try {
    const backup = await dumpDatabase({ url, authToken, outDir: tempDir, now });
    const targetPath = join(tempDir, 'restored-copy.db');
    const restore = await restoreDatabase({
      dumpPath: backup.dumpPath,
      manifestPath: backup.manifestPath,
      targetUrl: `file:${targetPath}`,
      allowLive: false,
      liveUrl: url,
      now,
    });

    const comparison = restore.comparison;
    const rows = restore.rows;
    const manifest = backup.manifest;
    result = {
      pass: restore.pass && comparison.pass,
      date: manifest.date,
      database: manifest.sourceDatabase,
      dumpSha256: manifest.dumpSha256,
      tableCount: manifest.tableCount,
      totalRows: manifest.totalRows,
      tables: comparison.tables,
      mismatches: [...comparison.mismatches, ...rows.mismatches],
      fingerprintedRows: rows.fingerprinted,
      spotChecked: rows.checked,
      spotMatched: rows.matched,
      rowTables: rows.tables,
      error: null,
    };
  } catch (error) {
    result = { pass: false, error: sanitize(error?.message ?? error, [url, authToken]) };
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }

  const leftovers = readdirSync(base).filter((name) => name.startsWith('medhora-drill-'));
  result.tempDeleted = leftovers.length === 0;
  return result;
}

export function printDrillSummary(result) {
  if (result.error) {
    console.log('Backup and restore drill: FAIL');
    console.log(`Reason: ${result.error}`);
    console.log(`Temp files deleted: ${result.tempDeleted ? 'yes' : 'no'}`);
    return;
  }
  console.log(`Backup and restore drill: ${result.pass ? 'PASS' : 'FAIL'}`);
  console.log(`Date: ${result.date}`);
  console.log(`Database: ${result.database}`);
  console.log(`Tables: ${result.tableCount}`);
  console.log(`Total rows: ${result.totalRows}`);
  console.log(`Dump SHA-256: ${result.dumpSha256}`);
  for (const table of result.tables) {
    console.log(
      `${table.ok ? 'ok  ' : 'FAIL'} ${table.name}: expected ${table.expected ?? 'missing'}, actual ${table.actual ?? 'missing'}`,
    );
  }
  if (typeof result.fingerprintedRows === 'number') {
    console.log(`Rows fingerprinted: ${result.fingerprintedRows}`);
    console.log(`Spot rows: ${result.spotChecked} checked, ${result.spotMatched} matched`);
    for (const table of result.rowTables ?? []) {
      console.log(
        `${table.fingerprintOk && table.spotMatched === table.spotChecked ? 'ok  ' : 'FAIL'} ${table.name}: ${table.rows} rows, spot ${table.spotMatched}/${table.spotChecked}, row hash ${table.fingerprint}`,
      );
    }
  }
  if (result.mismatches?.length) {
    for (const item of result.mismatches) console.log(`- ${item}`);
  }
  console.log(`Temp files deleted: ${result.tempDeleted ? 'yes' : 'no'}`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  const result = await runDrill({ url, authToken, outDir: args.out });
  printDrillSummary(result);
  if (!result.pass) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
