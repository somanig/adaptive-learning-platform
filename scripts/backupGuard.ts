import { createClient } from '@libsql/client';
import { ensureFreshRestorePoint } from '../api/backup/guard';

async function main(): Promise<void> {
  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
  if (!url) throw new Error('TURSO_DATABASE_URL is required.');

  const client = createClient({ url, authToken: authToken || undefined });
  const dbName = databaseNameFromUrl(url);
  const backupClient = {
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
  };

  const result = await ensureFreshRestorePoint({ client: backupClient });
  console.log(JSON.stringify({ ok: true, restorePoint: result.restorePoint }, null, 2));
}

function databaseNameFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.split('.')[0] || 'turso';
  } catch {
    return 'turso';
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
