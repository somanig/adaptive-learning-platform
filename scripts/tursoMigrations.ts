import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import { createDatabase, type Database } from '../cloudflare/database';

export const MIGRATIONS_TABLE = 'schema_migrations';

export function listMigrationFiles(migrationsDir: string): string[] {
  return readdirSync(migrationsDir).filter((file) => file.endsWith('.sql')).sort();
}

export function sha256File(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

export async function ensureMigrationsTable(db: Database): Promise<void> {
  await db.prepare(`CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
    name TEXT PRIMARY KEY,
    checksum TEXT NOT NULL,
    applied_at TEXT NOT NULL
  )`).run();
}

export interface ApplyMigrationsOptions {
  db?: Database;
  url?: string;
  authToken?: string;
  migrationsDir?: string;
}

export interface ApplyMigrationsResult {
  applied: string[];
  skipped: string[];
}

export async function applyTursoMigrations(options: ApplyMigrationsOptions = {}): Promise<ApplyMigrationsResult> {
  const migrationsDir = options.migrationsDir ?? 'cloudflare/migrations';
  const db = options.db ?? createDatabase(createClient({ url: options.url!, authToken: options.authToken }));
  await ensureMigrationsTable(db);
  const rows = await db.prepare(`SELECT name, checksum FROM ${MIGRATIONS_TABLE}`).all<{ name: string; checksum: string }>();
  const appliedChecksums = new Map(rows.results.map((row) => [row.name, row.checksum]));
  const applied: string[] = [];
  const skipped: string[] = [];
  for (const file of listMigrationFiles(migrationsDir)) {
    const path = join(migrationsDir, file);
    const sql = readFileSync(path, 'utf8');
    const checksum = sha256File(path);
    const previous = appliedChecksums.get(file);
    if (previous !== undefined) {
      if (previous !== checksum) {
        throw new Error(`Migration checksum mismatch for ${file}: expected ${previous}, got ${checksum}.`);
      }
      skipped.push(file);
      continue;
    }
    if (!db.exec) throw new Error('This database layer cannot execute migration SQL.');
    await db.exec(sql);
    await db.prepare(`INSERT INTO ${MIGRATIONS_TABLE}(name, checksum, applied_at) VALUES(?,?,?)`)
      .bind(file, checksum, new Date().toISOString()).run();
    applied.push(file);
  }
  return { applied, skipped };
}

async function main(): Promise<void> {
  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
  if (!url) throw new Error('TURSO_DATABASE_URL is required.');
  const db = createDatabase(createClient({ url, authToken }));
  const result = await applyTursoMigrations({ db, migrationsDir: process.argv[2] ?? 'cloudflare/migrations' });
  console.log(JSON.stringify({ applied: result.applied, skipped: result.skipped }, null, 2));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
