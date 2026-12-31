// Checked loader entry point. It refuses to run without a database URL, takes no
// arguments, and prints the row counts it wrote. This agent did not run it on
// live Turso. Apply migrations/0001_curriculum.sql with the normal deploy
// migration path first.

import 'dotenv/config';
import { createClient } from '@libsql/client';
import { loadCurriculum } from './loader';
import type { SqlClient, SqlValue } from './ports';
import { createSqlCurriculumStore } from './sqlStore';

function toSqlValue(value: unknown): SqlValue {
  if (value === null || typeof value === 'string' || typeof value === 'number') return value;
  throw new Error('Unsupported SQL value from the database');
}

function createLibsqlClient(url: string, authToken: string | undefined): SqlClient {
  const client = createClient({ url, authToken });
  return {
    async execute(sql: string, params: readonly SqlValue[] = []): Promise<void> {
      await client.execute({ sql, args: [...params] });
    },
    async query(sql: string, params: readonly SqlValue[] = []): Promise<ReadonlyArray<Record<string, SqlValue>>> {
      const result = await client.execute({ sql, args: [...params] });
      return result.rows.map((row) => {
        const record: Record<string, SqlValue> = {};
        result.columns.forEach((column, index) => {
          record[column] = toSqlValue(row[index]);
        });
        return record;
      });
    },
  };
}

async function main(): Promise<void> {
  if (process.argv.length > 2) {
    console.error('This loader takes no arguments. It was not run.');
    process.exitCode = 1;
    return;
  }
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) {
    console.error('TURSO_DATABASE_URL is not set. The loader was not run.');
    process.exitCode = 1;
    return;
  }
  try {
    const store = createSqlCurriculumStore(createLibsqlClient(url, process.env.TURSO_AUTH_TOKEN));
    const report = await loadCurriculum(store);
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    console.error('Curriculum load failed:', error instanceof Error ? error.message : 'unknown error');
    process.exitCode = 1;
  }
}

await main();
