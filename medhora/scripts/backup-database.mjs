// Backup the MEDHORA database to a local dump and manifest.
// Reads TURSO_DATABASE_URL and TURSO_AUTH_TOKEN from the environment.
// Never prints rows, tokens or URLs with secrets.

import { createClient } from '@libsql/client';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const DUMP_FORMAT = 'medhora-db-dump-v1';

export function quoteIdentifier(name) {
  return '"' + String(name).replace(/"/g, '""') + '"';
}

export function timestampForFile(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
}

// Return a safe database name. Never return a URL or a token.
export function databaseNameFromUrl(url, override) {
  if (override) return String(override);
  if (!url) return 'unknown';
  if (/^file:/i.test(url) || !/^[a-z][a-z0-9+.-]*:/i.test(url)) {
    const withoutScheme = url.replace(/^file:/i, '').split('?')[0];
    const base = withoutScheme.split('/').filter(Boolean).pop() || 'local';
    return base.replace(/\.(db|sqlite|sqlite3)$/i, '');
  }
  try {
    const host = new URL(url).hostname;
    const first = host.split('.')[0] || 'unknown';
    // A hosted database host looks like <name>-<org>.<region>.<domain>.
    // Drop the org part so only the database name stays.
    const cut = first.lastIndexOf('-');
    return cut > 0 ? first.slice(0, cut) : first;
  } catch {
    return 'unknown';
  }
}

function encodeValue(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'bigint') return { $type: 'bigint', value: value.toString() };
  if (value instanceof Uint8Array) {
    return { $type: 'base64', value: Buffer.from(value).toString('base64') };
  }
  if (value instanceof ArrayBuffer) {
    return { $type: 'base64', value: Buffer.from(new Uint8Array(value)).toString('base64') };
  }
  if (typeof value === 'number' && !Number.isFinite(value)) return { $type: 'number', value: String(value) };
  return value;
}

export function decodeValue(value) {
  if (value && typeof value === 'object' && !Array.isArray(value) && '$type' in value) {
    if (value.$type === 'bigint') return BigInt(value.value);
    if (value.$type === 'base64') return new Uint8Array(Buffer.from(value.value, 'base64'));
    if (value.$type === 'number') return Number(value.value);
  }
  return value;
}

export function sha256Hex(text) {
  return createHash('sha256').update(text).digest('hex');
}

export async function listTables(client) {
  const result = await client.execute(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  );
  return result.rows.map((row) => String(row.name));
}

export async function readDump(client, { database, now = new Date() } = {}) {
  const schemaResult = await client.execute(
    `SELECT type, name, tbl_name, sql FROM sqlite_master
     WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'
     ORDER BY CASE type
       WHEN 'table' THEN 0 WHEN 'index' THEN 1 WHEN 'trigger' THEN 2 WHEN 'view' THEN 3
       ELSE 4 END, name`,
  );

  const tables = [];
  const otherSchema = [];

  for (const row of schemaResult.rows) {
    const type = String(row.type);
    const name = String(row.name);
    const sql = String(row.sql);
    if (type === 'table') {
      const data = await client.execute(`SELECT * FROM ${quoteIdentifier(name)}`);
      const columns = [...data.columns];
      const rows = data.rows.map((r) => {
        const out = [];
        for (let i = 0; i < columns.length; i += 1) out.push(encodeValue(r[i]));
        return out;
      });
      tables.push({ name, columns, schema: sql, rows });
    } else {
      otherSchema.push({ type, name, sql });
    }
  }

  return {
    format: DUMP_FORMAT,
    version: 1,
    date: now.toISOString(),
    database: database || 'unknown',
    tables,
    otherSchema,
  };
}

/**
 * @param {{ url?: string, authToken?: string, outDir?: string, databaseName?: string, now?: Date }} [options]
 */
export async function dumpDatabase({ url, authToken, outDir, databaseName, now = new Date() } = {}) {
  if (!url) throw new Error('TURSO_DATABASE_URL is not set.');
  if (!outDir) throw new Error('An output folder is required. Pass --out <folder>.');

  const folder = resolve(String(outDir));
  mkdirSync(folder, { recursive: true });

  const dbName = databaseNameFromUrl(url, databaseName);
  const stamp = timestampForFile(now);
  const dumpFile = `${dbName}-${stamp}.dump.json`;
  const manifestFile = `${dbName}-${stamp}.manifest.json`;

  const client = createClient(authToken ? { url, authToken } : { url });
  let dump;
  try {
    dump = await readDump(client, { database: dbName, now });
  } finally {
    client.close();
  }

  if (dump.tables.length === 0) {
    throw new Error('No tables found in the source database. Stop.');
  }

  const dumpText = JSON.stringify(dump);
  const dumpPath = join(folder, dumpFile);
  const manifestPath = join(folder, manifestFile);
  writeFileSync(dumpPath, dumpText, 'utf8');

  const manifest = {
    format: 'medhora-db-manifest-v1',
    date: now.toISOString(),
    sourceDatabase: dbName,
    dumpFile,
    dumpSha256: sha256Hex(dumpText),
    tableCount: dump.tables.length,
    totalRows: dump.tables.reduce((sum, table) => sum + table.rows.length, 0),
    tables: dump.tables.map((table) => ({ name: table.name, rows: table.rows.length })),
  };
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  return { dumpPath, manifestPath, manifest, dump };
}

function parseArgs(argv) {
  const args = { out: undefined, databaseName: undefined };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--out') args.out = argv[++i];
    else if (arg === '--database-name') args.databaseName = argv[++i];
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/backup-database.mjs --out <folder> [--database-name <name>]');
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

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  try {
    const result = await dumpDatabase({
      url,
      authToken,
      outDir: args.out,
      databaseName: args.databaseName,
    });
    const m = result.manifest;
    console.log('Backup done.');
    console.log(`Database: ${m.sourceDatabase}`);
    console.log(`Tables: ${m.tableCount}`);
    console.log(`Total rows: ${m.totalRows}`);
    console.log(`Dump file: ${result.dumpPath}`);
    console.log(`Manifest file: ${result.manifestPath}`);
    console.log(`SHA-256: ${m.dumpSha256}`);
  } catch (error) {
    console.error(`Backup failed: ${sanitize(error?.message ?? error, [url, authToken])}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
