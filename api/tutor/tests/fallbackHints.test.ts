import assert from "node:assert/strict";
import test from "node:test";
import {fallbackHint,SAFE_FALLBACK_HINTS,selectHintLadderText} from "../fallbackHints";
import type {HintLevel} from "../types";

const levels:HintLevel[]=[0,1,2,3,4];

test("prototype static fallback exists at each of the five levels",()=>{
 assert.equal(Object.keys(SAFE_FALLBACK_HINTS).length,5);
 for(const level of levels)assert.ok(fallbackHint(level).length>20);
});
test("L0 fallback directs attention to the quantity being asked for",()=>{
 assert.match(fallbackHint(0),/underline the key quantity/i);
});
test("L1 fallback points to visual model and equal parts",()=>{
 assert.match(fallbackHint(1),/visual model/i);
 assert.match(fallbackHint(1),/equal parts/i);
});
test("L2 fallback asks learner to plan a step before calculating",()=>{
 assert.match(fallbackHint(2),/single next step/i);
});
test("L3 fallback scaffolds the unknown with a blank box",()=>{
 assert.match(fallbackHint(3),/blank box/i);
});
test("L4 fallback refers to a parallel worked example",()=>{
 assert.match(fallbackHint(4),/worked example/i);
});
test("progressive selection uses authored hint at each level",()=>{
 const ladder:Partial<Record<HintLevel,string>>={0:"Focus",1:"Concept",2:"Strategy",3:"Scaffold",4:"Parallel"};
 for(const level of levels)assert.deepEqual(selectHintLadderText(ladder,level),{text:ladder[level],fallbackUsed:false});
});
test("missing level falls back to the matching static level",()=>{
 const selected=selectHintLadderText({0:"Focus"},3);
 assert.equal(selected.text,fallbackHint(3));
 assert.equal(selected.fallbackUsed,true);
});
test("blank authored hint is treated as missing",()=>{
 const selected=selectHintLadderText({2:"  "},2);
 assert.equal(selected.text,fallbackHint(2));
 assert.equal(selected.fallbackUsed,true);
});
test("authored ladder content is trimmed before provider use",()=>{
 assert.deepEqual(selectHintLadderText({1:"  use a diagram  "},1),{text:"use a diagram",fallbackUsed:false});
});
test("levels do not fall forward or backward to a different authored hint",()=>{
 assert.equal(selectHintLadderText({2:"Strategic step."},3).text,fallbackHint(3));
 assert.equal(selectHintLadderText({3:"Partial scaffold."},2).text,fallbackHint(2));
});
test("all static fallback levels remain distinct",()=>{
 assert.equal(new Set(levels.map(level=>fallbackHint(level))).size,5);
});
