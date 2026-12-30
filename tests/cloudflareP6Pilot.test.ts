import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createWorker, type D1Database, type D1Statement, type D1Result } from '../cloudflare/worker';
import { makeP6Item } from '../server/services/p6DraftConversion';
import { getP6ReviewCatalog } from '../server/services/p6CollaborativeReview';

// Exercise the same SQL against SQLite. Cloudflare's local D1 is also checked by the pilot commands.
function database() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('cloudflare/migrations/0001_init.sql','utf8'));
  sqlite.exec(readFileSync('cloudflare/migrations/0003_independent_reviewers.sql','utf8'));
  sqlite.exec(readFileSync('cloudflare/migrations/0004_guardian_children.sql','utf8'));
  sqlite.exec(readFileSync('cloudflare/migrations/0005_guardian_consent.sql','utf8'));
  sqlite.exec(readFileSync('cloudflare/migrations/0006_guardian_deletion.sql','utf8'));
  class Statement implements D1Statement {
    values: (string | number | null)[] = [];
    constructor(readonly sql:string) {}
    bind(...values:unknown[]) { this.values = values as (string | number | null)[]; return this; }
    async first<T>() { return (sqlite.prepare(this.sql).get(...this.values) ?? null) as T|null; }
    async all<T>():Promise<D1Result<T>> { return {results:sqlite.prepare(this.sql).all(...this.values) as T[], meta:{changes:0,rows_read:0,rows_written:0}}; }
    async run():Promise<D1Result> { const r=sqlite.prepare(this.sql).run(...this.values);
      return {results:[],meta:{changes:Number(r.changes),rows_read:0,rows_written:Number(r.changes)}}; }
  }
  const db:D1Database = { prepare:(sql) => new Statement(sql), async batch(statements) {
    sqlite.exec('BEGIN'); try { const results:D1Result[]=[]; for (const s of statements) results.push(await s.run()); sqlite.exec('COMMIT'); return results; }
    catch(e) { sqlite.exec('ROLLBACK'); throw e; }
  }};
  return {db,sqlite};
}

test('Cloudflare pilot enforces independent review, release and idempotent student results', async () => {
  const {db,sqlite} = database();
  try {
    const source = getP6ReviewCatalog().values().next().value!;
    const question=source.questions[1], evaluator=makeP6Item(question,source.objective).evaluator;
    sqlite.prepare('INSERT INTO topics(id,objective_id,digest,objective_json,question_count) VALUES(?,?,?,?,1)')
      .run('topic','objective','v1',JSON.stringify(source.objective));
    sqlite.prepare(`INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example)
      VALUES(?, 'topic','v1',0,'guided_practice',1,?,?,?,1,0)`)
      .run('question',JSON.stringify({questionId:'question',stem:'Synthetic question'}),JSON.stringify({evaluator}),JSON.stringify(question));
    for (const [uid,role] of [['s1','student'],['s2','student'],['r1','reviewer'],['r2','reviewer'],['a','admin']])
      sqlite.prepare('INSERT INTO users(uid,role) VALUES(?,?)').run(uid,role);
    const allowRateLimit = { limit: async () => ({ success: true }) };
    const worker=createWorker(async (token) => token), env={DATABASE: db,FIREBASE_PROJECT_ID:'test',
      API_IP_LIMITER:allowRateLimit,USER_API_LIMITER:allowRateLimit,USER_WRITE_LIMITER:allowRateLimit};
    async function call(path:string, uid:string, body?:object) {
      const response=await worker.fetch(new Request('https://pilot.test/api/'+path,{method:body?'POST':'GET',
        headers:{Authorization:'Bearer '+uid,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);
      return {status:response.status, data:await response.json() as any};
    }
    assert.equal((await call('topics','unknown')).status,403);
    assert.deepEqual((await call('topics','s1')).data.topics,[]);
    assert.equal((await call('next?topic=topic','s1')).data.question,null);
    assert.equal((await call('review/topic?ordinal=0','s1')).status,403);
    assert.equal((await call('release/topic','a',{digest:'v1'})).status,409);
    const queueBefore=await call('review-queue/topic?dimension=curriculum','r1');
    assert.equal(queueBefore.status,200);
    assert.equal(queueBefore.data.nextOrdinal,0);
    assert.equal(queueBefore.data.remaining,1);
    // Each review area requires two distinct reviewers. A second reviewer
    // must be able to add a decision without overwriting the first.
    for (const dimension of ['curriculum','mathematics','hintSafety']) {
      assert.equal((await call('review/topic/question','r1',{dimension,decision:'approve',note:'First independent review',digest:'v1'})).status,200);
      assert.equal((await call('release/topic','a',{digest:'v1'})).status,409);
      assert.equal((await call('review/topic/question','r2',{dimension,decision:'approve',note:'Second independent review',digest:'v1'})).status,200);
    }
    const queueAfter=await call('review-queue/topic?dimension=curriculum','r1');
    assert.equal(queueAfter.data.nextOrdinal,null);
    assert.equal(queueAfter.data.remaining,0);
    const reviewPage=await call('review/topic?ordinal=0','r1');
    assert.equal(reviewPage.status,200);
    assert.equal(reviewPage.data.decisions.length,6);
    assert.equal((await call('release/topic','r1',{digest:'v1'})).status,403);
    assert.equal((await call('release/topic','a',{digest:'v1'})).status,200);
    const delivered=await call('next?topic=topic','s1');
    assert.equal(delivered.data.question.questionId,'question');
    assert.equal(JSON.stringify(delivered.data).includes('canonicalAnswer'),false);
    const answer={questionId:'question',attemptId:'attempt1',answer:evaluator.canonicalAnswer,skipped:false};
    const result=await call('answers','s1',answer); assert.equal(result.status,200); assert.equal(result.data.outcome,'correct');
    assert.equal((await call('answers','s1',answer)).status,200);
    assert.equal((await call('answers','s1',{...answer,skipped:true})).status,409);
    assert.equal((await call('progress','s1')).data.progress[0].attempts,1);
    assert.deepEqual((await call('progress','s2')).data.progress,[]);
    assert.equal((await call('review/topic/question','r1',{dimension:'hintSafety',decision:'changes_requested',note:'Check hint',digest:'v1'})).status,200);
    assert.equal((await call('next?topic=topic','s1')).data.question,null);
    assert.equal((await call('answers','s1',{...answer,attemptId:'attempt2'})).status,404);
    assert.equal((await call('release/topic','a',{digest:'v1'})).status,409);
    assert.ok(Number(sqlite.prepare('SELECT count(*) AS n FROM review_events').get()?.n)>=5);
  } finally { sqlite.close(); }
});


test('D1 reviewer migration preserves existing decisions and adds a second reviewer slot', () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    sqlite.exec(readFileSync('cloudflare/migrations/0001_init.sql','utf8'));
    sqlite.prepare('INSERT INTO topics(id,objective_id,digest,objective_json,question_count) VALUES(?,?,?,?,1)')
      .run('topic','objective','v1','{}');
    sqlite.prepare(`INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example)
      VALUES('question','topic','v1',0,'guided_practice',1,'{}','{}','{}',1,0)`).run();
    sqlite.prepare(`INSERT INTO reviews(question_id,dimension,digest,uid,decision,note,updated_at)
      VALUES('question','curriculum','v1','reviewer-1','approve','Existing approval','2026-12-30T00:00:00.000Z')`).run();
    sqlite.exec(readFileSync('cloudflare/migrations/0003_independent_reviewers.sql','utf8'));
    sqlite.prepare(`INSERT INTO reviews(question_id,dimension,digest,uid,decision,note,updated_at)
      VALUES('question','curriculum','v1','reviewer-2','approve','Independent approval','2026-12-30T00:01:00.000Z')`).run();
    const rows=sqlite.prepare('SELECT uid,decision FROM reviews WHERE question_id=? AND dimension=? ORDER BY uid')
      .all('question','curriculum') as Array<{uid:string;decision:string}>;
    assert.deepEqual(rows.map((row) => ({uid:row.uid,decision:row.decision})),
      [{uid:'reviewer-1',decision:'approve'},{uid:'reviewer-2',decision:'approve'}]);
  } finally { sqlite.close(); }
});


test('Cloudflare pilot applies IP, per-user and write rate limits with retry guidance', async () => {
  const {db,sqlite} = database();
  try {
    sqlite.prepare('INSERT INTO users(uid,role) VALUES(?,?)').run('student-1','student');
    const allow = { limit: async () => ({ success: true }) };
    const blockedIp = { limit: async () => ({ success: false }) };
    const blockedUser = { limit: async () => ({ success: false }) };
    const blockedWrite = { limit: async () => ({ success: false }) };
    const worker = createWorker(async (token) => token);
    async function request(env: any, path: string, uid = 'student-1', method = 'GET') {
      return worker.fetch(new Request('https://pilot.test/api/'+path,{method,
        headers:{Authorization:'Bearer '+uid,'CF-Connecting-IP':'203.0.113.10',
          ...(method === 'POST' ? {'Content-Type':'application/json'} : {})},
        ...(method === 'POST' ? {body:JSON.stringify({questionId:'q',attemptId:'a',answer:'1',skipped:false})} : {})}),env);
    }
    const ipLimited = await request({DATABASE: db,FIREBASE_PROJECT_ID:'test',API_IP_LIMITER:blockedIp,
      USER_API_LIMITER:allow,USER_WRITE_LIMITER:allow},'config');
    assert.equal(ipLimited.status,429);
    assert.equal(ipLimited.headers.get('Retry-After'),'60');

    const userLimited = await request({DATABASE: db,FIREBASE_PROJECT_ID:'test',API_IP_LIMITER:allow,
      USER_API_LIMITER:blockedUser,USER_WRITE_LIMITER:allow},'topics');
    assert.equal(userLimited.status,429);

    const writeLimited = await request({DATABASE: db,FIREBASE_PROJECT_ID:'test',API_IP_LIMITER:allow,
      USER_API_LIMITER:allow,USER_WRITE_LIMITER:blockedWrite},'answers','student-1','POST');
    assert.equal(writeLimited.status,429);
    assert.equal(writeLimited.headers.get('X-Content-Type-Options'),'nosniff');
  } finally { sqlite.close(); }
});
