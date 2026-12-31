import { createClient } from '@libsql/client';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const migrationsDir = join(root, 'migrations');

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

if (!url) {
  console.error('TURSO_DATABASE_URL is not set.');
  process.exit(1);
}

const db = createClient({ url, authToken });

await db.execute(
  'CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT (datetime(\'now\')))'
);

const applied = new Set(
  (await db.execute('SELECT name FROM _migrations')).rows.map((r) => r.name)
);

const files = readdirSync(migrationsDir)
  .filter((f) => f.endsWith('.sql'))
  .sort();

for (const file of files) {
  if (applied.has(file)) {
    console.log(`skip  ${file}`);
    continue;
  }
  const sql = readFileSync(join(migrationsDir, file), 'utf8');
  console.log(`apply ${file}`);
  await db.executeMultiple(sql);
  await db.execute({ sql: 'INSERT INTO _migrations (name) VALUES (?)', args: [file] });
}

db.close();
console.log('Migrations complete.');
