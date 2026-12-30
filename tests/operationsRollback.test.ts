import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { buildRollbackPlan, parseArgs as parseRollbackArgs, selectPreviousVersion } from '../scripts/rollback-cloudflare-worker';
import { buildWithdrawRequest, executeWithdraw, runWithdraw } from '../scripts/withdraw-cloudflare-topic';
import { withdrawTopics } from '../cloudflare/reviewRelease';
import type { D1Database, D1Result, D1Statement } from '../cloudflare/worker';

const deployments = [
  { id: 'dep-1', created_on: '2026-12-29T10:00:00.000Z', versions: [{ version_id: 'version-1', percentage: 100 }],
    annotations: { 'workers/tag': 'commit-' + 'a'.repeat(40), 'workers/message': 'first' } },
  { id: 'dep-2', created_on: '2026-12-30T10:00:00.000Z', versions: [{ version_id: 'version-2', percentage: 100 }],
    annotations: { 'workers/tag': 'commit-' + 'b'.repeat(40), 'workers/message': 'second' } },
];

test('rollback plan selects the previous distinct Worker version and stays dry-run by default', () => {
  const selected = selectPreviousVersion(deployments);
  assert.equal(selected.current.versionId, 'version-2');
  assert.equal(selected.target.versionId, 'version-1');
  assert.equal(selected.target.commit, 'a'.repeat(40));
  const plan = buildRollbackPlan(deployments, { workerName: 'adaptive-p6-pilot', config: 'wrangler.local.jsonc', approvalReference: 'owner-approved' });
  assert.equal(plan.dry_run, true);
  assert.equal(plan.target.versionId, 'version-1');
  assert.deepEqual(plan.command.slice(0, 4), ['bunx', 'wrangler', 'rollback', 'version-1']);
  assert.ok(plan.command.includes('--config'));
  assert.throws(() => selectPreviousVersion([deployments[1]]), /No earlier distinct Worker version/);
  assert.throws(() => buildRollbackPlan(deployments, { workerName: 'adaptive-p6-pilot', config: 'wrangler.local.jsonc', approvalReference: ' ' }), /APPROVAL_REFERENCE/);
  assert.equal(parseRollbackArgs([]).execute, false);
  assert.equal(parseRollbackArgs(['--execute']).execute, true);
});

test('topic withdrawal request targets the admin endpoint, requires a reason, and never sends without a token', async () => {
  const request = buildWithdrawRequest('https://pilot.example', 'topic-a', '  Synthetic reason  ');
  assert.equal(request.url, 'https://pilot.example/api/withdraw-batch');
  assert.equal(request.method, 'POST');
  assert.deepEqual(request.body, { topicIds: ['topic-a'], note: 'Synthetic reason' });
  assert.throws(() => buildWithdrawRequest('http://pilot.example', 'topic-a', 'Reason'), /https/);
  assert.throws(() => buildWithdrawRequest('https://pilot.example', 'bad id', 'Reason'), /Invalid topic/);
  assert.throws(() => buildWithdrawRequest('https://pilot.example', 'topic-a', '   '), /reason/);

  const dryRun = await runWithdraw(['--base-url', 'https://pilot.example', '--topic-id', 'topic-a', '--note', 'Reason'], undefined);
  assert.equal(dryRun.dry_run, true);
  assert.equal(JSON.stringify(dryRun).includes('token'), false);
  await assert.rejects(() => executeWithdraw(request, undefined), /PILOT_ADMIN_TOKEN/);

  let captured: { url: string; init: RequestInit } | undefined;
  const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    captured = { url: String(url), init: init ?? {} };
    return new Response(JSON.stringify({ withdrawn: true, batchId: 'batch-1', withdrawnTopics: ['topic-a'] }), { status: 200 });
  }) as typeof fetch;
  const response = await executeWithdraw(request, 'synthetic-admin-token', fakeFetch);
  assert.equal(response.withdrawn, true);
  assert.equal(captured?.url, request.url);
  assert.equal(captured?.init.method, 'POST');
  assert.equal((captured?.init.headers as Record<string, string>).Authorization, 'Bearer synthetic-admin-token');
  assert.equal(captured?.init.body, JSON.stringify(request.body));

  const failedFetch = (async () => new Response(JSON.stringify({ error: 'Administrator access required.' }), { status: 403 })) as typeof fetch;
  await assert.rejects(() => executeWithdraw(request, 'synthetic-admin-token', failedFetch), /Administrator access required/);
});

test('withdrawing a topic release clears release fields and keeps learner attempts and progress', async () => {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of readdirSync('cloudflare/migrations').filter((name) => name.endsWith('.sql')).sort()) {
    sqlite.exec(readFileSync('cloudflare/migrations/' + file, 'utf8'));
  }
  const db: D1Database = {
    prepare(sql) {
      let values: (string | number | null)[] = [];
      const statement: D1Statement = {
        bind(...next) { values = next as (string | number | null)[]; return statement; },
        async first<T>() { return (sqlite.prepare(sql).get(...values) ?? null) as T | null; },
        async all<T>(): Promise<D1Result<T>> { return { results: sqlite.prepare(sql).all(...values) as T[], meta: { changes: 0, rows_read: 0, rows_written: 0 } }; },
        async run(): Promise<D1Result> {
          const result = sqlite.prepare(sql).run(...values);
          return { results: [], meta: { changes: Number(result.changes), rows_read: 0, rows_written: Number(result.changes) } };
        },
      };
      return statement;
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results: D1Result[] = [];
        for (const statement of statements) results.push(await statement.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    },
  };
  try {
    sqlite.prepare("INSERT INTO users(uid,role,enabled) VALUES('synthetic-admin','admin',1)").run();
    sqlite.prepare("INSERT INTO users(uid,role,enabled) VALUES('synthetic-student','student',1)").run();
    sqlite.prepare(`INSERT INTO topics(id,objective_id,digest,objective_json,question_count,release_digest,published_by,published_at)
      VALUES('synthetic-topic','synthetic-objective','v1','{}',1,'v1','synthetic-admin','2026-12-30T00:00:00.000Z')`).run();
    sqlite.prepare(`INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example)
      VALUES('synthetic-question','synthetic-topic','v1',0,'guided_practice',1,'{}','{}','{}',1,0)`).run();
    sqlite.prepare(`INSERT INTO attempts(id,uid,question_id,topic_id,outcome,score,request_hash,created_at)
      VALUES('synthetic-attempt','synthetic-student','synthetic-question','synthetic-topic','correct',1,'synthetic-hash','2026-12-30T00:01:00.000Z')`).run();
    const result = await withdrawTopics(db, ['synthetic-topic'], 'synthetic-admin', 'Synthetic withdrawal reason.');
    assert.equal(result.ok, true);
    const topic = sqlite.prepare('SELECT release_digest,published_by,published_at FROM topics WHERE id=?').get('synthetic-topic') as { release_digest: string | null; published_by: string | null; published_at: string | null };
    assert.deepEqual({ ...topic }, { release_digest: null, published_by: null, published_at: null });
    assert.equal(Number((sqlite.prepare("SELECT count(*) AS n FROM attempts WHERE uid='synthetic-student'").get() as { n: number }).n), 1);
    assert.equal(Number((sqlite.prepare("SELECT count(*) AS n FROM progress WHERE uid='synthetic-student' AND topic_id='synthetic-topic'").get() as { n: number }).n), 1);
    const audit = sqlite.prepare("SELECT action,actor_uid,note FROM release_audit WHERE topic_id='synthetic-topic'").get() as { action: string; actor_uid: string; note: string };
    assert.deepEqual({ ...audit }, { action: 'withdraw', actor_uid: 'synthetic-admin', note: 'Synthetic withdrawal reason.' });
  } finally { sqlite.close(); }
});
