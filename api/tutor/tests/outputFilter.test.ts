import assert from "node:assert/strict";
import test from "node:test";
import {filterTutorOutput,MAX_OUTPUT_CHARACTERS} from "../outputFilter";
import type {TutorContext} from "../types";
const context:TutorContext={taskVersionId:"task-v1",prompt:"Share 12 counters equally among 3 groups.",hintLevel:1,hintLadder:{},canonicalAnswer:"4",rateLimitKey:"opaque"};
test("accepts concise safe hint",()=>{
 const result=filterTutorOutput("Draw three equal groups first.",context);
 assert.equal(result.accepted,true);
 assert.equal(result.text,"Draw three equal groups first.");
});
test("rejects empty output",()=>{
 assert.equal(filterTutorOutput(" ",context).reason,"empty");
});
test("rejects output beyond 1200 characters",()=>{
 assert.equal(MAX_OUTPUT_CHARACTERS,1200);
 assert.equal(filterTutorOutput("x".repeat(1201),context).reason,"too_long");
});
test("accepts output exactly at 1200 characters",()=>{
 assert.equal(filterTutorOutput("x".repeat(1200),context).accepted,true);
});
test("rejects executable script markup",()=>{
 assert.equal(filterTutorOutput("<script>unsafe()</script>",context).reason,"unsafe_markup");
});
test("rejects iframe and object markup",()=>{
 assert.equal(filterTutorOutput("<iframe></iframe>",context).reason,"unsafe_markup");
 assert.equal(filterTutorOutput("<object></object>",context).reason,"unsafe_markup");
});
test("rejects javascript URL scheme",()=>{
 assert.equal(filterTutorOutput("javascript:alert(1)",context).reason,"unsafe_markup");
});
test("rejects direct answer output",()=>{
 assert.equal(filterTutorOutput("The answer is 4.",context).reason,"answer_leak");
});
test("rejects equivalent fraction answer",()=>{
 assert.equal(filterTutorOutput("Use one half.",{...context,canonicalAnswer:"0.5"}).reason,"answer_leak");
});
test("accepts hint using quantities from question stem",()=>{
 assert.equal(filterTutorOutput("Compare the 12 counters across 3 groups.",context).accepted,true);
});
test("accepts parallel worked solution at L4",()=>{
 assert.equal(filterTutorOutput("A parallel example is 6 × 4 = 24.",{...context,hintLevel:4,canonicalAnswer:"24"}).accepted,true);
});
