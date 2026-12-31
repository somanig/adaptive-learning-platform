import assert from "node:assert/strict";
import test from "node:test";
import {createTutorService} from "../ask";
import {InMemoryFlagReader,InMemoryTutorStore} from "../memory";
import {MockTutorProvider} from "../mockProvider";
import type {TutorContext} from "../types";
const context:TutorContext={taskVersionId:"sample-task",prompt:"Share 12 counters among 3 groups.",hintLevel:1,hintLadder:{1:"Think about equal groups."},canonicalAnswer:"4",rateLimitKey:"opaque"};
test("provider receives the correct schema id",async()=>{
 const provider=new MockTutorProvider((request)=>{assert.equal(request.expectedSchemaId,"TutorHintV1");return "Draw groups.";});
 const service=createTutorService({flags:new InMemoryFlagReader(true),store:new InMemoryTutorStore(),provider});
 await service.ask(context);
 assert.equal(provider.requests.length,1);
});
test("provider receives prototype timeout and output token settings",async()=>{
 const provider=new MockTutorProvider((request)=>{assert.equal(request.timeoutMs,8000);assert.equal(request.maxOutputTokens,200);return "Draw groups.";});
 await createTutorService({flags:new InMemoryFlagReader(true),store:new InMemoryTutorStore(),provider}).ask(context);
 assert.equal(provider.requests.length,1);
});
test("provider request has one correlation id per exchange",async()=>{
 const provider=new MockTutorProvider();
 const result=await createTutorService({flags:new InMemoryFlagReader(true),store:new InMemoryTutorStore(),provider,createId:()=>"corr-expected"}).ask(context);
 assert.equal(provider.requests[0].correlationId,"corr-expected");
 assert.equal(result.provenance.correlationId,"corr-expected");
});
test("provider response metadata is recorded without raw prompt text",async()=>{
 const provider=new MockTutorProvider();
 const store=new InMemoryTutorStore();
 await createTutorService({flags:new InMemoryFlagReader(true),store,provider}).ask(context);
 const row=(await store.readLogs())[0];
 assert.equal(row.providerId,"mock_adapter");
 assert.equal(row.modelVersion,"deterministic-mock-v0.2");
 assert.equal("rawText" in row,false);
});
