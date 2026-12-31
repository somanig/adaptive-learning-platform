import { createClient } from '@libsql/client';
import { discoverMigrationFiles } from '../api/backup/discovery';
import { runMigrations } from '../api/backup/runner';

interface CliArgs {
  dryRun: boolean;
  apply: boolean;
}

function parseArgs(argv: readonly string[]): CliArgs {
  const args: CliArgs = { dryRun: true, apply: false };
  for (const arg of argv) {
    if (arg === '--apply') {
      args.apply = true;
      args.dryRun = false;
    } else if (arg === '--dry-run') {
      args.dryRun = true;
      args.apply = false;
    }
  }
  return args;
}

async function main(argv: readonly string[]): Promise<void> {
  const args = parseArgs(argv);
  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
  if (!url) throw new Error('TURSO_DATABASE_URL is required.');

  const client = createClient({ url, authToken: authToken || undefined });
  const dbName = databaseNameFromUrl(url);
  const sqlClient = {
    async createRestorePoint() {
      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      await client.execute({
        sql: 'CREATE TABLE IF NOT EXISTS restore_points (id TEXT PRIMARY KEY, database_name TEXT NOT NULL, created_at TEXT NOT NULL)',
        args: [],
      });
      await client.execute({
        sql: 'INSERT INTO restore_points (id, database_name, created_at) VALUES (?, ?, ?)',
        args: [id, dbName, createdAt],
      });
      return { id, databaseName: dbName, createdAt };
    },
    async ensureMigrationsTable() {
      await client.execute({
        sql: `CREATE TABLE IF NOT EXISTS schema_migrations (
          database_name TEXT NOT NULL,
          restore_point_id TEXT NOT NULL,
          recorded_at TEXT NOT NULL,
          migrations_applied TEXT NOT NULL
        )`,
        args: [],
      });
    },
    async listAppliedMigrations() {
      try {
        const result = await client.execute('SELECT migrations_applied FROM schema_migrations');
        const names: string[] = [];
        for (const row of result.rows) {
          const value = row.migrations_applied ?? row[0];
          if (typeof value === 'string') names.push(...value.split(',').map((item) => item.trim()).filter(Boolean));
        }
        return names;
      } catch {
        return [];
      }
    },
    async applyMigration(_name: string, sql: string) {
      await client.executeMultiple(sql);
    },
    async recordRestorePoint(record: { databaseName: string; restorePointId: string; recordedAt: string; migrationsApplied: readonly string[] }) {
      await client.execute({
        sql: 'INSERT INTO schema_migrations (database_name, restore_point_id, recorded_at, migrations_applied) VALUES (?, ?, ?, ?)',
        args: [record.databaseName, record.restorePointId, record.recordedAt, record.migrationsApplied.join(',')],
      });
    },
  };

  const files = discoverMigrationFiles(process.cwd());
  const report = await runMigrations({
    client: sqlClient as never,
    files,
    databaseName: dbName,
    dryRun: args.dryRun,
  });
  console.log(JSON.stringify(report, null, 2));
}

function databaseNameFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.split('.')[0] || 'turso';
  } catch {
    return 'turso';
  }
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
