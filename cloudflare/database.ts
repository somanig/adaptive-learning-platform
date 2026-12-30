import { createClient, type Client, type ResultSet } from '@libsql/client';

export interface DatabaseResult<T = Record<string, unknown>> {
  results: T[];
  meta: { changes: number; rows_read: number; rows_written: number };
}

export interface DatabaseStatement {
  bind(...values: unknown[]): DatabaseStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<DatabaseResult<T>>;
  run(): Promise<DatabaseResult>;
}

export interface Database {
  prepare(sql: string): DatabaseStatement;
  batch(statements: DatabaseStatement[]): Promise<DatabaseResult[]>;
  exec?(sql: string): Promise<void>;
}

export function createDatabase(client: Client): Database {
  function prepare(sql: string): DatabaseStatement {
    const values: unknown[] = [];
    const statement: DatabaseStatement = {
      bind(...next: unknown[]) {
        values.splice(0, values.length, ...next);
        return statement;
      },
      async first<T = Record<string, unknown>>() {
        const result = await client.execute({ sql, args: values as never });
        return (result.rows[0] ?? null) as T | null;
      },
      async all<T = Record<string, unknown>>() {
        const result = await client.execute({ sql, args: values as never });
        return {
          results: result.rows as T[],
          meta: { changes: result.rowsAffected, rows_read: result.rows.length, rows_written: result.rowsAffected },
        };
      },
      async run() {
        const result = await client.execute({ sql, args: values as never });
        return {
          results: [],
          meta: { changes: result.rowsAffected, rows_read: 0, rows_written: result.rowsAffected },
        };
      },
    };
    return statement;
  }
  return {
    prepare,
    async batch(statements: DatabaseStatement[]) {
      const results: DatabaseResult[] = [];
      for (const statement of statements) results.push(await statement.run());
      return results;
    },
    async exec(sql: string) {
      await client.executeMultiple(sql);
    },
  };
}

export function databaseFromEnv(env: { TURSO_DATABASE_URL?: string; TURSO_AUTH_TOKEN?: string }): Database {
  const url = env.TURSO_DATABASE_URL?.trim();
  if (!url) throw new Error('TURSO_DATABASE_URL is not configured.');
  const client = createClient({ url, authToken: env.TURSO_AUTH_TOKEN?.trim() || undefined });
  return createDatabase(client);
}
