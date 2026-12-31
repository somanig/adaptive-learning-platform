import assert from "node:assert/strict";
import test from "node:test";
import {createTutorService} from "../ask";
import {InMemoryFlagReader,InMemoryTutorStore} from "../memory";
import {MockTutorProvider} from "../mockProvider";
import type {TutorContext,TutorProviderResponse} from "../types";
const context:TutorContext={taskVersionId:"sample-task",prompt:"Find the number in each group.",hintLevel:1,hintLadder:{1:"Draw groups."},canonicalAnswer:"4",rateLimitKey:"opaque"};
function run(provider:MockTutorProvider){return createTutorService({flags:new InMemoryFlagReader(true),store:new InMemoryTutorStore(),provider,now:()=>1000}).ask(context);}
test("provider rate limit status returns static fallback",async()=>{
 const provider=new MockTutorProvider();
 provider.generate=async()=>({status:"RATE_LIMITED",providerId:"mock_adapter",modelVersion:"v1",latencyMs:0});
 const result=await run(provider);
 assert.equal(result.outcome,"fallback");
 assert.equal(result.fallback,true);
});
test("provider schema invalid status returns static fallback",async()=>{
 const provider=new MockTutorProvider();
 provider.generate=async()=>({status:"SCHEMA_INVALID",providerId:"mock_adapter",modelVersion:"v1",latencyMs:0});
 const result=await run(provider);
 assert.equal(result.outcome,"fallback");
});
test("provider error status returns static fallback",async()=>{
 const provider=new MockTutorProvider();
 provider.generate=async()=>({status:"PROVIDER_ERROR",providerId:"mock_adapter",modelVersion:"v1",latencyMs:0});
 const result=await run(provider);
 assert.equal(result.outcome,"fallback");
});
test("malformed provider response fails safely",async()=>{
 const provider=new MockTutorProvider();
 provider.generate=async()=>({status:"OK",providerId:"",modelVersion:"",latencyMs:-1} as TutorProviderResponse);
 const result=await run(provider);
 assert.equal(result.outcome,"provider_error");
 assert.equal(result.fallback,true);
});
test("cancelled provider response returns fallback rather than raw error",async()=>{
 const provider=new MockTutorProvider();
 provider.generate=async()=>({status:"CANCELLED",providerId:"mock_adapter",modelVersion:"v1",latencyMs:0});
 const result=await run(provider);
 assert.equal(result.outcome,"fallback");
 assert.equal(result.text.includes("CANCELLED"),false);
});
