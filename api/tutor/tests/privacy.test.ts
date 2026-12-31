import assert from "node:assert/strict";
import test from "node:test";
import {isValidPromptText,sanitizePromptText} from "../privacy";
import {buildTutorPrompt} from "../prompt";
import type {TutorContext} from "../types";

const context:TutorContext={
 taskVersionId:"sample-task",prompt:"A learner has 12 counters. Contact kid@example.test; phone +65 9123 4567; ID S1234567A.",
 hintLevel:0,hintLadder:{0:"Count the groups carefully."},canonicalAnswer:"4",rateLimitKey:"opaque-rate-key",
};

test("redacts email, national identifier and phone patterns",()=>{
 const result=sanitizePromptText(context.prompt);
 assert.equal(result.redacted,true);
 assert.equal(result.text.includes("kid@example.test"),false);
 assert.equal(result.text.includes("S1234567A"),false);
 assert.equal(result.text.includes("9123 4567"),false);
 assert.ok(result.text.includes("[redacted-email]"));
 assert.ok(result.text.includes("[redacted-id]"));
 assert.ok(result.text.includes("[redacted-phone]"));
});
test("redacts long numeric identifiers",()=>{
 const result=sanitizePromptText("Reference number 123456789012 should not be shared.");
 assert.equal(result.redacted,true);
 assert.equal(result.text.includes("123456789012"),false);
});
test("leaves ordinary lesson numbers intact",()=>{
 const result=sanitizePromptText("Share 12 counters among 3 groups.");
 assert.equal(result.redacted,false);
 assert.equal(result.text,"Share 12 counters among 3 groups.");
});
test("prompt builder sends sanitized learning context",()=>{
 const built=buildTutorPrompt(context,"Count carefully.");
 assert.equal(built.piiRedacted,true);
 assert.equal(built.prompt.user.includes("kid@example.test"),false);
 assert.equal(built.prompt.user.includes("S1234567A"),false);
 assert.equal(built.prompt.user.includes("9123 4567"),false);
 assert.ok(built.prompt.user.includes("A learner has 12 counters."));
});
test("prompt omits answer, caller key and task identifier",()=>{
 const built=buildTutorPrompt(context,"Count carefully.");
 assert.equal(built.prompt.user.includes("canonicalAnswer"),false);
 assert.equal(built.prompt.user.includes("opaque-rate-key"),false);
 assert.equal(built.prompt.user.includes("sample-task"),false);
 assert.equal(built.prompt.user.includes('"4"'),false);
});
test("prompt omits recommendation identifiers",()=>{
 const built=buildTutorPrompt({...context,recommendationId:"rec-sample",recommendationRuleId:"rule-sample"},"Try a model.");
 assert.equal(built.prompt.user.includes("rec-sample"),false);
 assert.equal(built.prompt.user.includes("rule-sample"),false);
});
test("rejects empty and oversized prompt text",()=>{
 assert.equal(isValidPromptText("  "),false);
 assert.equal(isValidPromptText("x".repeat(4001)),false);
 assert.equal(isValidPromptText("Explain equal groups."),true);
});
test("accepts prompt text at exact maximum length",()=>{
 assert.equal(isValidPromptText("x".repeat(4000)),true);
});
test("sanitizes identifying patterns in hint guidance too",()=>{
 const built=buildTutorPrompt({...context,prompt:"Find equal groups."},"Contact helper@example.test.");
 assert.equal(built.piiRedacted,true);
 assert.equal(built.prompt.user.includes("helper@example.test"),false);
});
