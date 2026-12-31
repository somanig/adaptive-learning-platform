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

/** One in-memory database, one seeded app, one real HTTP listener per test file. */
export async function startServer(clock?: () => Date): Promise<TestServer> {
  const db = openDatabase(':memory:');
  applyMigrations(db, { dbPath: ':memory:', backup: () => 'memory:test' });
  const handles = createApp({ db, clock });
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

/** Links the demo guardian to the demo student and grants practice consent. */
export async function linkAndConsent(baseUrl: string, code = 'FROG-2468'): Promise<string> {
  const guardian = await signIn(baseUrl, ...DEMO.guardian);
  const linked = await call(baseUrl, '/api/guardian/link', {
    cookie: guardian,
    method: 'POST',
    body: { code },
  });
  const studentId = String(linked.body.studentId ?? '');
  await call(baseUrl, '/api/guardian/consent', {
    cookie: guardian,
    method: 'POST',
    body: { studentId, scope: 'practice', action: 'grant' },
  });
  return guardian;
}
