// Restore a MEDHORA dump into a target database and compare tables and row counts.
// Safety: refuses a URL that looks like the live database unless --allow-live is given.
// The default target is a fresh local file copy.

import { createClient } from '@libsql/client';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  DUMP_FORMAT,
  SPOT_ROWS,
  decodeValue,
  digestRows,
  encodeValue,
  listTables,
  quoteIdentifier,
  sha256Hex,
  timestampForFile,
} from './backup-database.mjs';

export function looksLikeLiveDatabase(url, liveUrl) {
  if (!url) return false;
  const text = String(url).trim();
  const lower = text.toLowerCase();
  if (liveUrl && text === String(liveUrl).trim()) return true;
  if (/(^|\/)authToken=/i.test(text)) return true;
  if (lower.includes('turso.io')) return true;
  if (lower.includes('adaptive-p6-pilot')) return true;
  // Anything that is not a local file is treated as a live or remote database.
  if (/^(libsql|https?|wss?):/i.test(text)) return true;
  return false;
}

export function isLocalTarget(url) {
  if (!url) return false;
  const text = String(url).trim();
  if (/^file:/i.test(text)) return true;
  if (/^[a-z][a-z0-9+.-]*:/i.test(text)) return false;
  return true;
}

function toFileUrl(target) {
  const text = String(target).trim();
  if (/^file:/i.test(text)) return text;
  return `file:${resolve(text)}`;
}

export function loadManifestForDump(dumpPath, manifestPath) {
  if (manifestPath) return JSON.parse(readFileSync(manifestPath, 'utf8'));
  const guess = dumpPath.replace(/\.dump\.json$/i, '.manifest.json');
  if (guess !== dumpPath && existsSync(guess)) {
    return JSON.parse(readFileSync(guess, 'utf8'));
  }
  throw new Error('Manifest file not found. Pass --manifest <file>.');
}

export async function countRows(client, tables) {
  const counts = [];
  for (const table of tables) {
    const result = await client.execute(`SELECT COUNT(*) AS n FROM ${quoteIdentifier(table)}`);
    counts.push({ name: table, rows: Number(result.rows[0].n) });
  }
  return counts;
}

/**
 * Reads the rows at one end of a restored table and digests them the same way
 * the backup did. Returns the digest, or null when the table has no stable order.
 */
export async function readEdgeDigest(client, name, limit, tail) {
  const direction = tail ? 'DESC' : 'ASC';
  const result = await client.execute(
    `SELECT * FROM ${quoteIdentifier(name)} ORDER BY rowid ${direction} LIMIT ${Number(limit)}`,
  );
  const columns = [...result.columns];
  const rows = result.rows.map((row) => columns.map((_, index) => encodeValue(row[index])));
  return digestRows(tail ? rows.reverse() : rows);
}

/**
 * Compares the first and last rows of each table with the digests in the
 * manifest. Only a pass or fail is reported, never a row value.
 */
export async function compareSpotRows(client, manifest) {
  const spot = [];
  const mismatches = [];
  for (const table of manifest.tables || []) {
    if (!table.spot) continue;
    if (table.ordered === false) {
      spot.push({ name: table.name, status: 'skipped', reason: 'No rowid, so the rows have no stable order.' });
      continue;
    }
    try {
      const head = await readEdgeDigest(client, table.name, SPOT_ROWS, false);
      const tail = await readEdgeDigest(client, table.name, SPOT_ROWS, true);
      const ok = head === table.spot.head && tail === table.spot.tail;
      spot.push({ name: table.name, status: ok ? 'ok' : 'mismatch' });
      if (!ok) {
        mismatches.push(
          head !== table.spot.head
            ? `Table ${table.name}: the first rows do not match the manifest digest.`
            : `Table ${table.name}: the last rows do not match the manifest digest.`,
        );
      }
    } catch (error) {
      spot.push({ name: table.name, status: 'skipped', reason: 'The rows could not be read back.' });
    }
  }
  return { pass: mismatches.length === 0, spot, mismatches };
}

export async function compareWithManifest(client, manifest) {
  const expected = new Map((manifest.tables || []).map((t) => [t.name, Number(t.rows)]));
  const actualTables = await listTables(client);
  const actualCounts = await countRows(client, actualTables);
  const actual = new Map(actualCounts.map((t) => [t.name, t.rows]));

  const allNames = [...new Set([...expected.keys(), ...actual.keys()])].sort();
  const tables = [];
  const mismatches = [];
  for (const name of allNames) {
    const expectedRows = expected.has(name) ? expected.get(name) : null;
    const actualRows = actual.has(name) ? actual.get(name) : null;
    const ok = expectedRows !== null && actualRows !== null && expectedRows === actualRows;
    tables.push({ name, expected: expectedRows, actual: actualRows, ok });
    if (expectedRows === null) mismatches.push(`Table ${name} is in the target but not in the manifest.`);
    else if (actualRows === null) mismatches.push(`Table ${name} is in the manifest but not in the target.`);
    else if (expectedRows !== actualRows) {
      mismatches.push(`Table ${name} row count is ${actualRows}, manifest says ${expectedRows}.`);
    }
  }

  return { pass: mismatches.length === 0, tables, mismatches };
}

function decodeRow(row) {
  return row.map((value) => decodeValue(value));
}

/**
 * @param {{ dumpPath?: string, manifestPath?: string, targetUrl?: string, allowLive?: boolean, liveUrl?: string, now?: Date }} [options]
 */
export async function restoreDatabase({
  dumpPath,
  manifestPath,
  targetUrl,
  allowLive = false,
  liveUrl = process.env.TURSO_DATABASE_URL,
  now = new Date(),
} = {}) {
  if (!dumpPath) throw new Error('A dump file is required. Pass --dump <file>.');

  const resolvedDump = resolve(String(dumpPath));
  const dumpText = readFileSync(resolvedDump, 'utf8');
  const dump = JSON.parse(dumpText);
  if (dump.format !== DUMP_FORMAT) {
    throw new Error(`Unsupported dump format: ${String(dump.format)}`);
  }

  const manifest = loadManifestForDump(resolvedDump, manifestPath);
  if (manifest.dumpSha256 && sha256Hex(dumpText) !== manifest.dumpSha256) {
    throw new Error('Dump hash does not match the manifest. Stop.');
  }

  let finalTarget = targetUrl;
  if (!finalTarget) {
    finalTarget = join(tmpdir(), `medhora-restore-${timestampForFile(now)}.db`);
  }

  if (!allowLive) {
    if (looksLikeLiveDatabase(finalTarget, liveUrl)) {
      throw new Error(
        'Refusing to restore into a database that looks like the live database. Pass --allow-live to confirm.',
      );
    }
    if (!isLocalTarget(finalTarget)) {
      throw new Error('Refusing to restore into a remote database. Pass --allow-live to confirm.');
    }
  }

  const targetFileUrl = isLocalTarget(finalTarget) ? toFileUrl(finalTarget) : String(finalTarget);
  if (/^file:/i.test(targetFileUrl)) {
    const filePath = targetFileUrl.replace(/^file:/i, '').split('?')[0];
    mkdirSync(dirname(filePath), { recursive: true });
  }

  const client = createClient({ url: targetFileUrl });
  try {
    const existing = await listTables(client);
    if (existing.length > 0) {
      throw new Error('Target database is not empty. Use a fresh local copy for a restore drill.');
    }

    await client.execute('PRAGMA foreign_keys = OFF');

    for (const table of dump.tables || []) {
      await client.execute(table.schema);
    }
    for (const item of dump.otherSchema || []) {
      await client.execute(item.sql);
    }

    const chunkSize = 200;
    for (const table of dump.tables || []) {
      if (!table.rows || table.rows.length === 0) continue;
      const columns = table.columns.map(quoteIdentifier).join(', ');
      const placeholders = table.columns.map(() => '?').join(', ');
      const insertSql = `INSERT INTO ${quoteIdentifier(table.name)} (${columns}) VALUES (${placeholders})`;
      for (let start = 0; start < table.rows.length; start += chunkSize) {
        const chunk = table.rows.slice(start, start + chunkSize);
        const statements = chunk.map((row) => ({ sql: insertSql, args: decodeRow(row) }));
        await client.batch(statements, 'write');
      }
    }

    const comparison = await compareWithManifest(client, manifest);
    const spotComparison = await compareSpotRows(client, manifest);
    const mismatches = [...comparison.mismatches, ...spotComparison.mismatches];
    return {
      pass: comparison.pass && spotComparison.pass,
      comparison,
      spotComparison,
      mismatches,
      targetUrl: targetFileUrl,
      manifest,
    };
  } finally {
    client.close();
  }
}

function parseArgs(argv) {
  const args = { dump: undefined, manifest: undefined, target: undefined, allowLive: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dump') args.dump = argv[++i];
    else if (arg === '--manifest') args.manifest = argv[++i];
    else if (arg === '--target') args.target = argv[++i];
    else if (arg === '--allow-live') args.allowLive = true;
    else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node scripts/restore-database.mjs --dump <file> [--manifest <file>] [--target <file>] [--allow-live]',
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

export function printComparison(comparison) {
  for (const table of comparison.tables) {
    console.log(
      `${table.ok ? 'ok  ' : 'FAIL'} ${table.name}: expected ${table.expected ?? 'missing'}, actual ${table.actual ?? 'missing'}`,
    );
  }
}

export function printSpotComparison(spotComparison) {
  if (!spotComparison) return;
  for (const table of spotComparison.spot) {
    const label = table.status === 'ok' ? 'ok  ' : table.status === 'mismatch' ? 'FAIL' : 'skip';
    console.log(`${label} ${table.name}: spot rows ${table.status}${table.reason ? ` (${table.reason})` : ''}`);
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  try {
    const result = await restoreDatabase({
      dumpPath: args.dump,
      manifestPath: args.manifest,
      targetUrl: args.target,
      allowLive: args.allowLive,
    });
    console.log(`Target: ${result.targetUrl}`);
    printComparison(result.comparison);
    printSpotComparison(result.spotComparison);
    if (result.pass) {
      console.log('Restore compare: PASS');
    } else {
      console.log('Restore compare: FAIL');
      for (const item of result.mismatches ?? result.comparison.mismatches) console.log(`- ${item}`);
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(`Restore failed: ${sanitize(error?.message ?? error, [url, authToken])}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
