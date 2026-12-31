import assert from "node:assert/strict";
import test from "node:test";
import {checkHintForAnswerLeak} from "../leakGuard";

const equivalentFractions=[
 ["1/2","0.5"],
 ["2/4","1/2"],
 ["3/4","0.75"],
 ["1/4","25%"],
 ["2/3","2/3"],
 ["4/5","0.8"],
] as const;
for(const [hintFraction,answer] of equivalentFractions){
 test(`blocks fraction ${hintFraction} for canonical answer ${answer}`,()=>{
  const result=checkHintForAnswerLeak(`The shape shows ${hintFraction} shaded.`,answer,2);
  assert.equal(result.verdict,"BLOCK");
  assert.equal(result.leaked,true);
 });
}
test("fraction words half and one half are blocked for decimal answer",()=>{
 assert.equal(checkHintForAnswerLeak("Take one half of the group.","0.5",1).verdict,"BLOCK");
});
test("fraction word quarter is blocked for decimal answer",()=>{
 assert.equal(checkHintForAnswerLeak("A quarter of the shape is shaded.","0.25",1).verdict,"BLOCK");
});
test("fraction words three quarters are blocked for decimal answer",()=>{
 assert.equal(checkHintForAnswerLeak("Three quarters are shaded.","0.75",1).verdict,"BLOCK");
});
test("a fraction in the question stem is exempted from direct fraction check",()=>{
 const result=checkHintForAnswerLeak("Look at 1/2 of the bar.","1/2",1,"Shade 1/2 of the bar.");
 assert.equal(result.verdict,"PASS");
});
test("fraction stem exemption does not exempt a computed equation result",()=>{
 const result=checkHintForAnswerLeak("1/2 + 1/2 = 1.","1",1,"Shade 1/2 of the bar.");
 assert.equal(result.verdict,"BLOCK");
});
test("fraction answer is blocked even if numerator and denominator are separate stem values",()=>{
 const result=checkHintForAnswerLeak("The fraction is 3/4.","3/4",1,"There are 3 red and 4 blue tiles.");
 assert.equal(result.verdict,"BLOCK");
});
