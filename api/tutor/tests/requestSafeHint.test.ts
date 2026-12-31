import assert from "node:assert/strict";
import test from "node:test";
import {requestSafeHint} from "../requestSafeHint";
import {MockTutorProvider} from "../mockProvider";
import {InMemoryFlagReader,InMemoryTutorStore} from "../memory";
import type {TutorContext} from "../types";
const context:TutorContext={taskVersionId:"sample-task",prompt:"Share 12 counters among 3 groups.",hintLevel:0,hintLadder:{0:"Underline the quantity."},canonicalAnswer:"4",rateLimitKey:"opaque"};
test("requestSafeHint defaults to the off flag and refuses",async()=>{
 const result=await requestSafeHint({context,hintLevel:0});
 assert.equal(result.wasBlocked,true);
 assert.equal(result.provenance.status,"FALLBACK_USED");
});
test("requestSafeHint accepts injected enabled flag, store and provider",async()=>{
 const provider=new MockTutorProvider(()=> "Look at the groups.");
 const store=new InMemoryTutorStore();
 const result=await requestSafeHint({context,hintLevel:0,adapter:provider,dependencies:{flags:new InMemoryFlagReader(true),store}});
 assert.equal(result.hintText,"Look at the groups.");
 assert.equal(result.wasBlocked,false);
 assert.equal((await store.readLogs()).length,1);
});
test("requestSafeHint passes requested hint level into provenance",async()=>{
 const result=await requestSafeHint({context,hintLevel:3});
 assert.equal(result.hintLevel,3);
 assert.equal(result.provenance.hintLevel,3);
});
test("requestSafeHint carries curriculum and recommendation metadata",async()=>{
 const result=await requestSafeHint({context,hintLevel:1,curriculumVersion:"sample-curriculum",recommendationId:"sample-rec",recommendationRuleId:"sample-rule"});
 assert.equal(result.provenance.curriculumVersion,"sample-curriculum");
 assert.equal(result.provenance.recommendationId,"sample-rec");
 assert.equal(result.provenance.recommendationRuleId,"sample-rule");
});
test("requestSafeHint with a leaking provider response returns safe fallback",async()=>{
 const result=await requestSafeHint({context,hintLevel:1,adapter:new MockTutorProvider(()=> "The answer is 4."),dependencies:{flags:new InMemoryFlagReader(true),store:new InMemoryTutorStore()}});
 assert.equal(result.wasBlocked,true);
 assert.equal(result.wasFallback,true);
 assert.notEqual(result.hintText,"The answer is 4.");
});
