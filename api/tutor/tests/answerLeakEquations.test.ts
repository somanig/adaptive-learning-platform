import assert from "node:assert/strict";
import test from "node:test";
import {checkHintForAnswerLeak} from "../leakGuard";

const equations=[
 "6 × 4 = 24",
 "6 * 4 = 24",
 "3 + 5 = 8",
 "10 - 6 = 4",
 "10 − 6 = 4",
 "8 / 2 = 4",
 "8 ÷ 2 = 4",
] as const;

for(const equation of equations){
 test(`blocks computed answer in equation: ${equation}`,()=>{
  const answer=equation.split("=").at(-1)?.trim()??"";
  const result=checkHintForAnswerLeak(`Work out ${equation} to finish.`,answer,2);
  assert.equal(result.verdict,"BLOCK");
  assert.equal(result.leaked,true);
  if(!equation.includes("/")){
   assert.equal(result.reason,"Computed equation result equals the answer.");
  }
 });
}

test("equation result always blocks even if answer value appears in stem",()=>{
 const result=checkHintForAnswerLeak("12 ÷ 3 = 4.","4",0,"There are 4 groups from 12 counters.");
 assert.equal(result.verdict,"BLOCK");
});
test("non-equation numbers do not receive equation result priority",()=>{
 const result=checkHintForAnswerLeak("Try drawing 5 equal groups.","24",1);
 assert.equal(result.verdict,"PASS");
});
test("L4 is exempt from all equation answer checks",()=>{
 const result=checkHintForAnswerLeak("A parallel example is 6 × 4 = 24.","24",4);
 assert.equal(result.verdict,"PASS");
});
