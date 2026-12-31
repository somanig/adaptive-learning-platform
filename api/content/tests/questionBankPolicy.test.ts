import assert from 'node:assert/strict';
import test from 'node:test';
import { getStaticFallbackPublicRecords, isQuestionEligibleForStudentDelivery } from '../lib/questionBankPolicy';

test('static fallback returns the original public student-safe question records', () => {
  const records = getStaticFallbackPublicRecords();
  assert.ok(records.length > 0);
  assert.ok(records.every((record) => record.isActive && record.publicationStatus === 'published'));
});

test('eligibility policy rejects inactive and quarantined records', () => {
  const published = getStaticFallbackPublicRecords()[0];
  assert.ok(published);
  assert.equal(isQuestionEligibleForStudentDelivery(published), true);
  assert.equal(isQuestionEligibleForStudentDelivery({ ...published, isActive: false }), false);
  assert.equal(
    isQuestionEligibleForStudentDelivery({ ...published, quarantineStatus: 'quarantined_hint_leak' }),
    false,
  );
});
