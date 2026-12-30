import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createOperationalWorker, type WorkerContext } from '../cloudflare/operations';
import type { D1Database, D1Result, D1Statement } from '../cloudflare/worker';

// Synthetic fixtures only. No real learner data, answers or review decisions.
const migrationFiles = readdirSync('cloudflare/migrations').filter((file) => file.endsWith('.sql')).sort();

function makeDatabase() {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of migrationFiles) sqlite.exec(readFileSync('cloudflare/migrations/' + file, 'utf8'));
  const db: D1Database = {
    prepare(sql) {
      let values: (string | number | null)[] = [];
      const statement: D1Statement = {
        bind(...next) { values = next as (string | number | null)[]; return statement; },
        async first<T>() { return (sqlite.prepare(sql).get(...values) ?? null) as T | null; },
        async all<T>(): Promise<D1Result<T>> {
          return { results: sqlite.prepare(sql).all(...values) as T[], meta: { changes: 0, rows_read: 0, rows_written: 0 } };
        },
        async run(): Promise<D1Result> {
          const result = sqlite.prepare(sql).run(...values);
          return { results: [], meta: { changes: Number(result.changes), rows_read: 0, rows_written: Number(result.changes) } };
        },
      };
      return statement;
    },
    async batch(statements) {
      const results: D1Result[] = [];
      for (const statement of statements) results.push(await statement.run());
      return results;
    },
  };
  sqlite.prepare("INSERT INTO users(uid,role,enabled) VALUES('synthetic-student','student',1)").run();
  sqlite.prepare(`INSERT INTO topics(id,objective_id,digest,objective_json,question_count,release_digest,published_by,published_at)
    VALUES('synthetic-topic','synthetic-objective','v1','{}',1,'v1','synthetic-admin','2026-12-30T00:00:00.000Z')`).run();
  const evaluator = { evaluatorId: 'synthetic_eval', evaluatorVersion: '1.0.0', evaluatorType: 'deterministic_numeric', canonicalAnswer: '42' };
  sqlite.prepare(`INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example)
    VALUES('synthetic-question','synthetic-topic','v1',0,'guided_practice',1,?,?,?,1,0)`).run(
    JSON.stringify({ questionId: 'synthetic-question', stem: 'Synthetic question', optionsPublic: [], hintsSafe: {}, format: 'numeric' }),
    JSON.stringify({ evaluator, explanation: 'Synthetic explanation' }), JSON.stringify({ prompt: 'Synthetic question' }),
  );
  return { db, sqlite };
}

function harness() {
  const { db, sqlite } = makeDatabase();
  const allow = { limit: async () => ({ success: true }) };
  const env = { DATABASE: db, FIREBASE_PROJECT_ID: 'test', API_IP_LIMITER: allow, USER_API_LIMITER: allow, USER_WRITE_LIMITER: allow };
  const worker = createOperationalWorker(async (token) => token);
  async function call(path: string, options: { uid?: string; body?: object; requestEnv?: typeof env } = {}) {
    const pending: Promise<unknown>[] = [];
    const ctx: WorkerContext = { waitUntil: (promise) => { pending.push(promise); } };
    const response = await worker.fetch(new Request('https://pilot.test/api/' + path, {
      method: options.body ? 'POST' : 'GET',
      headers: {
        ...(options.uid ? { Authorization: 'Bearer ' + options.uid } : {}),
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    }), options.requestEnv ?? env, ctx);
    await Promise.all(pending);
    return { status: response.status, data: await response.json() as any, headers: response.headers };
  }
  return { sqlite, env, call };
}

test('health endpoint is cheap and read-only before any traffic', async () => {
  const { call, sqlite } = harness();
  try {
    const first = await call('health');
    assert.equal(first.status, 200);
    assert.equal(first.data.ok, true);
    assert.equal(first.data.database, 'ok');
    assert.equal(first.headers.get('Cache-Control'), 'no-store');
    assert.equal(first.data.counters.requests, 0);
    assert.equal(first.data.counters.errors, 0);
    assert.equal(first.data.counters.lastAnswerWriteAt, null);
    assert.equal(first.data.counters.lastAnswerWriteAgeSeconds, null);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM ops_daily_counters').get() as { n: number }).n), 0);

    // Health checks never increment request or error counters.
    const second = await call('health');
    assert.equal(second.data.counters.requests, 0);
    assert.equal(Number((sqlite.prepare('SELECT count(*) AS n FROM ops_daily_counters').get() as { n: number }).n), 0);
  } finally { sqlite.close(); }
});

test('API requests, server errors and successful answer writes update the counters', async () => {
  const { call, env, sqlite } = harness();
  try {
    assert.equal((await call('topics', { uid: 'synthetic-student' })).status, 200);
    const afterRequest = await call('health');
    assert.equal(afterRequest.data.counters.requests, 1);
    assert.equal(afterRequest.data.counters.errors, 0);

    assert.equal((await call('missing', { uid: 'synthetic-student' })).status, 404);
    const afterClientError = await call('health');
    assert.equal(afterClientError.data.counters.requests, 2);
    assert.equal(afterClientError.data.counters.errors, 0);

    const answer = await call('answers', {
      uid: 'synthetic-student',
      body: { questionId: 'synthetic-question', attemptId: 'synthetic-attempt-1', answer: '42', skipped: false },
    });
    assert.equal(answer.status, 200);
    assert.equal(answer.data.outcome, 'correct');
    const afterAnswer = await call('health');
    assert.equal(afterAnswer.data.counters.requests, 3);
    assert.equal(afterAnswer.data.counters.errors, 0);
    const saved = sqlite.prepare('SELECT created_at FROM attempts WHERE id=?').get('synthetic-student:synthetic-attempt-1') as { created_at: string };
    assert.equal(afterAnswer.data.counters.lastAnswerWriteAt, saved.created_at);
    assert.ok(Number.isInteger(afterAnswer.data.counters.lastAnswerWriteAgeSeconds));
    assert.ok(afterAnswer.data.counters.lastAnswerWriteAgeSeconds >= 0);

    const allow = { limit: async () => ({ success: true }) };
    const brokenLimiter = { limit: async () => { throw new Error('limiter unavailable'); } };
    assert.equal((await call('topics', {
      uid: 'synthetic-student',
      requestEnv: { ...env, API_IP_LIMITER: brokenLimiter, USER_API_LIMITER: allow, USER_WRITE_LIMITER: allow },
    })).status, 503);
    const afterServerError = await call('health');
    assert.equal(afterServerError.data.counters.requests, 4);
    assert.equal(afterServerError.data.counters.errors, 1);
  } finally { sqlite.close(); }
});

test('health endpoint reports unavailable database without writing counters', async () => {
  const { sqlite } = harness();
  try {
    const worker = createOperationalWorker(async (token) => token);
    const failingDatabase = { prepare: () => { throw new Error('database offline'); }, batch: async () => [] } as unknown as D1Database;
    const allow = { limit: async () => ({ success: true }) };
    const pending: Promise<unknown>[] = [];
    const response = await worker.fetch(new Request('https://pilot.test/api/health'), {
      DATABASE: failingDatabase, API_IP_LIMITER: allow, USER_API_LIMITER: allow, USER_WRITE_LIMITER: allow,
    }, { waitUntil: (promise) => { pending.push(promise); } });
    await Promise.all(pending);
    assert.equal(response.status, 503);
    const body = await response.json() as any;
    assert.equal(body.ok, false);
    assert.equal(body.database, 'unavailable');
    assert.equal(body.counters, undefined);
    assert.equal(pending.length, 0);
  } finally { sqlite.close(); }
});
