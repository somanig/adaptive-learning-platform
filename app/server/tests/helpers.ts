import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp, type AppHandles } from '../app';
import type { Ctx } from '../audit';
import { openDatabase } from '../db/database';
import { applyMigrations } from '../db/migrations';
import { seedDemoData } from '../seed';

export interface TestServer {
  baseUrl: string;
  handles: AppHandles;
  ctx: Ctx;
  close: () => Promise<void>;
}

export interface CallOptions {
  cookie?: string;
  method?: 'GET' | 'POST';
  body?: unknown;
}

export interface CallResult {
  status: number;
  body: Record<string, unknown>;
  cookie: string | null;
}

export interface StartOptions {
  /** `:memory:` (the default) or a temp file path. Never the app's live database. */
  dbPath?: string;
  clock?: () => Date;
}

/** One in-memory database, one seeded app, one real HTTP listener per test file. */
export async function startServer(clock?: () => Date): Promise<TestServer> {
  return startServerWith({ clock });
}

/** Same harness, but the caller chooses the database (a temp file, for a whole-journey run). */
export async function startServerWith(options: StartOptions = {}): Promise<TestServer> {
  const dbPath = options.dbPath ?? ':memory:';
  const db = openDatabase(dbPath);
  applyMigrations(db, {
    dbPath,
    backup: () => (dbPath === ':memory:' ? 'memory:test' : `${dbPath}.test-backup`),
  });
  const handles = createApp({ db, clock: options.clock });
  seedDemoData(handles.ctx);
  const server = http.createServer(handles.app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    handles,
    ctx: handles.ctx,
    close: async (): Promise<void> => {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
      db.close();
    },
  };
}

export async function call(
  baseUrl: string,
  path: string,
  options: CallOptions = {},
): Promise<CallResult> {
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      ...(options.cookie ? { cookie: options.cookie } : {}),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  const setCookie = response.headers.get('set-cookie');
  const cookie = setCookie ? (setCookie.split(';')[0] ?? null) : null;
  return {
    status: response.status,
    body: text ? (JSON.parse(text) as Record<string, unknown>) : {},
    cookie,
  };
}

export async function signIn(
  baseUrl: string,
  username: string,
  passcode: string,
): Promise<string> {
  const result = await call(baseUrl, '/api/auth/sign-in', {
    method: 'POST',
    body: { username, passcode },
  });
  if (result.status !== 200 || !result.cookie) {
    throw new Error(`sign-in failed for ${username}: ${result.status}`);
  }
  return result.cookie;
}

export const DEMO = {
  admin: ['admin.demo', 'demo-admin-1'],
  reviewer: ['reviewer.demo', 'demo-reviewer-1'],
  guardian: ['guardian.demo', 'demo-guardian-1'],
  guardianTwo: ['guardian.two', 'demo-guardian-2'],
  student: ['student.demo', 'demo-student-1'],
  studentTwo: ['student.two', 'demo-student-2'],
} as const;

export function studentIdOf(server: TestServer, username: string): string {
  const row = server.ctx.db.get(
    'SELECT s.id FROM students s JOIN users u ON u.id = s.user_id WHERE u.username = ?',
    [username],
  );
  return row ? String(row.id) : '';
}

export function questionAnswer(server: TestServer, questionId: string): string {
  const row = server.ctx.db.get('SELECT answer FROM questions WHERE id = ?', [questionId]);
  return row ? String(row.answer) : '';
}

/** Links the demo guardian to a child by share code and returns the cookie and child id. */
export async function linkGuardian(
  baseUrl: string,
  code = 'FROG-2468',
): Promise<{ cookie: string; studentId: string }> {
  const cookie = await signIn(baseUrl, ...DEMO.guardian);
  const linked = await call(baseUrl, '/api/guardian/link', {
    cookie,
    method: 'POST',
    body: { code },
  });
  return { cookie, studentId: String(linked.body.studentId ?? '') };
}

/** Grants or withdraws one consent scope for a linked child. */
export async function setConsentAsGuardian(
  baseUrl: string,
  cookie: string,
  studentId: string,
  scope: 'practice' | 'tutor' | 'all',
  action: 'grant' | 'withdraw' = 'grant',
): Promise<CallResult> {
  return call(baseUrl, '/api/guardian/consent', {
    cookie,
    method: 'POST',
    body: { studentId, scope, action },
  });
}

/** Links the demo guardian to the demo student and grants practice consent. */
export async function linkAndConsent(baseUrl: string, code = 'FROG-2468'): Promise<string> {
  const { cookie, studentId } = await linkGuardian(baseUrl, code);
  await setConsentAsGuardian(baseUrl, cookie, studentId, 'practice', 'grant');
  return cookie;
}

/** The opaque user id behind a seeded username, for audit and ownership checks. */
export function userIdOf(server: TestServer, username: string): string {
  const row = server.ctx.db.get('SELECT id FROM users WHERE username = ?', [username]);
  return row ? String(row.id) : '';
}

/** Counts rows in one table, optionally narrowed by a column value. */
export function countRows(server: TestServer, table: string, column?: string, value?: string): number {
  const row = column
    ? server.ctx.db.get(`SELECT COUNT(*) AS total FROM ${table} WHERE ${column} = ?`, [value ?? ''])
    : server.ctx.db.get(`SELECT COUNT(*) AS total FROM ${table}`);
  return row ? Number(row.total) : 0;
}
