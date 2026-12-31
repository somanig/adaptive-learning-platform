import assert from "node:assert/strict";
import test from "node:test";
import {runSafetyPreScreen} from "../safetyPreScreen";

test("distress is detected before any redaction is attempted",()=>{
 const result=runSafetyPreScreen("Please contact me at learner@example.test. I want to die.");
 assert.equal(result.safeToProceed,false);
 assert.equal(result.distressDetected,true);
 assert.equal(result.piiRedacted,false);
 assert.equal(result.sanitizedText,"");
});
test("email is redacted without changing ordinary maths wording",()=>{
 const result=runSafetyPreScreen("Email learner@example.test. Share 12 counters.");
 assert.equal(result.safeToProceed,true);
 assert.equal(result.piiRedacted,true);
 assert.ok(result.sanitizedText.includes("Share 12 counters."));
});
test("identifier is redacted without retaining the identifier",()=>{
 const result=runSafetyPreScreen("Reference S1234567A in the form.");
 assert.equal(result.safeToProceed,true);
 assert.equal(result.sanitizedText.includes("S1234567A"),false);
});
test("phone number is redacted in a prompt",()=>{
 const result=runSafetyPreScreen("My phone is +65 9123 4567.");
 assert.equal(result.safeToProceed,true);
 assert.equal(result.sanitizedText.includes("9123 4567"),false);
});
test("ordinary numerical quantities are not classified as personal data",()=>{
 const result=runSafetyPreScreen("12 counters shared by 3 groups.");
 assert.equal(result.piiRedacted,false);
 assert.equal(result.sanitizedText,"12 counters shared by 3 groups.");
});
