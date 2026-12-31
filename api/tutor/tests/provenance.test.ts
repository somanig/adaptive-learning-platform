import assert from "node:assert/strict";
import test from "node:test";
import {createTutorProvenance} from "../provenance";
import type {ProvenanceInput} from "../provenance";
const base:ProvenanceInput={
 requestId:"req-1",correlationId:"corr-1",idempotencyKey:"idem-1",timestampUtc:"2027-01-01T00:00:00.000Z",
 outcome:"delivered",curriculumVersion:"curriculum-v1",taskVersionId:"sample-task",hintLevel:2,
 providerId:"mock_adapter",modelVersion:"mock-v1",fallbackUsed:false,piiRedacted:false,answerLeakBlocked:false,
};
test("delivered provenance preserves prototype schema version and prompt version",()=>{
 const p=createTutorProvenance(base);
 assert.equal(p.schemaVersion,"2.0.0");
 assert.equal(p.promptVersion,"math_hint_v0.2");
 assert.equal(p.status,"DELIVERED");
 assert.equal(p.validationOutcome,"PASS_NO_ANSWER_LEAK");
});
test("provenance carries correlation and idempotency keys",()=>{
 const p=createTutorProvenance(base);
 assert.equal(p.correlationId,"corr-1");
 assert.equal(p.idempotencyKey,"idem-1");
});
test("provenance records PII redaction without storing personal text",()=>{
 const p=createTutorProvenance({...base,piiRedacted:true});
 assert.equal(p.validationOutcome,"PII_REDACTED_PASS");
 assert.equal(JSON.stringify(p).includes("@"),false);
});
test("answer leak provenance records blocked status",()=>{
 const p=createTutorProvenance({...base,outcome:"blocked_answer_leak",answerLeakBlocked:true,fallbackUsed:true});
 assert.equal(p.status,"BLOCKED_ANSWER_LEAK");
 assert.equal(p.validationOutcome,"ANSWER_LEAK_BLOCKED");
});
test("safety provenance records escalation state",()=>{
 const p=createTutorProvenance({...base,outcome:"blocked_safety"});
 assert.equal(p.status,"BLOCKED_SAFETY");
 assert.equal(p.validationOutcome,"SAFETY_DISTRESS_ESCALATED");
});
test("fallback provenance records static fallback outcome",()=>{
 const p=createTutorProvenance({...base,outcome:"fallback",fallbackUsed:true});
 assert.equal(p.status,"FALLBACK_USED");
 assert.equal(p.validationOutcome,"STATIC_FALLBACK");
});
test("provenance preserves optional recommendation identifiers",()=>{
 const p=createTutorProvenance({...base,recommendationId:"rec-sample",recommendationRuleId:"rule-sample"});
 assert.equal(p.recommendationId,"rec-sample");
 assert.equal(p.recommendationRuleId,"rule-sample");
});
test("provenance does not add answer or learner fields",()=>{
 const p=createTutorProvenance(base);
 assert.equal("canonicalAnswer" in p,false);
 assert.equal("learnerName" in p,false);
 assert.equal("email" in p,false);
});
