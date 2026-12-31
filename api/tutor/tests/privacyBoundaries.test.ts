import assert from "node:assert/strict";
import test from "node:test";
import {isValidPromptText,sanitizePromptText} from "../privacy";

const cases=[
 ["SG identity","S1234567A","[redacted-id]"],
 ["T identity","T1234567B","[redacted-id]"],
 ["F identity","F1234567C","[redacted-id]"],
 ["G identity","G1234567D","[redacted-id]"],
 ["M identity","M1234567E","[redacted-id]"],
 ["mobile phone","91234567","[redacted-phone]"],
 ["landline-style number","61234567","[redacted-phone]"],
 ["alternate mobile number","81234567","[redacted-phone]"],
 ["international format","+65 9123 4567","[redacted-phone]"],
 ["email address","learner+sample@school.example","[redacted-email]"],
] as const;
for(const [label,input,replacement] of cases){
 test(`redacts ${label} consistently`,()=>{
  const result=sanitizePromptText(`Lesson question. ${input}. Keep 12 counters intact.`);
  assert.equal(result.redacted,true);
  assert.equal(result.text.includes(input),false);
  assert.ok(result.text.includes(replacement));
  assert.ok(result.text.includes("12 counters"));
 });
}
test("prompt size guard rejects text one character above limit",()=>{
 assert.equal(isValidPromptText("x".repeat(4001)),false);
});
test("prompt size guard accepts exactly the maximum",()=>{
 assert.equal(isValidPromptText("x".repeat(4000)),true);
});
test("prompt size guard rejects whitespace-only input",()=>{
 assert.equal(isValidPromptText(" \n \t "),false);
});
