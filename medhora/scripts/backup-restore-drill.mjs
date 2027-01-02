// Backup and restore drill (TASK-049, extended by TASK-067):
// 1. Run the backup guard and keep its restore point.
// 2. Take a backup of the database into a temporary folder.
// 3. Restore the dump into a fresh local copy.
// 4. Compare the table list, the row counts and the rows at each end of every
//    table (spot rows) with the manifest.
// 5. Prove the guard marker survived into the restored copy.
// 6. Print a short pass/fail summary and write the same summary as a report.
// No learner row, token or URL with a secret is ever printed or written.
// Exits non-zero on any mismatch.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dumpDatabase } from './backup-database.mjs';
import { restoreDatabase } from './restore-database.mjs';

const GUARD_STEP = 'scripts/backup-guard-step.ts';
// The guard step needs Medhora's own vite-node, wherever the drill is started from.
const MEDHORA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const args = { out: tmpdir(), report: undefined, restorePoint: undefined, confirmLiveGuard: false, note: undefined };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--out') args.out = argv[++i];
    else if (arg === '--report') args.report = argv[++i];
    else if (arg === '--restore-point') args.restorePoint = argv[++i];
    else if (arg === '--confirm-live-guard') args.confirmLiveGuard = true;
    else if (arg === '--note') args.note = argv[++i];
    else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node scripts/backup-restore-drill.mjs --out <folder> [--report <file>] ' +
        '[--note <text>] [--restore-point <file>] [--confirm-live-guard]',
      );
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

export function isRemoteDatabase(url) {
  return /^(libsql|https?|wss?):/i.test(String(url ?? '').trim());
}

/**
 * Runs the guard step in its own process, through the shared api/backup guard,
 * and reads back the restore point it recorded.
 */
export function runGuardStep({ url, authToken, outFile, confirmLiveGuard = false, env = process.env }) {
  if (isRemoteDatabase(url) && !confirmLiveGuard) {
    throw new Error(
      'This database is remote, and the backup guard records a restore point in it. Pass --confirm-live-guard to agree.',
    );
  }
  const local = join(MEDHORA_ROOT, 'node_modules', '.bin', 'vite-node');
  const binary = existsSync(local) ? local : 'npx';
  const args = binary === 'npx' ? ['vite-node', GUARD_STEP, '--out', outFile] : [GUARD_STEP, '--out', outFile];
  execFileSync(binary, args, {
    cwd: MEDHORA_ROOT,
    env: {
      ...env,
      TURSO_DATABASE_URL: url ?? '',
      TURSO_AUTH_TOKEN: authToken ?? '',
      BACKUP_GUARD_STEP_RUN: '1',
    },
    stdio: 'pipe',
    encoding: 'utf8',
  });
  return JSON.parse(readFileSync(outFile, 'utf8'));
}

/**
 * @param {{ url?: string, authToken?: string, outDir?: string, now?: Date,
 *   restorePoint?: { restorePoint: { id: string, databaseName: string, createdAt: string }, ageMs: number, windowMs: number },
 *   reportPath?: string, note?: string, confirmLiveGuard?: boolean }} [options]
 */
export async function runDrill({
  url,
  authToken,
  outDir,
  now = new Date(),
  restorePoint,
  reportPath,
  note,
  confirmLiveGuard = false,
} = {}) {
  if (!url) throw new Error('TURSO_DATABASE_URL is not set.');
  const base = resolve(String(outDir || tmpdir()));
  mkdirSync(base, { recursive: true });
  const tempDir = mkdtempSync(join(base, 'medhora-drill-'));

  /** @type {any} */
  let result = { pass: false, error: null, guard: null };
  try {
    const guard = restorePoint ?? runGuardStep({
      url,
      authToken,
      outFile: join(tempDir, 'restore-point.json'),
      confirmLiveGuard,
    });
    if (!guard?.restorePoint?.id) throw new Error('The backup guard did not return a restore point.');

    const backup = await dumpDatabase({ url, authToken, outDir: tempDir, now });

    // A database with nothing but the guard table has no data to prove.
    const dataTables = backup.manifest.tables.filter((table) => table.name !== 'restore_points');
    if (dataTables.length === 0) {
      throw new Error('The database has no tables other than the backup guard table. Stop.');
    }

    // Prove the drill refuses to write into the live database before it writes a copy.
    let liveTargetRefused = false;
    try {
      await restoreDatabase({
        dumpPath: backup.dumpPath,
        manifestPath: backup.manifestPath,
        targetUrl: 'libsql://medhora-drill-refusal-check.invalid.turso.io',
        allowLive: false,
        liveUrl: url,
        now,
      });
    } catch (error) {
      liveTargetRefused = /refusing to restore/i.test(String(error?.message ?? error));
    }

    const targetPath = join(tempDir, 'restored-copy.db');
    const restore = await restoreDatabase({
      dumpPath: backup.dumpPath,
      manifestPath: backup.manifestPath,
      targetUrl: `file:${targetPath}`,
      allowLive: false,
      liveUrl: url,
      now,
    });

    // The guard marker has to be in the backup and in the restored copy.
    const manifest = backup.manifest;
    const guardTable = manifest.tables.find((table) => table.name === 'restore_points');
    const guardRow = (backup.dump.tables || [])
      .find((table) => table.name === 'restore_points')
      ?.rows.find((row) => String(row[0]) === guard.restorePoint.id);
    const guardRoundTrip = Boolean(guardTable && guardRow);

    const comparison = restore.comparison;
    result = {
      pass: restore.pass && comparison.pass && guardRoundTrip && liveTargetRefused,
      date: manifest.date,
      database: manifest.sourceDatabase,
      guard: {
        ran: true,
        restorePointId: guard.restorePoint.id,
        createdAt: guard.restorePoint.createdAt,
        ageMs: guard.ageMs,
        windowMs: guard.windowMs,
        inBackup: Boolean(guardTable),
        roundTrip: guardRoundTrip,
      },
      note: note ?? null,
      liveTargetRefused,
      dumpSha256: manifest.dumpSha256,
      tableCount: manifest.tableCount,
      totalRows: manifest.totalRows,
      tables: comparison.tables,
      spot: restore.spotComparison?.spot ?? [],
      mismatches: [
        ...(restore.mismatches ?? comparison.mismatches),
        ...(guardRoundTrip ? [] : ['The restore point from the backup guard is not in the restored copy.']),
        ...(liveTargetRefused ? [] : ['The drill did not refuse a restore into a live-looking target.']),
      ],
      error: null,
    };
  } catch (error) {
    result = { ...result, pass: false, error: sanitize(error?.message ?? error, [url, authToken]) };
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }

  const leftovers = readdirSync(base).filter((name) => name.startsWith('medhora-drill-'));
  result.tempDeleted = leftovers.length === 0;
  if (reportPath) {
    mkdirSync(dirname(resolve(reportPath)), { recursive: true });
    writeFileSync(reportPath, renderReport(result), 'utf8');
  }
  return result;
}

function spotLine(table) {
  if (table.status === 'ok') return 'ok';
  if (table.status === 'mismatch') return 'FAIL';
  return 'skipped';
}

/** The same summary as the console, written as Markdown. Holds no row values. */
export function renderReport(result) {
  const lines = [];
  lines.push('# Backup and restore drill report');
  lines.push('');
  lines.push(`- Result: **${result.pass ? 'PASS' : 'FAIL'}**`);
  if (result.note) lines.push(`- Scope: ${result.note}`);
  if (result.error) {
    lines.push(`- Reason: ${result.error}`);
    lines.push(`- Temporary files deleted: ${result.tempDeleted ? 'yes' : 'no'}`);
    return lines.join('\n') + '\n';
  }
  lines.push(`- Date: ${result.date}`);
  lines.push(`- Database: ${result.database}`);
  lines.push(`- Dump SHA-256: ${result.dumpSha256}`);
  lines.push(`- Tables: ${result.tableCount}`);
  lines.push(`- Total rows: ${result.totalRows}`);
  lines.push('');
  lines.push('## Backup guard');
  lines.push('');
  lines.push(`- Guard ran: ${result.guard?.ran ? 'yes' : 'no'}`);
  lines.push(`- Restore point: ${result.guard?.restorePointId ?? 'missing'}`);
  lines.push(`- Created at: ${result.guard?.createdAt ?? 'missing'}`);
  lines.push(`- Age when checked: ${result.guard?.ageMs ?? '?'} ms of ${result.guard?.windowMs ?? '?'} ms allowed`);
  lines.push(`- Restore point in the backup: ${result.guard?.inBackup ? 'yes' : 'no'}`);
  lines.push(`- Restore point in the restored copy: ${result.guard?.roundTrip ? 'yes' : 'no'}`);
  lines.push('');
  lines.push('## Tables, rows and spot rows');
  lines.push('');
  lines.push('| Table | Expected rows | Restored rows | Spot rows |');
  lines.push('|---|---:|---:|---|');
  for (const table of result.tables) {
    const spot = result.spot.find((entry) => entry.name === table.name);
    lines.push(`| ${table.name} | ${table.expected ?? 'missing'} | ${table.actual ?? 'missing'} | ${spot ? spotLine(spot) : 'not checked'} |`);
  }
  lines.push('');
  lines.push(`- Restore round trip: ${result.pass ? 'the copy matches the backup' : 'the copy does not match the backup'}`);
  lines.push(`- Restore into the live database refused: ${result.liveTargetRefused ? 'yes' : 'no'}`);
  lines.push(`- Mismatches: ${result.mismatches.length === 0 ? 'none' : result.mismatches.join(' ')}`);
  lines.push(`- Temporary files deleted: ${result.tempDeleted ? 'yes' : 'no'}`);
  return lines.join('\n') + '\n';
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
  console.log(`Backup guard: ${result.guard?.ran ? 'passed' : 'not run'}`);
  console.log(`Restore point: ${result.guard?.restorePointId ?? 'missing'}`);
  console.log(`Restore point in the restored copy: ${result.guard?.roundTrip ? 'yes' : 'no'}`);
  console.log(`Restore into the live database refused: ${result.liveTargetRefused ? 'yes' : 'no'}`);
  console.log(`Tables: ${result.tableCount}`);
  console.log(`Total rows: ${result.totalRows}`);
  console.log(`Dump SHA-256: ${result.dumpSha256}`);
  for (const table of result.tables) {
    const spot = result.spot.find((entry) => entry.name === table.name);
    console.log(
      `${table.ok ? 'ok  ' : 'FAIL'} ${table.name}: expected ${table.expected ?? 'missing'}, actual ${table.actual ?? 'missing'}` +
      `${spot ? `, spot rows ${spotLine(spot)}` : ''}`,
    );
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
  let restorePoint;
  if (args.restorePoint) restorePoint = JSON.parse(readFileSync(args.restorePoint, 'utf8'));
  const result = await runDrill({
    url,
    authToken,
    outDir: args.out,
    restorePoint,
    reportPath: args.report,
    note: args.note,
    confirmLiveGuard: args.confirmLiveGuard,
  });
  printDrillSummary(result);
  if (!result.pass) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
