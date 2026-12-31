// Recording fake SQL client. It stores every SQL string and its parameters, and
// returns canned rows for query calls.

import type { SqlClient, SqlValue } from '../ports';

export interface RecordedStatement {
  sql: string;
  params: readonly SqlValue[];
}

export class RecordingSqlClient implements SqlClient {
  public readonly statements: RecordedStatement[] = [];
  private readonly queryResults: Array<Record<string, SqlValue>[]> = [];

  public enqueueQueryResult(rows: Record<string, SqlValue>[]): void {
    this.queryResults.push(rows);
  }

  public executed(): RecordedStatement[] {
    return this.statements.filter((statement) => statement.sql.startsWith('INSERT '));
  }

  public async execute(sql: string, params: readonly SqlValue[] = []): Promise<void> {
    this.statements.push({ sql, params });
  }

  public async query(
    sql: string,
    params: readonly SqlValue[] = [],
  ): Promise<ReadonlyArray<Record<string, SqlValue>>> {
    this.statements.push({ sql, params });
    return this.queryResults.shift() ?? [];
  }
}
