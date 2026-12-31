import assert from "node:assert/strict";
import test from "node:test";
import {createTutorLogEntry,logTutorExchange} from "../logger";
import {InMemoryTutorStore} from "../memory";
import type {LogMetadata} from "../logger";

const metadata:LogMetadata={
 exchangeId:"exchange-1",at:"2027-01-01T00:00:00.000Z",outcome:"delivered",hintLevel:2,
 providerId:"mock_adapter",modelVersion:"v1",piiRedacted:true,answerLeakBlocked:false,latencyMs:3.6,
};

test("creates a log entry with exchange identity and timestamp",()=>{
 const row=createTutorLogEntry(metadata);
 assert.equal(row.exchangeId,"exchange-1");
 assert.equal(row.at,metadata.at);
});
test("records outcome, hint level and provider version",()=>{
 const row=createTutorLogEntry(metadata);
 assert.equal(row.outcome,"delivered");
 assert.equal(row.hintLevel,2);
 assert.equal(row.providerId,"mock_adapter");
 assert.equal(row.modelVersion,"v1");
});
test("records privacy and answer leak flags",()=>{
 const row=createTutorLogEntry({...metadata,piiRedacted:true,answerLeakBlocked:true});
 assert.equal(row.piiRedacted,true);
 assert.equal(row.answerLeakBlocked,true);
});
test("rounds latency and clamps negative latency",()=>{
 assert.equal(createTutorLogEntry(metadata).latencyMs,4);
 assert.equal(createTutorLogEntry({...metadata,latencyMs:-2}).latencyMs,0);
});
test("does not add prompt, answer or child fields",()=>{
 const row=createTutorLogEntry(metadata);
 for(const field of ["prompt","canonicalAnswer","childName","childId","learnerId","email"])assert.equal(field in row,false);
});
test("logger appends one line for one exchange",async()=>{
 const store=new InMemoryTutorStore();
 await logTutorExchange(store,metadata);
 assert.equal((await store.readLogs()).length,1);
});
test("logger appends one line for each distinct exchange",async()=>{
 const store=new InMemoryTutorStore();
 await logTutorExchange(store,metadata);
 await logTutorExchange(store,{...metadata,exchangeId:"exchange-2"});
 assert.deepEqual((await store.readLogs()).map(row=>row.exchangeId),["exchange-1","exchange-2"]);
});
test("logger creates a fresh metadata object rather than retaining caller object",()=>{
 const row=createTutorLogEntry(metadata);
 assert.notEqual(row,metadata);
});
