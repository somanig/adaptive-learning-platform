import assert from "node:assert/strict";
import test from "node:test";
import {createTutorService} from "../ask";
import {InMemoryFlagReader,InMemoryTutorStore} from "../memory";
import {MockTutorProvider} from "../mockProvider";
import type {TutorContext} from "../types";
const base:TutorContext={taskVersionId:"sample-task",prompt:"Count equal groups.",hintLevel:1,hintLadder:{1:"Draw groups."},canonicalAnswer:"4",rateLimitKey:"opaque"};
function makeHarness(){
 const provider=new MockTutorProvider();
 const service=createTutorService({flags:new InMemoryFlagReader(true),store:new InMemoryTutorStore(),provider,now:()=>1000});
 return {provider,service};
}
test("blank task version is rejected before provider invocation",async()=>{
 const h=makeHarness();
 assert.equal((await h.service.ask({...base,taskVersionId:" "})).outcome,"refused");
 assert.equal(h.provider.requests.length,0);
});
test("blank prompt is rejected before provider invocation",async()=>{
 const h=makeHarness();
 assert.equal((await h.service.ask({...base,prompt:" "})).outcome,"refused");
 assert.equal(h.provider.requests.length,0);
});
test("oversized prompt is rejected before provider invocation",async()=>{
 const h=makeHarness();
 assert.equal((await h.service.ask({...base,prompt:"x".repeat(4001)})).outcome,"refused");
 assert.equal(h.provider.requests.length,0);
});
test("blank canonical answer is rejected before provider invocation",async()=>{
 const h=makeHarness();
 assert.equal((await h.service.ask({...base,canonicalAnswer:" "})).outcome,"refused");
 assert.equal(h.provider.requests.length,0);
});
test("blank rate limit key is rejected before provider invocation",async()=>{
 const h=makeHarness();
 assert.equal((await h.service.ask({...base,rateLimitKey:" "})).outcome,"refused");
 assert.equal(h.provider.requests.length,0);
});
test("valid context reaches the injected provider",async()=>{
 const h=makeHarness();
 assert.equal((await h.service.ask(base)).outcome,"delivered");
 assert.equal(h.provider.requests.length,1);
});
test("invalid hint level fails closed",async()=>{
 const h=makeHarness();
 assert.equal((await h.service.ask({...base,hintLevel:8 as 1})).outcome,"refused");
 assert.equal(h.provider.requests.length,0);
});
test("provider input validation is not delegated to browser checks",async()=>{
 const h=makeHarness();
 const result=await h.service.ask({...base,prompt:"x".repeat(4001)});
 assert.equal(result.outcome,"refused");
 assert.equal(h.provider.requests.length,0);
});
