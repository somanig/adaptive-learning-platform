import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { requireAdmin, requireGuardian, requireRole, requireStudent } from '../roleGuard';

describe('role guard decision table', () => {
  it('accepts each role only for the matching allowed role', () => {
    assert.deepEqual(requireStudent('student'), { ok: true, role: 'student' });
    assert.deepEqual(requireGuardian('guardian'), { ok: true, role: 'guardian' });
    assert.deepEqual(requireAdmin('admin'), { ok: true, role: 'admin' });
  });

  it('rejects every cross-role route combination', () => {
    const roles = ['student', 'guardian', 'admin'] as const;
    for (const actual of roles) {
      for (const allowed of roles) {
        assert.equal(requireRole(actual, [allowed]).ok, actual === allowed);
      }
    }
  });

  it('rejects blank, whitespace, legacy and unknown role strings', () => {
    for (const actual of ['', ' ', 'parent', 'reviewer', 'owner', 'administrator', 'ADMIN']) {
      assert.equal(requireRole(actual, ['student', 'guardian', 'admin']).ok, false);
    }
  });

  it('rejects missing values regardless of the allowed role list', () => {
    assert.equal(requireRole(undefined, ['student', 'guardian', 'admin']).ok, false);
    assert.equal(requireRole(null, ['admin']).ok, false);
    assert.equal(requireRole(false, ['admin']).ok, false);
  });

  it('does not grant admin merely because a role is unrecognized', () => {
    assert.equal(requireAdmin('superuser').ok, false);
    assert.equal(requireAdmin('reviewer').ok, false);
    assert.equal(requireAdmin('parent').ok, false);
  });
});
