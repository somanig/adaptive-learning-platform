import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { MigrationFile } from './ports';

/** Reads ordered SQL files from the standard migration folders. */
export function discoverMigrationFiles(root: string = process.cwd()): MigrationFile[] {
  const files: MigrationFile[] = [];
  const roots = [
    join(root, 'medhora', 'migrations'),
    // api/*/migrations
  ];
  // Collect api/*/migrations without importing a glob library.
  const apiDir = join(root, 'api');
  try {
    for (const entry of readdirSync(apiDir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        roots.push(join(apiDir, entry.name, 'migrations'));
      }
    }
  } catch {
    // No api folder: keep the other roots.
  }

  for (const dir of roots) {
    let names: string[] = [];
    try {
      names = readdirSync(dir).filter((name) => name.endsWith('.sql')).sort();
    } catch {
      continue;
    }
    for (const name of names) {
      const path = join(dir, name);
      const relative = path.startsWith(root) ? path.slice(root.length + 1) : path;
      files.push({ name: relative, sql: readFileSync(path, 'utf8') });
    }
  }
  files.sort((a, b) => a.name.localeCompare(b.name));
  return files;
}
