export type SqlValue = string | number | null;
export type SqlRow = Readonly<Record<string, unknown>>;

export interface SqlQueryResult {
  rows: readonly SqlRow[];
  rowsAffected: number;
}

export interface SqlExecuteResult {
  rowsAffected: number;
}

// One small SQL surface shared by the Turso adapters and the fake test client.
// Every value is passed as a bound parameter; no value is put into the SQL text.
export interface SqlClient {
  query(sql: string, params?: readonly SqlValue[]): Promise<SqlQueryResult>;
  execute(sql: string, params?: readonly SqlValue[]): Promise<SqlExecuteResult>;
}
