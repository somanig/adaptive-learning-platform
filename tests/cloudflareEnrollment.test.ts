import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { decodeJwt } from 'jose';
import { createWorker, type D1Database, type D1Statement, type D1Result } from '../cloudflare/worker';

test('verified enrollment bootstraps once and requires administrator approval', async () => {
  const sqlite=new DatabaseSync(':memory:');
  try {
    for (const file of ['0001_init.sql','0002_enrollment.sql','0003_independent_reviewers.sql','0004_guardian_children.sql','0005_guardian_consent.sql','0006_guardian_deletion.sql'])
      sqlite.exec(readFileSync('cloudflare/migrations/'+file,'utf8'));
    sqlite.prepare('INSERT INTO bootstrap_admin(singleton,email) VALUES(1,?)').run('admin@example.com');
    class Statement implements D1Statement {
      values:(string|number|null)[]=[];
      constructor(readonly sql:string) {}
      bind(...values:unknown[]) { this.values=values as (string|number|null)[]; return this; }
      async first<T>() { return (sqlite.prepare(this.sql).get(...this.values) ?? null) as T|null; }
      async all<T>():Promise<D1Result<T>> { return {results:sqlite.prepare(this.sql).all(...this.values) as T[],meta:{changes:0,rows_read:0,rows_written:0}}; }
      async run():Promise<D1Result> {
        const statement=sqlite.prepare(this.sql);
        if (this.sql.includes('RETURNING')) return {results:statement.all(...this.values),meta:{changes:0,rows_read:0,rows_written:0}};
        const r=statement.run(...this.values);
        return {results:[],meta:{changes:Number(r.changes),rows_read:0,rows_written:Number(r.changes)}};
      }
    }
    const db:D1Database={prepare:(sql)=>new Statement(sql),async batch(statements) {
      sqlite.exec('BEGIN'); try { const results=[]; for (const s of statements) results.push(await s.run()); sqlite.exec('COMMIT'); return results; }
      catch(e) { sqlite.exec('ROLLBACK'); throw e; }
    }};
    // The test verifier substitutes for Firebase signature verification.
    const allowRateLimit = { limit: async () => ({ success: true }) };
    const worker=createWorker(async token=>String(decodeJwt(token).sub));
    const token=(uid:string,email:string,verified=true) =>
      'e30.'+Buffer.from(JSON.stringify({sub:uid,email,email_verified:verified})).toString('base64url')+'.test';
    async function call(path:string, bearer:string, body?:object) {
      const response=await worker.fetch(new Request('https://pilot.test/api/'+path,{
        method:body?'POST':'GET',headers:{Authorization:'Bearer '+bearer},
        ...(body?{body:JSON.stringify(body)}:{})
      }),{DATABASE: db,FIREBASE_PROJECT_ID:'test',API_IP_LIMITER:allowRateLimit,USER_API_LIMITER:allowRateLimit,USER_WRITE_LIMITER:allowRateLimit});
      return {status:response.status,data:await response.json() as any};
    }
    const a=token('admin','admin@example.com'), s=token('student','student@example.com');
    assert.equal((await call('enrollment',token('fake','admin@example.com',false),{})).status,401);
    assert.equal((await call('enrollment',a)).data.canBootstrap,true);
    assert.equal((await call('enrollment',a,{})).data.status,'enrolled');
    assert.equal((await call('me',a)).data.role,'admin');
    assert.equal((await call('enrollment',token('other','admin@example.com'))).data.canBootstrap,false);
    assert.equal((await call('enrollment',s,{role:'admin'})).data.status,'pending');
    assert.equal((await call('me',s)).status,403);
    assert.equal((await call('enrollments',s)).status,403);
    assert.equal((await call('enrollments',a)).data.requests.length,1);
    assert.equal((await call('enrollments/student',a,{decision:'approve',role:'admin'})).status,400);
    assert.equal((await call('enrollments/student',a,{decision:'approve',role:'student'})).status,200);
    assert.equal((await call('me',s)).data.role,'student');
    assert.equal((await call('enrollments/student',a,{decision:'deny',role:'student'})).status,409);
    sqlite.prepare("UPDATE users SET enabled=0 WHERE uid='admin'").run();
    assert.equal((await call('enrollment',token('other','admin@example.com'),{})).data.status,'pending');
    assert.equal((await call('me',a)).status,403);
  } finally { sqlite.close(); }
});
