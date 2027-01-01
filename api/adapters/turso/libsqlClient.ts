import { createClient, type Client, type InStatement } from '@libsql/client';
import type { SqlClient, SqlExecuteResult, SqlQueryResult, SqlRow, SqlValue } from '../sqlClient';

export interface LibsqlClientConfig {
  url: string;
  authToken?: string;
}

// Wraps a real @libsql/client connection (Turso or a local libSQL file) in the
// small SqlClient surface used by the adapters.
export function createLibsqlClient(config: LibsqlClientConfig): Client {
  return createClient(
    config.authToken
      ? { url: config.url, authToken: config.authToken }
      : { url: config.url },
  );
}

export class LibsqlSqlClient implements SqlClient {
  public constructor(private readonly client: Client) {}

  public async query(sql: string, params: readonly SqlValue[] = []): Promise<SqlQueryResult> {
    const result = await this.client.execute({ sql, args: [...params] });
    return {
      rows: result.rows.map((row) => ({ ...row })),
      rowsAffected: result.rowsAffected,
    };
  }

  public async execute(sql: string, params: readonly SqlValue[] = []): Promise<SqlExecuteResult> {
    const result = await this.client.execute({ sql, args: [...params] });
    return { rowsAffected: result.rowsAffected };
  }
}

export async function applySqlStatements(client: Client, statements: readonly string[]): Promise<void> {
  const batch: InStatement[] = statements.map((sql) => ({ sql }));
  await client.batch(batch, 'write');
}

export type { SqlRow };
