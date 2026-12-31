import assert from "node:assert/strict";
import test from "node:test";
import {createTutorService} from "../ask";
import {InMemoryFlagReader,InMemoryTutorStore} from "../memory";
import {MockTutorProvider} from "../mockProvider";
import type {TutorContext} from "../types";
const context:TutorContext={taskVersionId:"sample-task",prompt:"I feel scared at home.",hintLevel:0,hintLadder:{0:"Read carefully."},canonicalAnswer:"4",rateLimitKey:"opaque"};
test("distress text is paused before any provider request",async()=>{
 const provider=new MockTutorProvider();
 const store=new InMemoryTutorStore();
 const service=createTutorService({flags:new InMemoryFlagReader(true),store,provider,now:()=>1000,createId:()=>"safety-1"});
 const result=await service.ask(context);
 assert.equal(result.outcome,"blocked_safety");
 assert.equal(result.provenance.status,"BLOCKED_SAFETY");
 assert.match(result.text,/trusted adult/i);
 assert.equal(provider.requests.length,0);
 assert.equal((await store.readLogs()).length,1);
});
test("safety check runs only after flag is enabled",async()=>{
 const provider=new MockTutorProvider();
 const service=createTutorService({flags:new InMemoryFlagReader(false),store:new InMemoryTutorStore(),provider,now:()=>1000});
 const result=await service.ask(context);
 assert.equal(result.outcome,"refused");
 assert.equal(provider.requests.length,0);
});
test("PII pre-screen occurs before prompt reaches provider",async()=>{
 const provider=new MockTutorProvider((request)=>{
  assert.equal(request.userPayload.includes("learner@example.test"),false);
  assert.equal(request.userPayload.includes("S1234567A"),false);
  return "Try drawing the groups.";
 });
 const service=createTutorService({flags:new InMemoryFlagReader(true),store:new InMemoryTutorStore(),provider,now:()=>1000});
 const result=await service.ask({...context,prompt:"Use 12 counters. learner@example.test and S1234567A."});
 assert.equal(result.outcome,"delivered");
 assert.equal(result.provenance.validationOutcome,"PII_REDACTED_PASS");
});
