import assert from "node:assert/strict";
import test from "node:test";
import {InMemoryFlagReader,InMemoryTutorStore} from "../memory";
import type {TutorLogEntry} from "../types";
const entry:TutorLogEntry={exchangeId:"exchange-a",at:"2027-01-01T00:00:00.000Z",outcome:"delivered",hintLevel:1,providerId:"mock_adapter",modelVersion:"v1",piiRedacted:false,answerLeakBlocked:false,latencyMs:3};
test("flag reader defaults off",async()=>{
 assert.equal(await new InMemoryFlagReader().isEnabled("tutor.enabled"),false);
});
test("flag reader can be enabled and disabled",async()=>{
 const flags=new InMemoryFlagReader();
 flags.setEnabled(true);
 assert.equal(await flags.isEnabled("tutor.enabled"),true);
 flags.setEnabled(false);
 assert.equal(await flags.isEnabled("tutor.enabled"),false);
});
test("store permits the configured number of calls",async()=>{
 const store=new InMemoryTutorStore();
 assert.equal(await store.consumeRateLimit("key",1000,2,10000),true);
 assert.equal(await store.consumeRateLimit("key",1001,2,10000),true);
 assert.equal(await store.consumeRateLimit("key",1002,2,10000),false);
});
test("store isolates rate buckets by key",async()=>{
 const store=new InMemoryTutorStore();
 assert.equal(await store.consumeRateLimit("a",1000,1,10000),true);
 assert.equal(await store.consumeRateLimit("b",1000,1,10000),true);
});
test("store resets bucket at window expiry",async()=>{
 const store=new InMemoryTutorStore();
 assert.equal(await store.consumeRateLimit("a",1000,1,100),true);
 assert.equal(await store.consumeRateLimit("a",1100,1,100),true);
});
test("store appends and reads metadata logs",async()=>{
 const store=new InMemoryTutorStore();
 await store.appendLog(entry);
 assert.deepEqual(await store.readLogs(),[entry]);
});
test("store copies rows when reading",async()=>{
 const store=new InMemoryTutorStore();
 await store.appendLog(entry);
 const rows=await store.readLogs();
 (rows[0] as {exchangeId:string}).exchangeId="mutated";
 assert.equal((await store.readLogs())[0].exchangeId,"exchange-a");
});
test("store does not add child or answer fields to log rows",async()=>{
 const store=new InMemoryTutorStore();
 await store.appendLog(entry);
 const row=(await store.readLogs())[0];
 assert.equal("childId" in row,false);
 assert.equal("canonicalAnswer" in row,false);
 assert.equal("prompt" in row,false);
});
