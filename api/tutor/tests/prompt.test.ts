import assert from "node:assert/strict";
import test from "node:test";
import {buildProviderRequest,buildTutorPrompt,TUTOR_SYSTEM_PROMPT} from "../prompt";
import type {TutorContext} from "../types";
const base:TutorContext={taskVersionId:"task-v1",prompt:"Find counters in each group.",hintLevel:2,hintLadder:{2:"Draw equal groups."},canonicalAnswer:"4",rateLimitKey:"opaque-key"};
test("system prompt is a calm primary mathematics tutor",()=>{
 assert.match(TUTOR_SYSTEM_PROMPT,/Calm SG Primary Math tutor/i);
});
test("system prompt gives hints before answers",()=>{
 assert.match(TUTOR_SYSTEM_PROMPT,/hints before answers/i);
});
test("system prompt never reveals final answer at L0-L3",()=>{
 assert.match(TUTOR_SYSTEM_PROMPT,/Never reveal final answer in L0-L3/i);
});
test("prompt user payload contains a question and hint level",()=>{
 const payload=JSON.parse(buildTutorPrompt(base,"Draw equal groups.").prompt.user) as Record<string,unknown>;
 assert.equal(payload.question,base.prompt);
 assert.equal(payload.hintLevel,2);
});
test("prompt user payload contains selected hint guidance",()=>{
 const payload=JSON.parse(buildTutorPrompt(base,"Draw equal groups.").prompt.user) as Record<string,unknown>;
 assert.equal(payload.fallbackHint,"Draw equal groups.");
});
test("prompt does not include answer or caller key",()=>{
 const text=buildTutorPrompt(base,"Draw equal groups.").prompt.user;
 assert.equal(text.includes('"4"'),false);
 assert.equal(text.includes("opaque-key"),false);
});
test("provider request uses TutorHintV1 and prototype token timeout limits",()=>{
 const request=buildProviderRequest("corr-1",base,"Draw equal groups.").request;
 assert.equal(request.expectedSchemaId,"TutorHintV1");
 assert.equal(request.maxOutputTokens,200);
 assert.equal(request.timeoutMs,8000);
});
test("provider request retains correlation id",()=>{
 assert.equal(buildProviderRequest("corr-xyz",base,"Draw equal groups.").request.correlationId,"corr-xyz");
});
test("prompt records redaction if question contains an email",()=>{
 const built=buildTutorPrompt({...base,prompt:"Contact sample@example.test."},"Try a model.");
 assert.equal(built.piiRedacted,true);
 assert.equal(built.prompt.user.includes("sample@example.test"),false);
});
test("prompt records redaction if hint contains an email",()=>{
 assert.equal(buildTutorPrompt(base,"Contact sample@example.test.").piiRedacted,true);
});
test("prompt does not contain task or recommendation ids",()=>{
 const built=buildTutorPrompt({...base,recommendationId:"rec-id",recommendationRuleId:"rule-id"},"Try a model.");
 assert.equal(built.prompt.user.includes("task-v1"),false);
 assert.equal(built.prompt.user.includes("rec-id"),false);
 assert.equal(built.prompt.user.includes("rule-id"),false);
});
