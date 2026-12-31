import assert from 'node:assert/strict';
import test from 'node:test';
import { studentFacingStateLabel } from '../labels';
test('slp: student-facing progress copy does not expose internal mastery labels', () => {
  assert.equal(studentFacingStateLabel('demonstrated_independently'), 'Great progress');
  assert.notEqual(studentFacingStateLabel('demonstrated_independently'), 'Demonstrated independently');
});
