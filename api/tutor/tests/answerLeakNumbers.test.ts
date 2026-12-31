import assert from "node:assert/strict";
import test from "node:test";
import {checkHintForAnswerLeak} from "../leakGuard";

const numberCases=[
 ["4","4"],["0.5","0.5"],["24","24"],["100","100"],["12","12"],["0","0"],
] as const;
for(const [hintValue,answer] of numberCases){
 test(`blocks direct numeric answer ${answer}`,()=>{
  const result=checkHintForAnswerLeak(`The result is ${hintValue}.`,answer,1);
  assert.equal(result.verdict,"BLOCK");
  assert.equal(result.leaked,true);
 });
}
const wordCases=[
 ["four","4"],["eight","8"],["twelve","12"],["twenty-four","24"],["thirty five","35"],["ninety-nine","99"],
] as const;
for(const [word,answer] of wordCases){
 test(`blocks number word ${word} for answer ${answer}`,()=>{
  const result=checkHintForAnswerLeak(`There are ${word} altogether.`,answer,2);
  assert.equal(result.verdict,"BLOCK");
 });
}
test("stem numbers are allowed when repeated as question quantities",()=>{
 const result=checkHintForAnswerLeak("Compare 12 counters among 3 groups.","4",1,"Share 12 counters among 3 groups.");
 assert.equal(result.verdict,"PASS");
});
test("answer number not present in stem is still blocked",()=>{
 const result=checkHintForAnswerLeak("There are 4 groups.","4",1,"Share 12 counters among 3 groups.");
 assert.equal(result.verdict,"BLOCK");
});
test("additional allowed stem numbers are honoured",()=>{
 const result=checkHintForAnswerLeak("There are 4 equal groups.","4",1,"Draw groups.",["4"]);
 assert.equal(result.verdict,"PASS");
});
test("number tokens embedded in longer identifiers are not treated as answers",()=>{
 const result=checkHintForAnswerLeak("Use model step 14 to draw groups.","4",1);
 assert.equal(result.verdict,"PASS");
});
