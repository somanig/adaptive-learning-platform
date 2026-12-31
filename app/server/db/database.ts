import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export type SqlValue = string | number | bigint | null | Uint8Array;
export type Row = Record<string, SqlValue>;

/**
 * The one SQL surface the modules use. A Turso adapter only has to satisfy this
 * interface, which keeps the modules free of any SQLite-specific type.
 */
export interface Database {
  exec(sql: string): void;
  all(sql: string, params?: readonly SqlValue[]): Row[];
  get(sql: string, params?: readonly SqlValue[]): Row | null;
  run(sql: string, params?: readonly SqlValue[]): void;
  close(): void;
}

export interface SqliteDatabase extends Database {
  readonly filePath: string;
}

export function openDatabase(filePath: string): SqliteDatabase {
  if (filePath !== ':memory:') {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
  }
  const db = new DatabaseSync(filePath);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA busy_timeout = 5000');
  return {
    filePath,
    exec: (sql: string): void => {
      db.exec(sql);
    },
    // node:sqlite types return unknown[]; every module reads named columns only.
    all: (sql: string, params: readonly SqlValue[] = []): Row[] =>
      db.prepare(sql).all(...(params as SqlValue[])) as Row[],
    get: (sql: string, params: readonly SqlValue[] = []): Row | null => {
      const row = db.prepare(sql).get(...(params as SqlValue[]));
      return (row as Row | undefined) ?? null;
    },
    run: (sql: string, params: readonly SqlValue[] = []): void => {
      db.prepare(sql).run(...(params as SqlValue[]));
    },
    close: (): void => {
      db.close();
    },
  };
}

export function text(value: SqlValue | undefined): string {
  return typeof value === 'string' ? value : '';
}

export function number(value: SqlValue | undefined): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'bigint') return Number(value);
  return 0;
}

export function optionalText(value: SqlValue | undefined): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

export function bool(value: SqlValue | undefined): boolean {
  return number(value) === 1;
}
