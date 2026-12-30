import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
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

async function main(): Promise<void> {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();
  if (!tursoUrl || !tursoToken) throw new Error('TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are required.');
  const allowNonEmpty = process.env.ALLOW_NON_EMPTY_TURSO === 'true';
  const db = createDatabase(createClient({ url: tursoUrl, authToken: tursoToken }));

  // 1. Full schema in Turso, including 0020.
  const migrationResult = await applyTursoMigrations({ db, migrationsDir });
  console.log('Migrations applied:', migrationResult.applied.length, 'skipped:', migrationResult.skipped.length);

  // 2. Read live D1 schema (read-only SELECT).
  const d1Tables = queryD1<{ name: string; sql: string }>(
    "SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name <> 'd1_migrations' ORDER BY name",
  );
  if (!d1Tables.length) throw new Error('No tables found in live D1. Stop.');

  // 3. Capture and drop triggers before copying data.
  const triggers = await db.prepare("SELECT name, sql FROM sqlite_master WHERE type='trigger'").all<{ name: string; sql: string }>();
  for (const trigger of triggers.results) {
    if (!validIdentifier(trigger.name)) throw new Error(`Unsafe trigger name: ${trigger.name}`);
    await db.prepare(`DROP TRIGGER IF EXISTS ${quoteIdentifier(trigger.name)}`).run();
  }

  // 4. Foreign-key-safe order.
  const ordered = topoSort(d1Tables);

  // 5. Copy each table.
  const counts: { table: string; d1: number; tursoBefore: number; tursoAfter: number }[] = [];
  if (!db.exec) throw new Error('Database layer cannot disable foreign keys.');
  await db.exec('PRAGMA foreign_keys = OFF');
  await db.exec('PRAGMA foreign_keys = OFF');
  for (const tableName of ordered) {
    if (!validIdentifier(tableName)) throw new Error(`Unsafe table name: ${tableName}`);
    const tursoCountRow = await db.prepare(`SELECT COUNT(*) AS n FROM ${quoteIdentifier(tableName)}`).first<{ n: number }>();
    const tursoBefore = Number(tursoCountRow?.n ?? 0);
    if (tursoBefore > 0 && !allowNonEmpty) {
      throw new Error(`Turso table ${tableName} already has ${tursoBefore} rows. Run only after Turso is empty, or set ALLOW_NON_EMPTY_TURSO=true with explicit instruction.`);
    }
    if (tursoBefore > 0) {
      console.warn(`WARNING: Turso table ${tableName} already has ${tursoBefore} rows; copying with upserts, no rows are deleted.`);
    }

    const d1CountRow = queryD1<{ n: number }>(`SELECT COUNT(*) AS n FROM ${quoteIdentifier(tableName)}`)[0];
    const d1Count = Number(d1CountRow?.n ?? 0);

    const columnInfo = await db.prepare(`PRAGMA table_info(${quoteIdentifier(tableName)})`).all<{ name: string }>();
    const columns = columnInfo.results.map((c) => c.name);
    if (!columns.length) throw new Error(`No columns found for ${tableName} in Turso.`);

    const quotedColumns = columns.map(quoteIdentifier).join(', ');
    const placeholders = columns.map(() => '?').join(', ');
    const insertSql = `INSERT OR REPLACE INTO ${quoteIdentifier(tableName)} (${quotedColumns}) VALUES (${placeholders})`;
    const insertStatement = db.prepare(insertSql);

    const pageSize = 500;
    let offset = 0;
    while (offset < d1Count) {
      const rows = queryD1<Record<string, unknown>>(
        `SELECT * FROM ${quoteIdentifier(tableName)} LIMIT ${pageSize} OFFSET ${offset}`,
      );
      if (!rows.length) break;
      for (const row of rows) {
        insertStatement.bind(...columns.map((col) => row[col] ?? null));
        await insertStatement.run();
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

  // 6. Recreate triggers.
  for (const trigger of triggers.results) {
    if (!trigger.sql) continue;
    if (!db.exec) throw new Error('Database layer cannot recreate triggers.');
    await db.exec(trigger.sql);
  }

  // 7. Verify counts.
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
    triggers_recreated: triggers.results.length,
    finished_at: new Date().toISOString(),
  };
  writeFileSync(evidenceFile, JSON.stringify(evidence, null, 2) + '\n');
  console.log('Data move complete. Evidence written to', evidenceFile);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
