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
  decodeValue,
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

// Values arrive as JSON numbers and strings from the dump and as libsql values
// from the restored copy, so both are reduced to one tag before hashing.
function valueTag(value) {
  const decoded = decodeValue(value);
  if (decoded === null || decoded === undefined) return 'null';
  if (typeof decoded === 'bigint') {
    const asNumber = Number(decoded);
    return Number.isSafeInteger(asNumber) ? `num:${asNumber}` : `big:${decoded.toString()}`;
  }
  if (typeof decoded === 'number') return `num:${String(decoded)}`;
  if (decoded instanceof Uint8Array) return `blob:${Buffer.from(decoded).toString('hex')}`;
  if (decoded instanceof ArrayBuffer) {
    return `blob:${Buffer.from(new Uint8Array(decoded)).toString('hex')}`;
  }
  return `text:${String(decoded)}`;
}

/** One-way digest of a single row. Never prints the row itself. */
export function rowDigest(columns, row) {
  const values = Array.from(row, (value) => valueTag(value));
  return sha256Hex(JSON.stringify([columns.map(String), values]));
}

/** Order-independent digest of every row in a table. */
export function fingerprintRows(columns, rows) {
  const digests = Array.from(rows, (row) => rowDigest(columns, row)).sort();
  return sha256Hex(digests.join(','));
}

/** Primary key columns in key order, or an empty list when the table has none. */
export async function tablePrimaryKey(client, table) {
  const info = await client.execute(`PRAGMA table_info(${quoteIdentifier(table)})`);
  return info.rows
    .filter((row) => Number(row.pk) > 0)
    .sort((a, b) => Number(a.pk) - Number(b.pk))
    .map((row) => String(row.name));
}

// First, last and evenly spaced rows. The same row count always yields the same
// sample, so a drill is repeatable.
export function spotSampleIndexes(length, size) {
  if (length <= size) return Array.from({ length }, (_, index) => index);
  if (size <= 1) return [0];
  const indexes = new Set();
  for (let step = 0; step < size; step += 1) {
    indexes.add(Math.round((step * (length - 1)) / (size - 1)));
  }
  return [...indexes].sort((a, b) => a - b);
}

/**
 * Compare every row of the restored copy with the dump: a fingerprint over all
 * rows per table, plus a spot sample of rows looked up by primary key.
 * Reports counts and table names only, never row values.
 */
export async function compareRows(client, dump, { perTable = 5 } = {}) {
  const tables = [];
  const mismatches = [];
  let checked = 0;
  let matched = 0;
  let fingerprinted = 0;

  for (const table of dump.tables || []) {
    const columns = (table.columns || []).map(String);
    const quoted = columns.map(quoteIdentifier).join(', ');
    const dumpRows = table.rows || [];
    const result = await client.execute(`SELECT ${quoted} FROM ${quoteIdentifier(table.name)}`);
    const targetRows = result.rows.map((row) => columns.map((_, index) => row[index] ?? null));
    fingerprinted += targetRows.length;

    const dumpFingerprint = fingerprintRows(columns, dumpRows);
    const targetFingerprint = fingerprintRows(columns, targetRows);
    const fingerprintOk = dumpFingerprint === targetFingerprint;
    if (!fingerprintOk) mismatches.push(`Table ${table.name} rows do not match the dump.`);

    const primaryKey = await tablePrimaryKey(client, table.name);
    let spotChecked = 0;
    let spotMatched = 0;
    if (primaryKey.length) {
      const keyIndexes = primaryKey.map((name) => columns.indexOf(name));
      for (const index of spotSampleIndexes(dumpRows.length, perTable)) {
        const dumpRow = dumpRows[index];
        if (keyIndexes.some((position) => position < 0)) break;
        const args = keyIndexes.map((position) => decodeValue(dumpRow[position]));
        const where = primaryKey.map((name) => `${quoteIdentifier(name)} = ?`).join(' AND ');
        const found = await client.execute({
          sql: `SELECT ${quoted} FROM ${quoteIdentifier(table.name)} WHERE ${where}`,
          args,
        });
        spotChecked += 1;
        const foundRow = found.rows[0];
        if (foundRow && rowDigest(columns, columns.map((_, at) => foundRow[at] ?? null)) === rowDigest(columns, dumpRow)) {
          spotMatched += 1;
        }
      }
      if (spotMatched !== spotChecked) {
        mismatches.push(`Table ${table.name}: ${spotChecked - spotMatched} spot row(s) do not match the dump.`);
      }
    }
    checked += spotChecked;
    matched += spotMatched;
    tables.push({
      name: table.name,
      rows: targetRows.length,
      spotChecked,
      spotMatched,
      fingerprintOk,
      fingerprint: targetFingerprint.slice(0, 12),
    });
  }

  return {
    pass: mismatches.length === 0,
    checked,
    matched,
    fingerprinted,
    tables,
    mismatches,
  };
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
    const rows = await compareRows(client, dump);
    return {
      pass: comparison.pass && rows.pass,
      comparison,
      rows,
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
    if (result.pass) {
      console.log('Restore compare: PASS');
    } else {
      console.log('Restore compare: FAIL');
      for (const item of result.comparison.mismatches) console.log(`- ${item}`);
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
