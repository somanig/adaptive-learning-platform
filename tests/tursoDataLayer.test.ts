import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import { createDatabase, databaseFromEnv } from '../cloudflare/database';
import { applyTursoMigrations } from '../scripts/tursoMigrations';

function localDbPath(): string {
  return join(mkdtempSync(join(tmpdir(), 'turso-')), 'test.db');
}

describe('Turso data layer', () => {
  test('prepare/bind/first/all/run and batch work on a local file database', async () => {
    const db = createDatabase(createClient({ url: `file:${localDbPath()}` }));
    await db.prepare('CREATE TABLE t (id INTEGER PRIMARY KEY, value TEXT)').run();
    await db.prepare('INSERT INTO t (value) VALUES (?)').bind('a').run();
    await db.prepare('INSERT INTO t (value) VALUES (?)').bind('b').run();
    const first = await db.prepare('SELECT value FROM t ORDER BY id').bind().first<{ value: string }>();
    assert.equal(first?.value, 'a');
    const all = await db.prepare('SELECT value FROM t ORDER BY id').bind().all<{ value: string }>();
    assert.deepEqual(all.results.map((r) => r.value), ['a', 'b']);
    const batch = await db.batch([
      db.prepare('INSERT INTO t (value) VALUES (?)').bind('c'),
      db.prepare('INSERT INTO t (value) VALUES (?)').bind('d'),
    ]);
    assert.equal(batch.length, 2);
    const count = await db.prepare('SELECT count(*) AS n FROM t').first<{ n: number }>();
    assert.equal(count?.n, 4);
  });

  test('databaseFromEnv requires TURSO_DATABASE_URL', () => {
    assert.throws(() => databaseFromEnv({}), /TURSO_DATABASE_URL is not configured\./);
  });
});

describe('Turso migration runner', () => {
  test('applies 0020 and creates ops_daily_counters', async () => {
    const path = localDbPath();
    const db = createDatabase(createClient({ url: `file:${path}` }));
    const result = await applyTursoMigrations({ db, migrationsDir: 'cloudflare/migrations' });
    assert.ok(result.applied.length > 0);
    const row = await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='ops_daily_counters'")
      .first<{ name: string }>();
    assert.equal(row?.name, 'ops_daily_counters');
    const second = await applyTursoMigrations({ db, migrationsDir: 'cloudflare/migrations' });
    assert.equal(second.applied.length, 0);
  });
});

describe('Worker health check', () => {
  test('health endpoint returns ok against a local libsql database', async () => {
    const db = createDatabase(createClient({ url: `file:${localDbPath()}` }));
    await applyTursoMigrations({ db, migrationsDir: 'cloudflare/migrations' });
    await db.prepare('PRAGMA foreign_keys = OFF').run();
    await db.prepare("INSERT INTO attempts(id,uid,question_id,topic_id,outcome,score,request_hash,created_at) VALUES('a','u','q','t','correct',1,'h','2026-12-30T00:00:00.000Z')").run();
    const { createOperationalWorker } = await import('../cloudflare/operations');
    const worker = createOperationalWorker(async () => 'uid');
    const env = {
      DATABASE: db,
      TURSO_DATABASE_URL: 'file:unused',
      API_IP_LIMITER: { limit: async () => ({ success: true }) },
      USER_API_LIMITER: { limit: async () => ({ success: true }) },
      USER_WRITE_LIMITER: { limit: async () => ({ success: true }) },
    } as any;
    const response = await worker.fetch(new Request('http://localhost/api/health'), env);
    assert.equal(response.status, 200);
    const body = await response.json() as { ok: boolean; database: string };
    assert.equal(body.ok, true);
    assert.equal(body.database, 'ok');
  });
});
