import assert from "node:assert/strict";
import test from "node:test";
import {createTutorService} from "../ask";
import {InMemoryFlagReader,InMemoryTutorStore} from "../memory";
import {MockTutorProvider} from "../mockProvider";
import type {TutorContext} from "../types";
const base:TutorContext={taskVersionId:"sample-task",prompt:"Share 12 counters among 3 groups.",hintLevel:1,hintLadder:{1:"Draw groups."},canonicalAnswer:"4",rateLimitKey:"opaque"};
async function execute(overrides:Partial<TutorContext>={},enabled=true){
 const store=new InMemoryTutorStore();
 const provider=new MockTutorProvider(()=> "Try a bar model.");
 const service=createTutorService({flags:new InMemoryFlagReader(enabled),store,provider,now:()=>1000,createId:()=>"exchange-once"});
 const result=await service.ask({...base,...overrides});
 return {result,logs:await store.readLogs(),provider};
}
test("successful exchange produces exactly one metadata log",async()=>{
 const {result,logs}=await execute();
 assert.equal(result.outcome,"delivered");
 assert.equal(logs.length,1);
});
test("flag refusal produces exactly one metadata log",async()=>{
 const {result,logs}=await execute({},false);
 assert.equal(result.outcome,"refused");
 assert.equal(logs.length,1);
});
test("invalid context produces exactly one metadata log",async()=>{
 const {result,logs}=await execute({prompt:" "});
 assert.equal(result.outcome,"refused");
 assert.equal(logs.length,1);
});
test("answer leak produces exactly one metadata log",async()=>{
 const store=new InMemoryTutorStore();
 const provider=new MockTutorProvider(()=> "The answer is 4.");
 const service=createTutorService({flags:new InMemoryFlagReader(true),store,provider,now:()=>1000,createId:()=>"blocked-once"});
 const result=await service.ask(base);
 const logs=await store.readLogs();
 assert.equal(result.outcome,"blocked_answer_leak");
 assert.equal(logs.length,1);
 assert.equal(logs[0].answerLeakBlocked,true);
});
test("log rows omit task and caller identifiers",async()=>{
 const {logs}=await execute();
 const serialized=JSON.stringify(logs[0]);
 assert.equal(serialized.includes("sample-task"),false);
 assert.equal(serialized.includes("opaque"),false);
 assert.equal(serialized.includes("12 counters"),false);
});
