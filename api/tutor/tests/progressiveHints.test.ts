import assert from "node:assert/strict";
import test from "node:test";
import {selectHintLadderText,fallbackHint} from "../fallbackHints";
import type {HintLevel} from "../types";
const levels:HintLevel[]=[0,1,2,3,4];
test("all five prototype hint levels are represented",()=>{
 const ladder:Partial<Record<HintLevel,string>>={0:"L0",1:"L1",2:"L2",3:"L3",4:"L4"};
 assert.deepEqual(levels.map(level=>selectHintLadderText(ladder,level).text),["L0","L1","L2","L3","L4"]);
});
test("each absent level falls back to its own safe hint",()=>{
 const ladder:Partial<Record<HintLevel,string>>={0:"Only level zero."};
 for(const level of [1,2,3,4] as const){
  const selected=selectHintLadderText(ladder,level);
  assert.equal(selected.text,fallbackHint(level));
  assert.equal(selected.fallbackUsed,true);
 }
});
test("fallback ladder levels remain distinct",()=>{
 const texts=levels.map(level=>fallbackHint(level));
 assert.equal(new Set(texts).size,5);
});
test("hint ladder does not fall forward to a different level",()=>{
 const selected=selectHintLadderText({2:"Strategic step."},3);
 assert.equal(selected.text,fallbackHint(3));
 assert.notEqual(selected.text,"Strategic step.");
});
test("hint ladder does not fall backward to a different level",()=>{
 const selected=selectHintLadderText({3:"Partial scaffold."},2);
 assert.equal(selected.text,fallbackHint(2));
 assert.notEqual(selected.text,"Partial scaffold.");
});
test("fallback levels preserve their instructional progression",()=>{
 assert.match(fallbackHint(0),/Read the question/);
 assert.match(fallbackHint(1),/visual model/);
 assert.match(fallbackHint(2),/plan the single next step/);
 assert.match(fallbackHint(3),/blank box/);
 assert.match(fallbackHint(4),/worked example/);
});
test("authored hint content is trimmed before use",()=>{
 assert.deepEqual(selectHintLadderText({2:"  Try a bar model.  "},2),{text:"Try a bar model.",fallbackUsed:false});
});
test("blank authored content is treated as missing",()=>{
 assert.equal(selectHintLadderText({4:" \n "},4).fallbackUsed,true);
});
