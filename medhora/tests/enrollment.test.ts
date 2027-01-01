// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import type { Client } from '@libsql/client/web';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const AT = String.fromCharCode(64);
const adminEmail = 'bootstrap-admin' + AT + 'example.invalid';
const learnerEmail = 'synthetic-learner' + AT + 'example.invalid';
const deniedEmail = 'synthetic-denied' + AT + 'example.invalid';

let dir: string;
let raw: Client;
let worker: ReturnType<typeof createWorker>;

function token(uid: string, email: string, verified = true) {
  const payload = Buffer.from(JSON.stringify({ sub: uid, email, email_verified: verified })).toString('base64url');
  return 'e30.' + payload + '.synthetic';
}

function uidFromToken(value: string) {
  return String((JSON.parse(Buffer.from(value.split('.')[1]!, 'base64url').toString()) as { sub: string }).sub);
}

function request(path: string, bearer: string | null, body?: unknown) {
  const headers: Record<string, string> = {};
  if (bearer) headers.Authorization = 'Bearer ' + bearer;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return new Request('https://medhora.test' + path, {
    method: body !== undefined ? 'POST' : 'GET',
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

async function call(path: string, bearer: string | null, body?: unknown) {
  const response = await worker.fetch(request(path, bearer, body), {
    ENVIRONMENT: 'test',
    FIREBASE_PROJECT_ID: 'medhora-test-project',
    TURSO_DATABASE_URL: 'libsql://test.example',
  });
  return { status: response.status, data: await response.json() as Record<string, any> };
}

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'medhora-enrollment-'));
  raw = createClient({ url: 'file:' + join(dir, 'enrollment.db') });
  for (const file of ['0001_users_and_profiles.sql', '0005_medhora_profiles.sql', '0009_content_review_release.sql', '0017_teacher_accounts.sql']) {
    await raw.executeMultiple(readFileSync(join(process.cwd(), 'migrations', file), 'utf8'));
  }
  const shim = {
    execute: (input: Parameters<Client['execute']>[0]) => raw.execute(input),
    batch: (statements: Parameters<Client['batch']>[0], mode?: Parameters<Client['batch']>[1]) => raw.batch(statements, mode),
    close: () => {},
  };
  vi.mocked(getDb).mockReturnValue(shim as unknown as ReturnType<typeof getDb>);
  worker = createWorker(async (value) => uidFromToken(value));
});

afterAll(() => {
  raw.close();
  rmSync(dir, { recursive: true, force: true });
});

beforeEach(async () => {
  await raw.execute({ sql: 'DELETE FROM users', args: [] });
  await raw.execute({ sql: 'DELETE FROM enrollment_requests', args: [] });
  await raw.execute({ sql: 'DELETE FROM bootstrap_admin', args: [] });
  await raw.execute({
    sql: 'INSERT INTO bootstrap_admin(singleton,email,claimed_uid) VALUES(1,?,NULL)',
    args: [adminEmail],
  });
});

describe('MEDHORA port of pilot enrollment and first-admin bootstrap', () => {
  it('bootstraps the first admin once and approves or denies pending learners with MEDHORA roles', async () => {
    const adminToken = token('first-admin', adminEmail);
    const fakeVerified = token('fake-admin', adminEmail, false);
    expect((await call('/api/enrollment', fakeVerified)).status).toBe(401);

    expect((await call('/api/enrollment', adminToken)).data).toMatchObject({ status: 'not_requested', canBootstrap: true });
    const bootstrapped = await call('/api/enrollment', adminToken, {});
    expect(bootstrapped.data.status).toBe('enrolled');
    expect((await call('/api/me', adminToken)).data.role).toBe('admin');
    expect((await call('/api/enrollment', token('someone-else', adminEmail))).data.canBootstrap).toBe(false);

    const learnerToken = token('learner-1', learnerEmail);
    expect((await call('/api/enrollment', learnerToken, { role: 'admin' })).data.status).toBe('pending');
    expect((await call('/api/me', learnerToken)).status).toBe(403);
    expect((await call('/api/enrollments', learnerToken)).status).toBe(403);
    expect((await call('/api/enrollments', null)).status).toBe(401);

    const pendingList = await call('/api/enrollments', adminToken);
    expect(pendingList.status).toBe(200);
    expect(pendingList.data.requests).toHaveLength(1);
    expect(pendingList.data.requests[0].uid).toBe('learner-1');
    expect(pendingList.data.requests[0].email).toBe(learnerEmail);

    expect((await call('/api/enrollments/learner-1', adminToken, { decision: 'approve', role: 'admin' })).status).toBe(400);
    expect((await call('/api/enrollments/learner-1', adminToken, { decision: 'approve', role: 'guardian' })).status).toBe(200);
    expect((await call('/api/me', learnerToken)).data).toEqual({ uid: 'learner-1', role: 'guardian' });
    expect((await call('/api/enrollments/learner-1', adminToken, { decision: 'deny', role: 'student' })).status).toBe(409);

    const deniedToken = token('learner-2', deniedEmail);
    expect((await call('/api/enrollment', deniedToken, {})).data.status).toBe('pending');
    expect((await call('/api/enrollments/learner-2', adminToken, { decision: 'deny', role: 'student' })).status).toBe(200);
    expect((await call('/api/enrollment', deniedToken)).data.status).toBe('denied');
    expect((await call('/api/me', deniedToken)).status).toBe(403);
  });

  it('approves a teacher account and resolves the teacher role', async () => {
    const adminToken = token('first-admin', adminEmail);
    await call('/api/enrollment', adminToken, {});
    const teacherEmail = 'synthetic-teacher' + AT + 'example.invalid';
    const teacherToken = token('teacher-1', teacherEmail);
    expect((await call('/api/enrollment', teacherToken, {})).data.status).toBe('pending');
    expect((await call('/api/enrollments/teacher-1', adminToken, { decision: 'approve', role: 'teacher' })).status).toBe(200);
    expect((await call('/api/me', teacherToken)).data).toEqual({ uid: 'teacher-1', role: 'teacher' });
    const grant = await raw.execute({
      sql: "SELECT uid, approved_by, revoked_at FROM teacher_accounts WHERE uid='teacher-1'",
      args: [],
    });
    expect(grant.rows).toHaveLength(1);
    expect(grant.rows[0]!.approved_by).toBe('first-admin');
    expect(grant.rows[0]!.revoked_at).toBeNull();
  });

  it('keeps MEDHORA practice routes usable by a newly enrolled student account', async () => {
    const adminToken = token('first-admin', adminEmail);
    await call('/api/enrollment', adminToken, {});
    const studentToken = token('learner-3', learnerEmail);
    await call('/api/enrollment', studentToken, {});
    expect((await call('/api/enrollments/learner-3', adminToken, { decision: 'approve', role: 'student' })).status).toBe(200);
    expect((await call('/api/me', studentToken)).data.role).toBe('student');
    // The enrollment table is additive: the student role alone does not block
    // the existing MEDHORA practice route from being reachable.
    const practice = await call('/api/practice/next?curriculumId=missing', studentToken);
    expect(practice.status).toBe(409);
    expect(practice.data.error).toContain('MEDHORA profile');
  });
});
