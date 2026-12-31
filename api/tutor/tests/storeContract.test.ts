import assert from "node:assert/strict";
import test from "node:test";
import {InMemoryTutorStore} from "../memory";
import type {TutorLogEntry} from "../types";
const row=(id:string):TutorLogEntry=>({exchangeId:id,at:"2027-01-01T00:00:00.000Z",outcome:"delivered",hintLevel:0,providerId:"mock_adapter",modelVersion:"v1",piiRedacted:false,answerLeakBlocked:false,latencyMs:1});
test("store exposes rate-limit, append-log and read-log contracts",async()=>{
 const store=new InMemoryTutorStore();
 assert.equal(await store.consumeRateLimit("opaque",1,2,100),true);
 await store.appendLog(row("e1"));
 assert.equal((await store.readLogs()).length,1);
});
test("store preserves log order across multiple exchanges",async()=>{
 const store=new InMemoryTutorStore();
 await store.appendLog(row("e1"));
 await store.appendLog(row("e2"));
 await store.appendLog(row("e3"));
 assert.deepEqual((await store.readLogs()).map(item=>item.exchangeId),["e1","e2","e3"]);
});
test("store copies appended entries",async()=>{
 const store=new InMemoryTutorStore();
 const source=row("before");
 await store.appendLog(source);
 source.exchangeId="after";
 assert.equal((await store.readLogs())[0].exchangeId,"before");
});
test("store copies returned entries",async()=>{
 const store=new InMemoryTutorStore();
 await store.appendLog(row("before"));
 const result=await store.readLogs();
 (result[0] as {exchangeId:string}).exchangeId="after";
 assert.equal((await store.readLogs())[0].exchangeId,"before");
});
test("rate limiter does not share buckets between users",async()=>{
 const store=new InMemoryTutorStore();
 assert.equal(await store.consumeRateLimit("opaque-a",100,1,1000),true);
 assert.equal(await store.consumeRateLimit("opaque-b",100,1,1000),true);
});
test("store never logs rate-limit key",async()=>{
 const store=new InMemoryTutorStore();
 await store.consumeRateLimit("private-key",100,1,1000);
 await store.appendLog(row("e1"));
 const serialized=JSON.stringify(await store.readLogs());
 assert.equal(serialized.includes("private-key"),false);
});
