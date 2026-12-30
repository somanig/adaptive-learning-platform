import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import { createDatabase, type Database } from '../cloudflare/database';
import { applyTursoMigrations } from './tursoMigrations';

const liveDb = 'adaptive-p6-pilot';
const config = 'wrangler.local.jsonc';
const migrationsDir = 'cloudflare/migrations';
const evidenceFile = 'turso-data-move-evidence.json';

function wrangler(args: string[]): string {
  try {
    return execFileSync('bunx', ['wrangler', ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (error) {
    const e = error as { stderr?: string; stdout?: string };
    process.stderr.write(e.stderr ?? '');
    process.stderr.write(e.stdout ?? '');
    throw new Error(`Read-only D1 step failed: wrangler ${args.join(' ')}`);
  }
}

function queryD1<T>(sql: string): T[] {
  const output = wrangler(['d1', 'execute', liveDb, '--remote', '--json', '--command', sql, '--config', config]);
  const start = output.indexOf('[');
  const payload = JSON.parse(output.slice(start)) as Array<{ results?: T[] }>;
  return payload[0]?.results ?? [];
}

function validIdentifier(name: string): boolean {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name);
}

function quoteIdentifier(name: string): string {
  if (!validIdentifier(name)) throw new Error(`Unsafe identifier: ${name}`);
  return `"${name}"`;
}

function parentsOf(sql: string): string[] {
  return [...new Set([...sql.matchAll(/REFERENCES\s+["'`]?([A-Za-z_][A-Za-z0-9_]*)/gi)].map((m) => m[1]))];
}

function topoSort(tables: { name: string; sql: string }[]): string[] {
  const names = new Set(tables.map((t) => t.name));
  const parentMap = new Map(tables.map((t) => [t.name, parentsOf(t.sql).filter((p) => names.has(p))]));
  const result: string[] = [];
  const done = new Set<string>();
  let changed = true;
  while (result.length < tables.length && changed) {
    changed = false;
    for (const table of tables) {
      if (done.has(table.name)) continue;
      const parents = parentMap.get(table.name) ?? [];
      if (parents.every((p) => done.has(p))) {
        result.push(table.name);
        done.add(table.name);
        changed = true;
      }
    }
  }
  for (const table of tables) if (!done.has(table.name)) result.push(table.name);
  return result;
}

/** Every CREATE TRIGGER statement in the migration files, deduplicated by trigger name. */
function migrationTriggers(migrationsDir: string): { name: string; sql: string }[] {
  const seen = new Map<string, string>();
  for (const file of readdirSync(migrationsDir).filter((name) => name.endsWith('.sql')).sort()) {
    const sql = readFileSync(join(migrationsDir, file), 'utf8');
    for (const match of sql.matchAll(/CREATE\s+TRIGGER[\s\S]*?END;/gi)) {
      const statement = match[0].trim();
      const name = /CREATE\s+TRIGGER(?:\s+IF\s+NOT\s+EXISTS)?\s+[\"'`]?([A-Za-z_][A-Za-z0-9_]*)/i.exec(statement)?.[1];
      if (name) seen.set(name, statement);
    }
  }
  return [...seen.entries()].map(([name, sql]) => ({ name, sql }));
}

async function main(): Promise<void> {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();
  if (!tursoUrl || !tursoToken) throw new Error('TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are required.');
  const allowNonEmpty = process.env.ALLOW_NON_EMPTY_TURSO === 'true';
  const db = createDatabase(createClient({ url: tursoUrl, authToken: tursoToken }));

  const migrationResult = await applyTursoMigrations({ db, migrationsDir });
  console.log('Migrations applied:', migrationResult.applied.length, 'skipped:', migrationResult.skipped.length);

  const d1Tables = queryD1<{ name: string; sql: string }>(
    "SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' AND name <> 'd1_migrations' ORDER BY name",
  );
  if (!d1Tables.length) throw new Error('No tables found in live D1. Stop.');

  const existingTriggers = await db.prepare("SELECT name, sql FROM sqlite_master WHERE type='trigger'").all<{ name: string; sql: string }>();
  for (const trigger of existingTriggers.results) {
    if (!validIdentifier(trigger.name)) throw new Error(`Unsafe trigger name: ${trigger.name}`);
    await db.prepare(`DROP TRIGGER IF EXISTS ${quoteIdentifier(trigger.name)}`).run();
  }
  // Triggers are recreated from the migration files, so a rerun after a partial
  // copy still restores every trigger even when Turso was left without them.
  const migrationList = migrationTriggers(migrationsDir);
  const fromMigrations = new Set(migrationList.map((trigger) => trigger.name));
  const triggers = [...migrationList, ...existingTriggers.results.filter((trigger) => !fromMigrations.has(trigger.name))];

  const tursoTables = new Set(
    (await db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all<{ name: string }>()).results.map((row) => row.name),
  );

  const ordered = topoSort(d1Tables);

  const counts: { table: string; d1: number; tursoBefore: number; tursoAfter: number }[] = [];
  if (!db.exec) throw new Error('Database layer cannot disable foreign keys.');
  await db.exec('PRAGMA foreign_keys = OFF');
  for (const tableName of ordered) {
    if (!validIdentifier(tableName)) throw new Error(`Unsafe table name: ${tableName}`);
    if (!tursoTables.has(tableName)) {
      // Legacy live tables with no migration file (for example enrollment_events).
      const missingCountRow = queryD1<{ n: number }>(`SELECT COUNT(*) AS n FROM ${quoteIdentifier(tableName)}`)[0];
      const missingCount = Number(missingCountRow?.n ?? 0);
      if (missingCount > 0) {
        throw new Error(`Turso has no table ${tableName} but D1 has ${missingCount} rows. Stop.`);
      }
      console.log(`Skipping ${tableName}: not in Turso, 0 rows in D1.`);
      counts.push({ table: tableName, d1: 0, tursoBefore: 0, tursoAfter: 0 });
      continue;
    }
    const tursoCountRow = await db.prepare(`SELECT COUNT(*) AS n FROM ${quoteIdentifier(tableName)}`).first<{ n: number }>();
    const tursoBefore = Number(tursoCountRow?.n ?? 0);
    if (tursoBefore > 0 && !allowNonEmpty) {
      throw new Error(`Turso table ${tableName} already has ${tursoBefore} rows. Run only after Turso is empty, or set ALLOW_NON_EMPTY_TURSO=true with explicit instruction.`);
    }
    if (tursoBefore > 0) {
      console.warn(`WARNING: Turso table ${tableName} already has ${tursoBefore} rows; copying with upserts, no rows will be deleted.`);
    }

    const d1CountRow = queryD1<{ n: number }>(`SELECT COUNT(*) AS n FROM ${quoteIdentifier(tableName)}`)[0];
    const d1Count = Number(d1CountRow?.n ?? 0);

    const columnInfo = await db.prepare(`PRAGMA table_info(${quoteIdentifier(tableName)})`).all<{ name: string }>();
    const columns = columnInfo.results.map((c) => c.name);
    if (!columns.length) throw new Error(`No columns found for ${tableName} in Turso.`);

    const quotedColumns = columns.map(quoteIdentifier).join(', ');
    const placeholders = columns.map(() => '?').join(', ');
    // One statement carries many rows, because one row per round trip is very slow.
    // Keep each statement small enough that the upload stays reliable.
    const rowsPerStatement = Math.max(1, Math.floor(200 / columns.length));
    const insertSqlByCount = new Map<number, string>();
    const insertSqlFor = (count: number): string => {
      let sql = insertSqlByCount.get(count);
      if (!sql) {
        const values = Array.from({ length: count }, () => `(${placeholders})`).join(', ');
        sql = `INSERT OR REPLACE INTO ${quoteIdentifier(tableName)} (${quotedColumns}) VALUES ${values}`;
        insertSqlByCount.set(count, sql);
      }
      return sql;
    };

    const pageSize = 500;
    let offset = 0;
    while (offset < d1Count) {
      const rows = queryD1<Record<string, unknown>>(
        `SELECT * FROM ${quoteIdentifier(tableName)} LIMIT ${pageSize} OFFSET ${offset}`,
      );
      if (!rows.length) break;
      for (let start = 0; start < rows.length; start += rowsPerStatement) {
        const chunk = rows.slice(start, start + rowsPerStatement);
        let lastError: unknown;
        for (let attempt = 1; attempt <= 3; attempt += 1) {
          try {
            const insertStatement = db.prepare(insertSqlFor(chunk.length));
            insertStatement.bind(...chunk.flatMap((row) => columns.map((col) => row[col] ?? null)));
            await insertStatement.run();
            lastError = undefined;
            break;
          } catch (error) {
            lastError = error;
            console.warn(`Retry ${attempt} for ${tableName} rows ${offset + start}:`, error instanceof Error ? error.message : String(error));
            await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
          }
        }
        if (lastError) throw lastError;
      }
      offset += rows.length;
    }

    const afterRow = await db.prepare(`SELECT COUNT(*) AS n FROM ${quoteIdentifier(tableName)}`).first<{ n: number }>();
    const tursoAfter = Number(afterRow?.n ?? 0);
    counts.push({ table: tableName, d1: d1Count, tursoBefore, tursoAfter });
  }
  await db.exec('PRAGMA foreign_keys = ON');
  const fkProblems = await db.prepare('PRAGMA foreign_key_check').all<unknown>();
  if (fkProblems.results.length) {
    throw new Error(`Foreign key check failed: ${JSON.stringify(fkProblems.results)}`);
  }

  for (const trigger of triggers) {
    if (!trigger.sql) continue;
    if (!db.exec) throw new Error('Database layer cannot recreate triggers.');
    await db.exec(trigger.sql);
  }

  console.log('Per-table counts (D1 -> Turso):');
  for (const item of counts) {
    console.log(`${item.table}: ${item.d1} -> ${item.tursoAfter}`);
    if (item.d1 !== item.tursoAfter) {
      throw new Error(`Row count mismatch for ${item.table}: D1=${item.d1}, Turso=${item.tursoAfter}. Stop.`);
    }
  }

  const evidence = {
    started_at: new Date().toISOString(),
    tables: counts.map((item) => ({ table: item.table, rows: item.d1 })),
    migrations_applied: migrationResult.applied,
    migrations_skipped: migrationResult.skipped,
    triggers_recreated: triggers.length,
    finished_at: new Date().toISOString(),
  };
  writeFileSync(evidenceFile, JSON.stringify(evidence, null, 2) + '\n');
  console.log('Data move complete. Evidence written to', evidenceFile);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
