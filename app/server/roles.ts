import type { Ctx } from './audit';
import { recordAudit } from './audit';
import {
  createUserRow,
  makePasscode,
  signIn,
  userExists,
  verifyPasscode,
  type AuthUser,
  type Role,
} from './auth';
import { bool, optionalText } from './db/database';
import { conflict, forbidden, invalidInput, notFound } from './errors';
import { newId } from './ids';

/**
 * The two admin addresses the school gave us. Admin access is tied to the email
 * on the account, not to a name someone types in, so no other account can be
 * promoted to admin.
 */
export const ADMIN_EMAILS: readonly string[] = ['somanipoojasg@gmail.com', 'gksomani@gmail.com'];

export function isAdminEmail(email: string): boolean {
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

/** What someone may pick when they first create an account. */
export type ChosenRole = 'student' | 'parent' | 'teacher';
export const CHOSEN_ROLES: readonly ChosenRole[] = ['student', 'parent', 'teacher'];

export function isChosenRole(value: unknown): value is ChosenRole {
  return typeof value === 'string' && (CHOSEN_ROLES as readonly string[]).includes(value);
}

export const LEVELS: readonly string[] = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];

export interface ProfileRow {
  id: string;
  role: Role;
  chosenRole: string | null;
  isTeacher: boolean;
  displayName: string;
  username: string;
  email: string | null;
  level: string | null;
  studentId: string | null;
}

export function profileFor(ctx: Ctx, user: AuthUser): ProfileRow {
  const row = ctx.db.get(
    `SELECT u.id, u.role, u.chosen_role, u.is_teacher, u.display_name, u.username, u.email,
            s.id AS student_id, s.level
       FROM users u LEFT JOIN students s ON s.user_id = u.id WHERE u.id = ?`,
    [user.id],
  );
  if (!row) throw notFound();
  return {
    id: String(row.id),
    role: String(row.role) as Role,
    chosenRole: optionalText(row.chosen_role),
    isTeacher: bool(row.is_teacher),
    displayName: String(row.display_name),
    username: String(row.username),
    email: optionalText(row.email),
    level: optionalText(row.level),
    studentId: optionalText(row.student_id),
  };
}

export interface SignUpInput {
  displayName: string;
  username: string;
  passcode: string;
  role: string;
  level?: string;
  email?: string;
}

/**
 * Creates an account with the role the person picks. The pick is stored as
 * chosen_role and is what the role-lock rule reads afterwards.
 */
export function signUp(ctx: Ctx, input: SignUpInput): { user: AuthUser } {
  const displayName = input.displayName.trim().slice(0, 60);
  const username = input.username.trim().toLowerCase().slice(0, 60);
  if (displayName.length < 2) throw invalidInput('Please give a name of at least two letters.');
  if (!/^[a-z0-9._@+-]{3,60}$/.test(username)) {
    throw invalidInput('Use at least three letters or numbers, with no spaces.');
  }
  if (input.passcode.length < 8) throw invalidInput('Please choose a passcode of at least eight characters.');
  if (!isChosenRole(input.role)) throw invalidInput('Choose student, parent or teacher.');
  if (userExists(ctx, username)) throw conflict('That name is already taken. Please pick another.');
  const email = input.email?.trim().toLowerCase() ?? '';
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalidInput('That email does not look right.');
  if (email && isAdminEmail(email)) {
    throw conflict('That address is an admin address. Please sign in instead.');
  }
  if (email) {
    const taken = ctx.db.get('SELECT id FROM users WHERE email = ?', [email]);
    if (taken) throw conflict('That email is already on another account.');
  }
  if (input.role === 'student' && !LEVELS.includes(input.level ?? '')) {
    throw invalidInput('Choose your primary level.');
  }

  const role: Role = input.role === 'student' ? 'student' : 'guardian';
  const userId = createUserRow(ctx, { role, displayName, username, passcode: input.passcode });
  ctx.db.run('UPDATE users SET chosen_role = ?, is_teacher = ?, email = ? WHERE id = ?', [
    input.role,
    input.role === 'teacher' ? 1 : 0,
    email || null,
    userId,
  ]);
  if (input.role === 'student') {
    ctx.db.run('INSERT INTO students (id, user_id, level, is_test, created_at) VALUES (?, ?, ?, 1, ?)', [
      newId('stu'),
      userId,
      String(input.level),
      ctx.clock().toISOString(),
    ]);
  }
  recordAudit(ctx, userId, 'account.created', input.role);
  const signedIn = signIn(ctx, username, input.passcode);
  if (!signedIn) throw conflict('Your account was made. Please sign in.');
  return { user: signedIn.user };
}

export interface RoleChangeInput {
  role: string;
}

export interface RoleChangeResult {
  role: Role;
  isTeacher: boolean;
  chosenRole: string | null;
  message: string;
}

function storedRole(ctx: Ctx, userId: string): { role: Role; isTeacher: boolean; chosenRole: string | null; email: string | null } {
  const row = ctx.db.get('SELECT role, is_teacher, chosen_role, email FROM users WHERE id = ?', [userId]);
  if (!row) throw notFound();
  return {
    role: String(row.role) as Role,
    isTeacher: bool(row.is_teacher),
    chosenRole: optionalText(row.chosen_role),
    email: optionalText(row.email),
  };
}

/**
 * The role-lock rule.
 * - A student may never change role: the choice is locked at sign-up.
 * - A parent and a teacher may swap between those two (many people are both).
 * - An admin may choose any role, including student, at any time.
 */
export function changeOwnRole(ctx: Ctx, user: AuthUser, next: string): RoleChangeResult {
  const current = storedRole(ctx, user.id);
  if (!isChosenRole(next) && next !== 'admin' && next !== 'reviewer') {
    throw invalidInput('Choose student, parent or teacher.');
  }

  // An admin account keeps its admin right even while it is viewing the app as a
  // student, so it can always switch back.
  const adminAccount = current.role === 'admin' || current.chosenRole === 'admin';
  if (!adminAccount && current.role === 'student') {
    throw forbidden();
  }

  if (adminAccount) {
    if (next === 'student') {
      ctx.db.run(
        "UPDATE users SET role = 'student', is_teacher = 0, chosen_role = 'admin', updated_at = ? WHERE id = ?",
        [ctx.clock().toISOString(), user.id],
      );
      const existing = ctx.db.get('SELECT id FROM students WHERE user_id = ?', [user.id]);
      if (!existing) {
        ctx.db.run('INSERT INTO students (id, user_id, level, is_test, created_at) VALUES (?, ?, ?, 1, ?)', [
          newId('stu'),
          user.id,
          'P6',
          ctx.clock().toISOString(),
        ]);
      }
      recordAudit(ctx, user.id, 'role.self_changed', 'student');
      return { role: 'student', isTeacher: false, chosenRole: 'admin', message: 'You are now viewing the app as a student.' };
    }
    if (next === 'admin' || next === 'reviewer') {
      ctx.db.run("UPDATE users SET role = ?, chosen_role = 'admin', updated_at = ? WHERE id = ?", [
        next,
        ctx.clock().toISOString(),
        user.id,
      ]);
      recordAudit(ctx, user.id, 'role.self_changed', next);
      return {
        role: next as Role,
        isTeacher: current.isTeacher,
        chosenRole: 'admin',
        message: `You are now viewing the app as ${next === 'admin' ? 'an admin' : 'a reviewer'}.`,
      };
    }
    const teacher = next === 'teacher';
    ctx.db.run(
      "UPDATE users SET role = 'guardian', is_teacher = ?, chosen_role = 'admin', updated_at = ? WHERE id = ?",
      [teacher ? 1 : 0, ctx.clock().toISOString(), user.id],
    );
    recordAudit(ctx, user.id, 'role.self_changed', next);
    return {
      role: 'guardian',
      isTeacher: teacher,
      chosenRole: 'admin',
      message: teacher ? 'You are now viewing the app as a teacher.' : 'You are now viewing the app as a parent.',
    };
  }

  if (current.role === 'reviewer') {
    throw forbidden();
  }

  // Parent <-> teacher only. Nothing else is open to a guardian account.
  if (next !== 'parent' && next !== 'teacher') {
    throw forbidden();
  }
  const teacher = next === 'teacher';
  ctx.db.run('UPDATE users SET is_teacher = ?, chosen_role = ?, updated_at = ? WHERE id = ?', [
    teacher ? 1 : 0,
    next,
    ctx.clock().toISOString(),
    user.id,
  ]);
  recordAudit(ctx, user.id, 'role.self_changed', next);
  return {
    role: 'guardian',
    isTeacher: teacher,
    chosenRole: next,
    message: teacher ? 'You are now viewing the app as a teacher.' : 'You are now viewing the app as a parent.',
  };
}

export interface ProfileInput {
  displayName?: string;
  email?: string;
  level?: string;
}

export function updateProfile(ctx: Ctx, user: AuthUser, input: ProfileInput): ProfileRow {
  if (input.displayName !== undefined) {
    const name = input.displayName.trim().slice(0, 60);
    if (name.length < 2) throw invalidInput('Please give a name of at least two letters.');
    ctx.db.run('UPDATE users SET display_name = ?, updated_at = ? WHERE id = ?', [
      name,
      ctx.clock().toISOString(),
      user.id,
    ]);
  }
  if (input.email !== undefined) {
    const email = input.email.trim().toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalidInput('That email does not look right.');
    if (email) {
      const taken = ctx.db.get('SELECT id FROM users WHERE email = ? AND id <> ?', [email, user.id]);
      if (taken) throw conflict('That email is already on another account.');
    }
    ctx.db.run('UPDATE users SET email = ?, updated_at = ? WHERE id = ?', [
      email || null,
      ctx.clock().toISOString(),
      user.id,
    ]);
  }
  if (input.level !== undefined) {
    if (!LEVELS.includes(input.level)) throw invalidInput('Choose a primary level.');
    ctx.db.run('UPDATE students SET level = ? WHERE user_id = ?', [input.level, user.id]);
  }
  recordAudit(ctx, user.id, 'profile.updated', 'self');
  return profileFor(ctx, user);
}

export function changePasscode(ctx: Ctx, user: AuthUser, currentPasscode: string, nextPasscode: string): void {
  if (nextPasscode.length < 8) throw invalidInput('Please choose a passcode of at least eight characters.');
  const row = ctx.db.get('SELECT passcode_hash, passcode_salt FROM users WHERE id = ?', [user.id]);
  if (!row) throw notFound();
  if (!verifyPasscode(currentPasscode, String(row.passcode_hash), String(row.passcode_salt))) {
    throw invalidInput('Your current passcode did not match.');
  }
  const { hash, salt } = makePasscode(nextPasscode);
  ctx.db.run('UPDATE users SET passcode_hash = ?, passcode_salt = ?, updated_at = ? WHERE id = ?', [
    hash,
    salt,
    ctx.clock().toISOString(),
    user.id,
  ]);
  recordAudit(ctx, user.id, 'passcode.changed', 'self');
}

/** Admin sign-in: the account must be an admin and its email must be on the list. */
export function signInAdmin(
  ctx: Ctx,
  email: string,
  passcode: string,
): { token: string; user: AuthUser } | null {
  const address = email.trim().toLowerCase();
  if (!isAdminEmail(address)) return null;
  const row = ctx.db.get("SELECT username FROM users WHERE email = ? AND role = 'admin' AND enabled = 1", [address]);
  if (!row) return null;
  return signIn(ctx, String(row.username), passcode);
}

/** Used before promoting anybody to admin. */
export function assertAdminAssignable(ctx: Ctx, userId: string): void {
  const row = ctx.db.get('SELECT email FROM users WHERE id = ?', [userId]);
  if (!row) throw notFound();
  const email = optionalText(row.email);
  if (!email || !isAdminEmail(email)) {
    throw forbidden();
  }
}

/** Teacher capability lives on the account, not on the role, so a parent can be both. */
export function isTeacherUser(ctx: Ctx, userId: string): boolean {
  const row = ctx.db.get('SELECT is_teacher FROM users WHERE id = ?', [userId]);
  return row ? bool(row.is_teacher) : false;
}
