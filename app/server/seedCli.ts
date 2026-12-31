import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { backupDatabaseFile } from './db/backup';
import { openDatabase } from './db/database';
import { applyMigrations } from './db/migrations';
import { seedDemoData } from './seed';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.MEDHORA_DB_PATH ?? path.join(path.resolve(here, '..'), 'data', 'medhora.db');

const db = openDatabase(dbPath);
const migration = applyMigrations(db, {
  dbPath,
  backup: (target) => backupDatabaseFile(target, new Date().toISOString()).path,
});
console.log(`database: ${dbPath}`);
console.log(`migrations applied: ${migration.applied.length === 0 ? 'none (already up to date)' : migration.applied.join(', ')}`);

const result = seedDemoData({ db, clock: (): Date => new Date() });
console.log(result.seeded ? 'demo data seeded (synthetic only)' : 'demo data already present; nothing changed');
db.close();
