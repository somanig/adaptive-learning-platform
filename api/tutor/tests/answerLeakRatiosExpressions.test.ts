import assert from "node:assert/strict";
import test from "node:test";
import {checkHintForAnswerLeak} from "../leakGuard";

const ratioCases=[
 ["2:3","2:3"],["4:6","2:3"],["8:12","2:3"],["10:15","2:3"],["6:9","2:3"],
] as const;
for(const [hint,answer] of ratioCases){
 test(`blocks equivalent ratio ${hint} for ${answer}`,()=>{
  assert.equal(checkHintForAnswerLeak(`The groups are in ratio ${hint}.`,answer,1).verdict,"BLOCK");
 });
}
test("does not block reversed ratio",()=>{
 assert.equal(checkHintForAnswerLeak("The ratio is 3:2.","2:3",1).verdict,"PASS");
});
const expressionCases=[
 ["2k + 4","2k+4"],
 ["3x - 7","3x-7"],
 ["a + b","a+b"],
 ["5n × 2","5n×2"],
] as const;
for(const [hint,answer] of expressionCases){
 test(`blocks direct expression ${answer}`,()=>{
  assert.equal(checkHintForAnswerLeak(`The expression is ${hint}.`,answer,2).verdict,"BLOCK");
 });
}
test("numeric answer with measurement unit is not treated as algebraic expression",()=>{
 assert.equal(checkHintForAnswerLeak("The side is 12 cm.","12 cm",1).verdict,"BLOCK");
});
test("L4 parallel example bypasses expression and ratio checks",()=>{
 assert.equal(checkHintForAnswerLeak("For another example, 2k + 4.","2k+4",4).verdict,"PASS");
});
