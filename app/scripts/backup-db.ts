import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { backupDatabaseFile } from '../server/db/backup';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.MEDHORA_DB_PATH ?? path.join(path.resolve(here, '..'), 'data', 'medhora.db');

try {
  const result = backupDatabaseFile(dbPath, new Date().toISOString());
  console.log(`backup written: ${result.path} (${result.bytes} bytes)`);
  console.log('No rows are printed or exported by this script.');
} catch (error) {
  console.error(`backup failed: ${error instanceof Error ? error.message : 'unknown error'}`);
  process.exitCode = 1;
}
