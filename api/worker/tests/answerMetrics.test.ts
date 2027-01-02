import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import type { SqlClient } from '../../adapters/sqlClient';
import { readSuccessfulAnswers } from '../answerMetrics';

const NOW = new Date('2027-03-01T00:00:00.000Z');

function sqlReturning(rows: readonly Readonly<Record<string, unknown>>[]): SqlClient {
  return {
    async query(): Promise<{ rows: readonly Readonly<Record<string, unknown>>[]; rowsAffected: number }> {
      return { rows, rowsAffected: 0 };
    },
    async execute(): Promise<{ rowsAffected: number }> {
      return { rowsAffected: 0 };
    },
  };
}

test('the answer counter queries the live MEDHORA table for the 24-hour window', async () => {
  let seenSql = '';
  let seenParams: readonly (string | number | null)[] = [];
  const sql: SqlClient = {
    async query(query: string, params?: readonly (string | number | null)[]) {
      seenSql = query;
      seenParams = params ?? [];
      return { rows: [{ successful_answers: 7 }], rowsAffected: 0 };
    },
    async execute() {
      return { rowsAffected: 0 };
    },
  };
  const count = await readSuccessfulAnswers(sql, NOW);
  assert.equal(count, 7);
  assert.match(seenSql, /practice_attempts/);
  assert.match(seenSql, /outcome = 'correct'/);
  assert.match(seenSql, /datetime\(\?\)/);
  assert.deepEqual(seenParams, ['2027-02-28T00:00:00.000Z', NOW.toISOString()]);
});

test('a missing or negative count fails closed', async () => {
  await assert.rejects(() => readSuccessfulAnswers(sqlReturning([]), NOW), /returned no row/);
  await assert.rejects(
    () => readSuccessfulAnswers(sqlReturning([{ successful_answers: -1 }]), NOW),
    /negative/,
  );
  await assert.rejects(
    () => readSuccessfulAnswers(sqlReturning([{ successful_answers: 'seven' }]), NOW),
    /Expected an integer/,
  );
});

test('the query counts SQLite datetime text inside the closed window', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(`CREATE TABLE practice_attempts (
      id TEXT PRIMARY KEY,
      outcome TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);
    const insert = db.prepare(
      "INSERT INTO practice_attempts(id, outcome, created_at) VALUES(?, ?, datetime('now', ?))",
    );
    insert.run('synthetic-old', 'correct', '-25 hours');
    insert.run('synthetic-recent', 'correct', '-1 hour');
    insert.run('synthetic-future', 'correct', '+1 hour');
    insert.run('synthetic-wrong', 'incorrect', '-1 hour');
    const sql: SqlClient = {
      async query(query: string, params?: readonly (string | number | null)[]) {
        const rows = db.prepare(query).all(...(params ?? [])) as readonly Readonly<Record<string, unknown>>[];
        return { rows, rowsAffected: 0 };
      },
      async execute() {
        return { rowsAffected: 0 };
      },
    };
    assert.equal(await readSuccessfulAnswers(sql, new Date()), 1);
  } finally {
    db.close();
  }
});
