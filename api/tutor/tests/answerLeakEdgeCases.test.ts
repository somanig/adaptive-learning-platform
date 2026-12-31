import assert from "node:assert/strict";
import test from "node:test";
import {checkHintForAnswerLeak} from "../leakGuard";

test("blank answer does not trigger a false leak",()=>{
 const result=checkHintForAnswerLeak("Try a drawing.","",1);
 assert.equal(result.verdict,"PASS");
});
test("blank hint does not trigger a false leak",()=>{
 const result=checkHintForAnswerLeak(" ","24",1);
 assert.equal(result.verdict,"PASS");
});
test("unknown canonical answer is not guessed as numeric",()=>{
 const result=checkHintForAnswerLeak("Try a diagram.","blue",1);
 assert.equal(result.verdict,"PASS");
});
test("answer with supported unit is checked as a rational number",()=>{
 const result=checkHintForAnswerLeak("The length is 12 cm.","12 cm",1);
 assert.equal(result.verdict,"BLOCK");
});
test("answer with currency is checked as a rational number",()=>{
 const result=checkHintForAnswerLeak("The price is $12.","12",1);
 assert.equal(result.verdict,"BLOCK");
});
test("a non-answer numeric quantity is allowed",()=>{
 const result=checkHintForAnswerLeak("Try drawing 5 equal groups.","24",1);
 assert.equal(result.verdict,"PASS");
});
test("extra stem numbers are compared after trimming",()=>{
 const result=checkHintForAnswerLeak("There are 4 groups.","4",1,"Draw groups.",[" 4 "]);
 assert.equal(result.verdict,"PASS");
});
test("ratio false positive guard does not allow unrelated numeric answer",()=>{
 const result=checkHintForAnswerLeak("The ratio is 4:6 and the total is 24.","24",1);
 assert.equal(result.verdict,"BLOCK");
});
test("L4 exemption applies before all other leak detection",()=>{
 const result=checkHintForAnswerLeak("The final answer is 4, or 1/2 as a fraction.","4",4);
 assert.equal(result.verdict,"PASS");
});
