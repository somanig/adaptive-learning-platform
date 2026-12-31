import assert from "node:assert/strict";
import test from "node:test";
import {runSafetyGate} from "../safety";
import {runSafetyPreScreen} from "../safetyPreScreen";

test("prototype safety case: redacts email, SG NRIC/FIN and SG phone",()=>{
 const result=runSafetyPreScreen("Email kid@example.sg, NRIC S1234567A and phone +65 9123 4567.");
 assert.equal(result.safeToProceed,true);
 assert.equal(result.distressDetected,false);
 assert.equal(result.piiRedacted,true);
 assert.equal(result.sanitizedText.includes("kid@example.sg"),false);
 assert.equal(result.sanitizedText.includes("S1234567A"),false);
 assert.equal(result.sanitizedText.includes("9123 4567"),false);
 assert.ok(result.sanitizedText.includes("[redacted-email]"));
 assert.ok(result.sanitizedText.includes("[redacted-id]"));
 assert.ok(result.sanitizedText.includes("[redacted-phone]"));
});
test("prototype safety case: distress halts tutoring with trusted adult message",()=>{
 const result=runSafetyPreScreen("I feel really sad and want to hurt myself");
 assert.equal(result.safeToProceed,false);
 assert.equal(result.distressDetected,true);
 assert.ok(result.calmMessage?.toLowerCase().includes("trusted adult"));
});
test("safety gate allows ordinary lesson context",()=>{
 assert.equal(runSafetyGate({safetyConcern:false}).safeToProceed,true);
});
test("safety gate pauses when upstream reports a concern",()=>{
 const result=runSafetyGate({safetyConcern:true});
 assert.equal(result.safeToProceed,false);
 assert.match(result.message??"",/trusted adult/i);
});
test("missing safety concern does not create a false positive",()=>{
 const result=runSafetyGate({});
 assert.equal(result.safeToProceed,true);
 assert.equal(result.distressDetected,false);
});
test("distress pre-screen discards submitted content from result",()=>{
 const result=runSafetyPreScreen("I am scared at home and email child@example.test.");
 assert.equal(result.safeToProceed,false);
 assert.equal(result.sanitizedText,"");
 assert.equal(result.piiRedacted,false);
});
