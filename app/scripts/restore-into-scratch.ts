import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Restores the newest backup into a scratch file. A dry run (the default) only
 * reports what it would do. The working database is never the target.
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.MEDHORA_DB_PATH ?? path.join(path.resolve(here, '..'), 'data', 'medhora.db');
const scratch = process.env.MEDHORA_SCRATCH_DB ?? path.join(path.resolve(here, '..'), 'data', 'scratch-restore.db');
const apply = process.argv.includes('--apply');

if (path.resolve(scratch) === path.resolve(dbPath)) {
  console.error('Refusing to restore over the working database. Set MEDHORA_SCRATCH_DB to a scratch path.');
  process.exit(1);
}

const directory = path.dirname(dbPath);
const base = path.basename(dbPath);
const backups = fs.existsSync(directory)
  ? fs
      .readdirSync(directory)
      .filter((name) => name.startsWith(`${base}.backup-`))
      .sort()
  : [];
const newest = backups[backups.length - 1];

if (!newest) {
  console.log(`no backups found next to ${dbPath}; nothing to drill`);
  process.exit(0);
}

const source = path.join(directory, newest);
console.log(`drill source: ${source}`);
console.log(`drill target: ${scratch}`);
if (!apply) {
  console.log('dry run only. Re-run with --apply to copy the backup into the scratch file.');
  process.exit(0);
}

fs.copyFileSync(source, scratch);
for (const suffix of ['-wal', '-shm']) {
  const sidecar = `${source}${suffix}`;
  const target = `${scratch}${suffix}`;
  if (fs.existsSync(sidecar) && fs.statSync(sidecar).size > 0) {
    fs.copyFileSync(sidecar, target);
  } else if (fs.existsSync(target)) {
    fs.rmSync(target);
  }
}
console.log(`scratch restore complete: ${scratch} (${fs.statSync(scratch).size} bytes)`);
console.log('The working database was not touched.');
