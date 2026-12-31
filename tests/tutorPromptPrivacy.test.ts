import assert from 'node:assert/strict';
import test from 'node:test';
import { runSafetyPreScreen } from '../src/lib/aiTutor';

// Synthetic samples only. The prototype tutor must strip contact and identity
// patterns before any prompt text leaves the pre-screen.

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
