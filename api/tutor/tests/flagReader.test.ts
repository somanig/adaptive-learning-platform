import assert from "node:assert/strict";
import test from "node:test";
import {InMemoryFlagReader} from "../memory";

test("flag reader starts disabled by default",async()=>{
 const flags=new InMemoryFlagReader();
 assert.equal(await flags.isEnabled("tutor.enabled"),false);
});
test("flag reader enables tutor only after explicit test setup",async()=>{
 const flags=new InMemoryFlagReader();
 flags.setEnabled(true);
 assert.equal(await flags.isEnabled("tutor.enabled"),true);
});
test("flag reader can be disabled again",async()=>{
 const flags=new InMemoryFlagReader(true);
 flags.setEnabled(false);
 assert.equal(await flags.isEnabled("tutor.enabled"),false);
});
test("flag reader returns boolean for canonical tutor flag key",async()=>{
 const flags=new InMemoryFlagReader(true);
 const enabled=await flags.isEnabled("tutor.enabled");
 assert.equal(typeof enabled,"boolean");
 assert.equal(enabled,true);
});
