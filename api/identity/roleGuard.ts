import { isIdentityRole } from './profileLookup';
import type { IdentityRole } from './ports';

export type RoleGuardResult =
  | { ok: true; role: IdentityRole }
  | { ok: false; reason: 'missing_role' | 'unknown_role' | 'wrong_role' };

export function requireRole(actual: unknown, allowed: readonly IdentityRole[]): RoleGuardResult {
  if (actual === null || actual === undefined || actual === '') return { ok: false, reason: 'missing_role' };
  if (!isIdentityRole(actual)) return { ok: false, reason: 'unknown_role' };
  if (!allowed.includes(actual)) return { ok: false, reason: 'wrong_role' };
  return { ok: true, role: actual };
}

export function requireAdmin(actual: unknown): RoleGuardResult {
  return requireRole(actual, ['admin']);
}

export function requireStudent(actual: unknown): RoleGuardResult {
  return requireRole(actual, ['student']);
}

export function requireGuardian(actual: unknown): RoleGuardResult {
  return requireRole(actual, ['guardian']);
}
