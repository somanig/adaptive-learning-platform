// Small SQL boundary for the merge backfill. The real client is Turso
// (@libsql/client); tests use a fake in-memory client.

export type SqlValue = string | number | null;

export interface SqlClient {
  query<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
  run(sql: string, params?: readonly SqlValue[]): Promise<number>;
}
