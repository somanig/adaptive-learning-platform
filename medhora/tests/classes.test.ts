import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient, type Client } from '@libsql/client';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const TEACHER = 'synthetic-teacher-1';
const OTHER_TEACHER = 'synthetic-teacher-2';
const STUDENT = 'synthetic-student-1';
const ADMIN = 'synthetic-admin-1';

const env = {
  ENVIRONMENT: 'test',
  FIREBASE_PROJECT_ID: 'medhora-test-project',
  TURSO_DATABASE_URL: 'libsql://unused.example',
};

const worker = createWorker(async (token) => {
  if (token === 'teacher-token') return TEACHER;
  if (token === 'other-teacher-token') return OTHER_TEACHER;
  if (token === 'student-token') return STUDENT;
  throw new Error('Invalid token');
});

let db: Client;

function migration(...names: string[]) {
  return names.map((name) => readFileSync(join(__dirname, '..', 'migrations', name), 'utf8')).join('\n');
}

async function seedAccount(uid: string, displayName: string, persona: 'student' | 'teacher', level: number) {
  await db.execute({
    sql: 'INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)',
    args: [uid, 'student'],
  });
  await db.execute({
    sql: `INSERT INTO medhora_profiles (uid, persona, full_name, age, primary_level, maths_pathway)
          VALUES (?, ?, ?, 30, ?, NULL)`,
    args: [uid, persona, displayName, level],
  });
}

async function seed() {
  await db.execute({ sql: 'INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)', args: [ADMIN, 'admin'] });
  await seedAccount(TEACHER, 'Synthetic Teacher', 'teacher', 4);
  await seedAccount(OTHER_TEACHER, 'Synthetic Other Teacher', 'teacher', 4);
  await seedAccount(STUDENT, 'Synthetic Learner', 'student', 4);
  await db.execute({
    sql: 'INSERT INTO teacher_accounts (uid, approved_by) VALUES (?, ?)',
    args: [TEACHER, ADMIN],
  });
  await db.execute({
    sql: 'INSERT INTO teacher_accounts (uid, approved_by) VALUES (?, ?)',
    args: [OTHER_TEACHER, ADMIN],
  });
}

function call(path: string, init: { method?: string; body?: unknown; token?: string } = {}) {
  const token = init.token ?? 'student-token';
  return worker.fetch(new Request(`https://medhora.test${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  }), env);
}

async function createClass(token = 'teacher-token', name = 'Primary 4 Mathematics') {
  const response = await call('/api/classes', { method: 'POST', body: { name }, token });
  return response;
}

beforeEach(async () => {
  db = createClient({ url: ':memory:' });
  await db.executeMultiple(migration(
    '0001_users_and_profiles.sql', '0005_medhora_profiles.sql', '0017_teacher_accounts.sql', '0019_classes.sql',
  ));
  await seed();
  vi.mocked(getDb).mockReturnValue({
    execute: db.execute.bind(db),
    batch: db.batch.bind(db),
    close: () => {},
  } as unknown as ReturnType<typeof getDb>);
});

describe('teacher classes and student mapping', () => {
  it('creates a class with a six-character join code and lists it for the teacher', async () => {
    const created = await createClass();
    expect(created.status).toBe(200);
    const body = await created.json() as { class: { id: string; name: string; joinCode: string }; created: boolean };
    expect(body.created).toBe(true);
    expect(body.class.name).toBe('Primary 4 Mathematics');
    expect(body.class.joinCode).toMatch(/^[A-Z0-9]{6}$/);

    const owned = await call('/api/classes/owned', { token: 'teacher-token' });
    expect(owned.status).toBe(200);
    expect(await owned.json()).toMatchObject({
      classes: [{ id: body.class.id, name: 'Primary 4 Mathematics', joinCode: body.class.joinCode, members: 0 }],
    });
  });

  it('lets a student join and shows the teacher a privacy-limited roster', async () => {
    const created = await createClass();
    const { class: classroom } = await created.json() as { class: { id: string; joinCode: string } };

    const joined = await call('/api/classes/join', {
      method: 'POST', body: { code: classroom.joinCode.toLowerCase() }, token: 'student-token',
    });
    expect(joined.status).toBe(200);
    expect(await joined.json()).toMatchObject({ joined: true, duplicate: false, class: { id: classroom.id } });

    const roster = await call(`/api/classes/${classroom.id}/roster`, { token: 'teacher-token' });
    expect(roster.status).toBe(200);
    const rosterBody = await roster.json() as { students: Record<string, unknown>[] };
    expect(rosterBody.students).toHaveLength(1);
    expect(rosterBody.students[0]).toMatchObject({ displayName: 'Synthetic Learner', primaryLevel: 4 });
    expect(rosterBody.students[0]).not.toHaveProperty('email');
    expect(rosterBody.students[0]).not.toHaveProperty('age');

    const mine = await call('/api/classes/mine', { token: 'student-token' });
    expect(await mine.json()).toMatchObject({ classes: [{ id: classroom.id, name: 'Primary 4 Mathematics' }] });
  });

  it('does not add the same student twice', async () => {
    const created = await createClass();
    const { class: classroom } = await created.json() as { class: { id: string; joinCode: string } };
    await call('/api/classes/join', { method: 'POST', body: { code: classroom.joinCode }, token: 'student-token' });
    const again = await call('/api/classes/join', { method: 'POST', body: { code: classroom.joinCode }, token: 'student-token' });
    expect(await again.json()).toMatchObject({ joined: true, duplicate: true });
    const roster = await call(`/api/classes/${classroom.id}/roster`, { token: 'teacher-token' });
    expect((await roster.json() as { students: unknown[] }).students).toHaveLength(1);
  });

  it('refuses an invalid or unknown join code', async () => {
    expect((await call('/api/classes/join', { method: 'POST', body: { code: 'bad' }, token: 'student-token' })).status).toBe(400);
    expect((await call('/api/classes/join', { method: 'POST', body: { code: 'ZZZZZZ' }, token: 'student-token' })).status).toBe(404);
  });

  it('keeps class creation and rosters with the owning teacher', async () => {
    expect((await createClass('student-token')).status).toBe(403);
    const created = await createClass();
    const { class: classroom } = await created.json() as { class: { id: string } };
    expect((await call(`/api/classes/${classroom.id}/roster`, { token: 'other-teacher-token' })).status).toBe(404);
    expect((await call('/api/classes/join', { method: 'POST', body: { code: 'ABC123' }, token: 'teacher-token' })).status).toBe(403);
  });

  it('lets a student leave and removes them from the roster', async () => {
    const created = await createClass();
    const { class: classroom } = await created.json() as { class: { id: string; joinCode: string } };
    await call('/api/classes/join', { method: 'POST', body: { code: classroom.joinCode }, token: 'student-token' });
    const left = await call('/api/classes/leave', { method: 'POST', body: { classId: classroom.id }, token: 'student-token' });
    expect(await left.json()).toEqual({ left: true });
    const roster = await call(`/api/classes/${classroom.id}/roster`, { token: 'teacher-token' });
    expect((await roster.json() as { students: unknown[] }).students).toHaveLength(0);
  });

  it('validates the class name and requires a signed-in account', async () => {
    expect((await createClass('teacher-token', 'A')).status).toBe(400);
    const response = await worker.fetch(new Request('https://medhora.test/api/classes/owned'), env);
    expect(response.status).toBe(401);
  });
});
