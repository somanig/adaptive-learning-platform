import assert from 'node:assert/strict';
import test from 'node:test';
import { runSafetyPreScreen } from '../safety';

// Ported from tests/tutorPromptPrivacy.test.ts and the safety cases in
// tests/runVerification.ts. Synthetic samples only.

test('tutor prompt pre-screen redacts synthetic email, ID and phone patterns', () => {
  const result = runSafetyPreScreen(
    'My email is test@example.invalid, my ID is S1234567A and my phone is 91234567.',
  );
  assert.equal(result.safeToProceed, true);
  assert.equal(result.piiRedacted, true);
  assert.ok(!result.sanitizedText.includes('test@example.invalid'));
  assert.ok(!result.sanitizedText.includes('S1234567A'));
  assert.ok(!result.sanitizedText.includes('91234567'));
  assert.ok(result.sanitizedText.includes('[redacted-email]'));
  assert.ok(result.sanitizedText.includes('[redacted-id]'));
  assert.ok(result.sanitizedText.includes('[redacted-phone]'));
});

test('tutor prompt pre-screen stops on a distress phrase and returns a calm message', () => {
  const result = runSafetyPreScreen('I feel scared at home and want to die.');
  assert.equal(result.safeToProceed, false);
  assert.equal(result.distressDetected, true);
  assert.equal(result.sanitizedText, '');
  assert.ok(result.calmMessage && result.calmMessage.length > 0);
});

test('safety: redacts email, SG NRIC/FIN and an SG phone number with a country code', () => {
  const res = runSafetyPreScreen(
    'Email me at kid@example.sg, my NRIC is S1234567A and phone is +65 9123 4567.',
  );
  assert.equal(res.safeToProceed, true);
  assert.equal(res.distressDetected, false);
  assert.equal(res.piiRedacted, true);
  assert.equal(res.sanitizedText.includes('kid@example.sg'), false);
  assert.equal(res.sanitizedText.includes('S1234567A'), false);
  assert.equal(res.sanitizedText.includes('9123 4567'), false);
  assert.ok(res.sanitizedText.includes('[redacted-email]'));
  assert.ok(res.sanitizedText.includes('[redacted-id]'));
  assert.ok(res.sanitizedText.includes('[redacted-phone]'));
});

test('safety: distress phrasing halts tutoring with a calm trusted-adult message', () => {
  const res = runSafetyPreScreen('I feel really sad and want to hurt myself');
  assert.equal(res.safeToProceed, false);
  assert.equal(res.distressDetected, true);
  assert.ok(res.calmMessage && res.calmMessage.toLowerCase().includes('trusted adult'));
});

test('safety: plain maths text passes with no redaction', () => {
  const res = runSafetyPreScreen('How do I add 12 and 3?');
  assert.equal(res.safeToProceed, true);
  assert.equal(res.piiRedacted, false);
  assert.equal(res.distressDetected, false);
  assert.equal(res.sanitizedText, 'How do I add 12 and 3?');
});
