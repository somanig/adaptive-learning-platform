import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { requireAdmin, requireGuardian, requireRole } from '../roleGuard';

describe('identity role guards', () => {
  it('accepts the three known roles only when allowed', () => {
    assert.deepEqual(requireRole('student', ['student']), { ok: true, role: 'student' });
    assert.deepEqual(requireRole('guardian', ['guardian']), { ok: true, role: 'guardian' });
    assert.deepEqual(requireAdmin('admin'), { ok: true, role: 'admin' });
  });
  it('refuses missing and unknown roles rather than promoting them', () => {
    assert.equal(requireRole(undefined, ['admin']).ok, false);
    assert.equal(requireRole(null, ['admin']).ok, false);
    assert.equal(requireRole('owner', ['admin']).ok, false);
    assert.equal(requireAdmin('reviewer').ok, false);
  });
  it('refuses a known role that is not allowed', () => {
    assert.equal(requireGuardian('student').ok, false);
  });
});
