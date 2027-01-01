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

interface StatementSpec {
  sql: string;
  values: unknown[];
}

function toResult<T>(result: ResultSet): DatabaseResult<T> {
  return {
    results: result.rows as unknown as T[],
    meta: { changes: result.rowsAffected, rows_read: result.rows.length, rows_written: result.rowsAffected },
  };
}

export function createDatabase(client: Client): Database {
  const specs = new WeakMap<DatabaseStatement, StatementSpec>();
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
        return toResult<T>(result);
      },
      async run() {
        const result = await client.execute({ sql, args: values as never });
        return { ...toResult(result), results: [] };
      },
    };
    specs.set(statement, { sql, values });
    return statement;
  }
  return {
    prepare,
    async batch(statements: DatabaseStatement[]) {
      if (!statements.length) return [];
      // libsql sends the whole batch in one request and runs it as one transaction,
      // so an error rolls back every earlier statement in the batch.
      const results = await client.batch(
        statements.map((statement) => specs.get(statement) ?? { sql: '', values: [] })
          .map((spec) => ({ sql: spec.sql, args: spec.values as never })),
        'write',
      );
      return results.map((result) => toResult(result));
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
