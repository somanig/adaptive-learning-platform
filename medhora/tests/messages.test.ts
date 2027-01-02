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
const OTHER_STUDENT = 'synthetic-student-2';
const PARENT = 'synthetic-parent-1';
const OTHER_PARENT = 'synthetic-parent-2';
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
  if (token === 'other-student-token') return OTHER_STUDENT;
  if (token === 'parent-token') return PARENT;
  if (token === 'other-parent-token') return OTHER_PARENT;
  throw new Error('Invalid token');
});

let db: Client;
let classId: string;

function migration(...names: string[]) {
  return names.map((name) => readFileSync(join(__dirname, '..', 'migrations', name), 'utf8')).join('\n');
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

async function seedPerson(uid: string, persona: 'student' | 'parent' | 'teacher', name: string) {
  await db.execute({ sql: 'INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)', args: [uid, 'student'] });
  await db.execute({
    sql: `INSERT INTO medhora_profiles (uid, persona, full_name, age, primary_level, maths_pathway)
          VALUES (?, ?, ?, 12, 4, NULL)`,
    args: [uid, persona, name],
  });
}

async function openThread(token = 'student-token'): Promise<{ id: string }> {
  const response = await call('/api/messages/threads', { method: 'POST', body: { classId }, token });
  const body = await response.json() as { thread: { id: string } };
  return body.thread;
}

beforeEach(async () => {
  db = createClient({ url: ':memory:' });
  await db.executeMultiple(migration(
    '0001_users_and_profiles.sql',
    '0005_medhora_profiles.sql',
    '0006_guardian.sql',
    '0017_teacher_accounts.sql',
    '0019_classes.sql',
    '0029_class_messages.sql',
  ));
  await db.execute({ sql: 'INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)', args: [ADMIN, 'admin'] });
  vi.mocked(getDb).mockReturnValue({
    execute: db.execute.bind(db),
    batch: db.batch.bind(db),
    close: () => {},
  } as unknown as ReturnType<typeof getDb>);

  await seedPerson(TEACHER, 'teacher', 'Synthetic Teacher');
  await seedPerson(OTHER_TEACHER, 'teacher', 'Synthetic Other Teacher');
  await seedPerson(STUDENT, 'student', 'Synthetic Learner');
  await seedPerson(OTHER_STUDENT, 'student', 'Synthetic Other Learner');
  await seedPerson(PARENT, 'parent', 'Synthetic Parent');
  await seedPerson(OTHER_PARENT, 'parent', 'Synthetic Other Parent');
  for (const uid of [TEACHER, OTHER_TEACHER]) {
    await db.execute({ sql: 'INSERT INTO teacher_accounts (uid, approved_by) VALUES (?, ?)', args: [uid, ADMIN] });
  }

  const created = await call('/api/classes', {
    method: 'POST', body: { name: 'Primary 4 Mathematics' }, token: 'teacher-token',
  });
  expect(created.status).toBe(200);
  classId = (await created.json() as { class: { id: string } }).class.id;
  await db.execute({
    sql: 'INSERT INTO class_members (class_id, uid) VALUES (?, ?)',
    args: [classId, STUDENT],
  });
  await db.execute({
    sql: 'INSERT INTO guardian_links (id, guardian_user_id, learner_id, status) VALUES (?, ?, ?, ?)',
    args: [crypto.randomUUID(), PARENT, STUDENT, 'active'],
  });

});

describe('student messages teacher, parent reads', () => {
  it('a student asks, a teacher replies, and a parent reads the thread', async () => {
    const thread = await openThread();
    expect(thread.id).toBeTruthy();

    const asked = await call(`/api/messages/threads/${thread.id}`, {
      method: 'POST', body: { body: 'Please explain the bar model again.' },
    });
    expect(asked.status).toBe(201);

    const teacherList = await (await call('/api/messages/threads', { token: 'teacher-token' })).json() as {
      threads: Array<{ id: string; className: string; messages: number }>;
    };
    expect(teacherList.threads).toHaveLength(1);
    expect(teacherList.threads[0]).toMatchObject({ id: thread.id, className: 'Primary 4 Mathematics', messages: 1 });

    const replied = await call(`/api/messages/threads/${thread.id}`, {
      method: 'POST', body: { body: 'Draw the whole bar first, then split it.' }, token: 'teacher-token',
    });
    expect(replied.status).toBe(201);

    const parentView = await (await call(`/api/messages/threads/${thread.id}`, { token: 'parent-token' })).json() as {
      messages: Array<{ senderRole: string; body: string }>; readOnly: boolean;
    };
    expect(parentView.readOnly).toBe(true);
    expect(parentView.messages.map((entry) => entry.senderRole)).toEqual(['student', 'teacher']);
    expect(parentView.messages[0]?.body).toBe('Please explain the bar model again.');
    expect(parentView.messages[1]?.body).toBe('Draw the whole bar first, then split it.');
  });

  it('keeps a parent read-only', async () => {
    const thread = await openThread();
    await call(`/api/messages/threads/${thread.id}`, { method: 'POST', body: { body: 'A question.' } });

    const attempt = await call(`/api/messages/threads/${thread.id}`, {
      method: 'POST', body: { body: 'A parent should not write here.' }, token: 'parent-token',
    });
    expect(attempt.status).toBe(403);
    expect(await attempt.json()).toMatchObject({ code: 'READ_ONLY' });
  });

  it('hides a thread from a parent with no guardian link to that student', async () => {
    const thread = await openThread();
    const stranger = await call(`/api/messages/threads/${thread.id}`, { token: 'other-parent-token' });
    expect(stranger.status).toBe(404);

    const list = await (await call('/api/messages/threads', { token: 'other-parent-token' })).json() as {
      threads: unknown[];
    };
    expect(list.threads).toHaveLength(0);
  });

  it('keeps a thread inside the class link', async () => {
    const thread = await openThread();

    const notMine = await call(`/api/messages/threads/${thread.id}`, {
      method: 'POST', body: { body: 'Not my class.' }, token: 'other-student-token',
    });
    expect(notMine.status).toBe(404);

    const wrongTeacher = await call(`/api/messages/threads/${thread.id}`, {
      method: 'POST', body: { body: 'Not my class either.' }, token: 'other-teacher-token',
    });
    expect(wrongTeacher.status).toBe(404);

    const otherClass = await call('/api/messages/threads', {
      method: 'POST', body: { classId: 'synthetic-class-not-joined' }, token: 'student-token',
    });
    expect(otherClass.status).toBe(403);
    expect(await otherClass.json()).toMatchObject({ code: 'NOT_IN_CLASS' });
  });

  it('stops a student who left the class from posting', async () => {
    const thread = await openThread();
    await db.execute({
      sql: "UPDATE class_members SET left_at = datetime('now') WHERE class_id = ? AND uid = ?",
      args: [classId, STUDENT],
    });

    const attempt = await call(`/api/messages/threads/${thread.id}`, {
      method: 'POST', body: { body: 'Still here.' },
    });
    expect(attempt.status).toBe(404);
  });

  it('opens one thread per student per class', async () => {
    const first = await openThread();
    const second = await openThread();
    expect(second.id).toBe(first.id);

    const list = await (await call('/api/messages/threads')).json() as { threads: unknown[] };
    expect(list.threads).toHaveLength(1);
  });

  it('accepts text only: no attachments, no links, no contact details', async () => {
    const thread = await openThread();

    const attachment = await call(`/api/messages/threads/${thread.id}`, {
      method: 'POST', body: { body: 'Look at this', attachment: 'homework.png' },
    });
    expect(attachment.status).toBe(400);
    expect(await attachment.json()).toMatchObject({ code: 'TEXT_ONLY' });

    const link = await call(`/api/messages/threads/${thread.id}`, {
      method: 'POST', body: { body: 'See https://example.com/help' },
    });
    expect(link.status).toBe(400);
    expect(await link.json()).toMatchObject({ code: 'NO_LINKS' });

    const email = await call(`/api/messages/threads/${thread.id}`, {
      method: 'POST', body: { body: 'Write to me at synthetic@example.com' },
    });
    expect(email.status).toBe(400);
    expect(await email.json()).toMatchObject({ code: 'NO_CONTACT' });

    const phone = await call(`/api/messages/threads/${thread.id}`, {
      method: 'POST', body: { body: 'Call me on +65 9123 4567' },
    });
    expect(phone.status).toBe(400);

    const blank = await call(`/api/messages/threads/${thread.id}`, { method: 'POST', body: { body: '   ' } });
    expect(blank.status).toBe(400);

    const long = await call(`/api/messages/threads/${thread.id}`, {
      method: 'POST', body: { body: 'a'.repeat(1001) },
    });
    expect(long.status).toBe(400);
    expect(await long.json()).toMatchObject({ code: 'TEXT_TOO_LONG' });
  });

  it('reports an unknown thread as missing, not as forbidden', async () => {
    const missing = await call('/api/messages/threads/synthetic-thread-that-is-not-here');
    expect(missing.status).toBe(404);
  });
});
