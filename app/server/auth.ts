import crypto from 'node:crypto';
import type { Ctx } from './audit';
import { bool, optionalText } from './db/database';
import { unauthenticated } from './errors';
import { newId, randomToken, sha256 } from './ids';

export type Role = 'admin' | 'reviewer' | 'guardian' | 'student';
export const ROLES: readonly Role[] = ['admin', 'reviewer', 'guardian', 'student'];

export interface AuthUser {
  id: string;
  role: Role;
  displayName: string;
  username: string;
  enabled: boolean;
}

export const SESSION_COOKIE = 'medhora_session';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

export function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 32).toString('hex');
}

export function makePasscode(passcode: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  return { hash: hashPasscode(passcode, salt), salt };
}

export function verifyPasscode(passcode: string, hash: string, salt: string): boolean {
  const candidate = Buffer.from(hashPasscode(passcode, salt), 'hex');
  const expected = Buffer.from(hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function signIn(
  ctx: Ctx,
  username: string,
  passcode: string,
): { token: string; user: AuthUser } | null {
  const row = ctx.db.get(
    'SELECT id, role, display_name, username, enabled, passcode_hash, passcode_salt FROM users WHERE username = ?',
    [username.trim().toLowerCase()],
  );
  if (!row || !isRole(row.role)) return null;
  if (!bool(row.enabled)) return null;
  if (!verifyPasscode(passcode, String(row.passcode_hash), String(row.passcode_salt))) return null;

  const token = randomToken();
  const now = ctx.clock();
  ctx.db.run('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)', [
    sha256(token),
    String(row.id),
    now.toISOString(),
    new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
  ]);
  return {
    token,
    user: {
      id: String(row.id),
      role: row.role,
      displayName: String(row.display_name),
      username: String(row.username),
      enabled: true,
    },
  };
}

export function signOut(ctx: Ctx, token: string): void {
  ctx.db.run('DELETE FROM sessions WHERE token_hash = ?', [sha256(token)]);
}

export function resolveSession(ctx: Ctx, token: string | null): AuthUser | null {
  if (!token) return null;
  const row = ctx.db.get(
    `SELECT u.id, u.role, u.display_name, u.username, u.enabled, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?`,
    [sha256(token)],
  );
  if (!row) return null;
  if (Date.parse(String(row.expires_at)) <= ctx.clock().getTime()) {
    ctx.db.run('DELETE FROM sessions WHERE token_hash = ?', [sha256(token)]);
    return null;
  }
  if (!bool(row.enabled) || !isRole(row.role)) return null;
  return {
    id: String(row.id),
    role: row.role,
    displayName: String(row.display_name),
    username: String(row.username),
    enabled: true,
  };
}

export function requireUser(user: AuthUser | null): AuthUser {
  if (!user) throw unauthenticated();
  return user;
}

export function studentIdForUser(ctx: Ctx, userId: string): string | null {
  const row = ctx.db.get('SELECT id FROM students WHERE user_id = ?', [userId]);
  return row ? String(row.id) : null;
}

export interface StudentRow {
  id: string;
  userId: string;
  level: string;
  displayName: string;
  isTest: boolean;
}

export function loadStudent(ctx: Ctx, studentId: string): StudentRow | null {
  const row = ctx.db.get(
    `SELECT s.id, s.user_id, s.level, s.is_test, u.display_name
       FROM students s JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
    [studentId],
  );
  if (!row) return null;
  return {
    id: String(row.id),
    userId: String(row.user_id),
    level: String(row.level),
    displayName: String(row.display_name),
    isTest: bool(row.is_test),
  };
}

export function createUserRow(
  ctx: Ctx,
  input: {
    role: Role;
    displayName: string;
    username: string;
    passcode: string;
    enabled?: boolean;
    isTest?: boolean;
  },
): string {
  const id = newId('usr');
  const { hash, salt } = makePasscode(input.passcode);
  const at = ctx.clock().toISOString();
  ctx.db.run(
    `INSERT INTO users (id, role, display_name, username, passcode_hash, passcode_salt, enabled, is_test, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.role,
      input.displayName,
      input.username.trim().toLowerCase(),
      hash,
      salt,
      input.enabled === false ? 0 : 1,
      input.isTest === false ? 0 : 1,
      at,
      at,
    ],
  );
  return id;
}

export function userExists(ctx: Ctx, username: string): boolean {
  return optionalText(ctx.db.get('SELECT id FROM users WHERE username = ?', [username])?.id) !== null;
}
