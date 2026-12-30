import { readFileSync } from 'node:fs';
import { getPlatformProxy } from 'wrangler';
import { createWorker, type D1Database, type D1Statement } from '../cloudflare/worker';

// All data is fictional. Remote bindings and persistence are disabled explicitly.
const proxy = await getPlatformProxy<{DB:D1Database}>({ configPath:'wrangler.jsonc', persist:false, remoteBindings:false, envFiles:[] });
const raw=proxy.env.DB;
const totals={rowsRead:0,rowsWritten:0,queries:0,workerRequests:0};
const byOperation:Record<string, typeof totals>={};
let operation='';
function record(result:{meta:{rows_read:number;rows_written:number}}) {
  totals.rowsRead += result.meta.rows_read ?? 0; totals.rowsWritten += result.meta.rows_written ?? 0; totals.queries++;
  const bucket=byOperation[operation]; bucket.rowsRead += result.meta.rows_read ?? 0;
  bucket.rowsWritten += result.meta.rows_written ?? 0; bucket.queries++;
}
function tracked(sql:string, values:unknown[]=[]):D1Statement {
  const statement=raw.prepare(sql).bind(...values);
  return { bind:(...v) => tracked(sql,v), async first<T>() { const result=await statement.all<T>(); record(result); return result.results[0] ?? null; },
    async all<T>() { const result=await statement.all<T>(); record(result); return result; },
    async run() { const result=await statement.run(); record(result); return result; } };
}
const db:D1Database={prepare:(sql)=>tracked(sql), async batch() { throw new Error('Unexpected benchmark batch'); }};
try {
  const lines=readFileSync('cloudflare/migrations/0001_init.sql','utf8').split(/\r?\n/);
  let sql='', trigger=false;
  for (const line of lines) {
    const trimmed=line.trim(); if (!trimmed || trimmed.startsWith('--')) continue;
    if (!sql) trigger=trimmed.startsWith('CREATE TRIGGER');
    sql += line+'\n';
    if (trimmed.endsWith(';') && (!trigger || trimmed === 'END;')) { await raw.prepare(sql).run(); sql=''; }
  }
  await raw.prepare('INSERT INTO topics(id,objective_id,digest,objective_json,question_count,release_digest,published_by) VALUES(?,?,?,?,?,?,?)')
    .bind('synthetic','synthetic','v1','{}',500,'v1','synthetic-admin').run();
  for (let i=0;i<4;i++) await raw.prepare('INSERT INTO users(uid,role) VALUES(?,?)').bind('student'+i,'student').run();
  const evaluator={evaluatorId:'synthetic',evaluatorVersion:'1',evaluatorType:'deterministic_numeric',canonicalAnswer:'2'};
  for (let start=0;start<500;start+=50) {
    const batch=[];
    for (let i=start;i<start+50;i++) batch.push(raw.prepare(`INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example)
      VALUES(?,?,?,?,?,?,?,?,?,1,0)`).bind('q'+i,'synthetic','v1',i,'guided_practice',1,JSON.stringify({questionId:'q'+i}),JSON.stringify({evaluator}),'{}'));
    await raw.batch(batch);
  }
  const allowRateLimit = { limit: async () => ({ success: true }) };
  const worker=createWorker(async token=>token), env={DB:db,FIREBASE_PROJECT_ID:'synthetic',
    API_IP_LIMITER:allowRateLimit,USER_API_LIMITER:allowRateLimit,USER_WRITE_LIMITER:allowRateLimit};
  async function call(path:string, uid:string, body?:object) {
    operation=body ? 'answer' : 'browse';
    byOperation[operation] ??= {rowsRead:0,rowsWritten:0,queries:0,workerRequests:0};
    byOperation[operation].workerRequests++;
    totals.workerRequests++;
    const response=await worker.fetch(new Request('https://local.test/api/'+path,{method:body?'POST':'GET',
      headers:{Authorization:'Bearer '+uid},...(body?{body:JSON.stringify(body)}:{})}),env);
    if (!response.ok) throw new Error(`Request failed ${response.status}: ${await response.text()}`);
    return response.json() as Promise<any>;
  }
  for (let student=0;student<4;student++) {
    let cursor=-1;
    for (let i=0;i<500;i++) {
      const result=await call('next?topic=synthetic&after='+cursor,'student'+student); cursor=result.cursor;
      await call('answers','student'+student,{questionId:result.question.questionId,attemptId:'attempt'+i,answer:'2',skipped:false});
    }
  }
  console.log(JSON.stringify({scenario:'4 students × 500 browsed and answered',...totals,byOperation},null,2));
} finally { await proxy.dispose(); }
