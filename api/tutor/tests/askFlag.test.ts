import assert from "node:assert/strict";
import test from "node:test";
import {createTutorService} from "../ask";
import {InMemoryTutorStore} from "../memory";
import {MockTutorProvider} from "../mockProvider";
import type {TutorContext} from "../types";
const context:TutorContext={taskVersionId:"sample-task",prompt:"Count the groups.",hintLevel:0,hintLadder:{0:"Count carefully."},canonicalAnswer:"4",rateLimitKey:"opaque"};
test("flag is read on every request, not cached after a true value",async()=>{
 let enabled=true,calls=0;
 const store=new InMemoryTutorStore();
 const provider=new MockTutorProvider();
 const service=createTutorService({flags:{isEnabled:async()=>{calls+=1;return enabled;}},store,provider,now:()=>1000});
 assert.equal((await service.ask(context)).outcome,"delivered");
 enabled=false;
 assert.equal((await service.ask(context)).outcome,"refused");
 assert.equal(calls,2);
 assert.equal(provider.requests.length,1);
 assert.equal((await store.readLogs()).length,2);
});
test("flag off takes precedence over provider availability",async()=>{
 const provider=new MockTutorProvider();
 const service=createTutorService({flags:{isEnabled:async()=>false},store:new InMemoryTutorStore(),provider,now:()=>1000});
 assert.equal((await service.ask(context)).outcome,"refused");
 assert.equal(provider.requests.length,0);
});
test("missing provider is refused after the flag check",async()=>{
 let flagCalls=0;
 const service=createTutorService({flags:{isEnabled:async()=>{flagCalls+=1;return true;}},store:new InMemoryTutorStore(),now:()=>1000});
 assert.equal((await service.ask(context)).outcome,"refused");
 assert.equal(flagCalls,1);
});
