import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient, type Client } from '@libsql/client';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const PARENT = 'synthetic-parent-1';
const TEACHER = 'synthetic-teacher-1';
const STUDENT = 'synthetic-student-1';
const ADMIN = 'synthetic-admin-1';

const TOPIC = 'synthetic-topic-0001';
const HIDDEN_TOPIC = 'synthetic-topic-0002';

const env = {
  ENVIRONMENT: 'test',
  FIREBASE_PROJECT_ID: 'medhora-test-project',
  TURSO_DATABASE_URL: 'libsql://unused.example',
};

const worker = createWorker(async (token) => {
  if (token === 'parent-token') return PARENT;
  if (token === 'teacher-token') return TEACHER;
  if (token === 'student-token') return STUDENT;
  if (token === 'admin-token') return ADMIN;
  throw new Error('Invalid token');
});

let db: Client;

function migration(...names: string[]) {
  return names.map((name) => readFileSync(join(__dirname, '..', 'migrations', name), 'utf8')).join('\n');
}

function call(path: string, token = 'parent-token') {
  return worker.fetch(new Request(`https://medhora.test${path}`, {
    headers: { Authorization: `Bearer ${token}` },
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

async function seedTopic(id: string, published: boolean) {
  await db.execute({
    sql: `INSERT INTO topics (id, objective_id, digest, objective_json, question_count, published_at)
          VALUES (?, ?, 'digest', ?, 3, ?)`,
    args: [id, `objective-${id}`, JSON.stringify({ title: 'Fractions of a set' }), published ? new Date().toISOString() : null],
  });
}

async function seedQuestion(topicId: string, ordinal: number, stem: string, answer: string, options: string[], valid = 1) {
  await db.execute({
    sql: `INSERT INTO questions (id, topic_id, digest, ordinal, purpose, difficulty, public_json, private_json, review_json, valid, example)
          VALUES (?, ?, 'digest', ?, 'practice', 2, ?, ?, ?, ?, 0)`,
    args: [
      `synthetic-question-${topicId}-${ordinal}`,
      topicId,
      ordinal,
      JSON.stringify({ stem, options, publicationStatus: 'published', quarantineStatus: 'none' }),
      JSON.stringify({ evaluator: { canonicalAnswer: answer } }),
      JSON.stringify({ prompt: stem, options, answer }),
      valid,
    ],
  });
}

beforeEach(async () => {
  db = createClient({ url: ':memory:' });
  await db.executeMultiple(migration(
    '0001_users_and_profiles.sql',
    '0005_medhora_profiles.sql',
    '0009_content_review_release.sql',
  ));
  vi.mocked(getDb).mockReturnValue({
    execute: db.execute.bind(db),
    batch: db.batch.bind(db),
    close: () => {},
  } as unknown as ReturnType<typeof getDb>);

  await db.execute({ sql: 'INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)', args: [ADMIN, 'admin'] });
  await seedPerson(PARENT, 'parent', 'Synthetic Parent');
  await seedPerson(TEACHER, 'teacher', 'Synthetic Teacher');
  await seedPerson(STUDENT, 'student', 'Synthetic Learner');

  await seedTopic(TOPIC, true);
  await seedTopic(HIDDEN_TOPIC, false);
  await seedQuestion(TOPIC, 1, 'What is one third of 12?', '4', ['2', '3', '4', '6']);
  await seedQuestion(TOPIC, 2, 'What is three quarters of 20?', '15', ['10', '12', '15', '16']);
  await seedQuestion(TOPIC, 3, 'What is two fifths of 25?', '10', ['5', '10', '12', '15']);
  await seedQuestion(TOPIC, 4, 'This question is not released yet.', '7', ['7', '8', '9', '10'], 0);
});

describe('printable worksheets', () => {
  it('lets a parent print a paper with an answer sheet', async () => {
    const response = await call(`/api/worksheets/${TOPIC}?answers=1`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    const body = await response.text();

    expect(body).toContain('Fractions of a set');
    expect(body).toContain('What is one third of 12?');
    expect(body).toContain('What is three quarters of 20?');
    expect(body).toContain('<h2>Answer sheet</h2>');
    expect(body).toContain('1. 4');
    expect(body).toContain('2. 15');
    expect(body).not.toContain('This question is not released yet.');
  });

  it('leaves the answers off the child copy', async () => {
    const response = await call(`/api/worksheets/${TOPIC}`);
    const body = await response.text();
    expect(body).toContain('What is one third of 12?');
    expect(body).not.toContain('Answer sheet');
    expect(body).not.toContain('1. 4');
  });

  it('escapes question text instead of rendering it', async () => {
    await seedQuestion(TOPIC, 5, '<script>alert(1)</script>', 'safe', ['<b>bold</b>', 'plain']);
    const body = await (await call(`/api/worksheets/${TOPIC}?answers=1`)).text();

    expect(body).not.toContain('<script>alert(1)</script>');
    expect(body).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(body).not.toContain('<b>bold</b>');
    expect(body).toContain('&lt;b&gt;bold&lt;/b&gt;');
  });

  it('keeps the paper to adults', async () => {
    const student = await call(`/api/worksheets/${TOPIC}?answers=1`, 'student-token');
    expect(student.status).toBe(403);
    const studentList = await call('/api/worksheets', 'student-token');
    expect(studentList.status).toBe(403);

    const teacher = await call(`/api/worksheets/${TOPIC}?answers=1`, 'teacher-token');
    expect(teacher.status).toBe(200);
    const admin = await call(`/api/worksheets/${TOPIC}`, 'admin-token');
    expect(admin.status).toBe(200);
  });

  it('lists only released topics, with the number of usable questions', async () => {
    const response = await call('/api/worksheets');
    const body = await response.json() as { topics: Array<{ id: string; questions: number }> };
    expect(body.topics).toHaveLength(1);
    expect(body.topics[0]).toMatchObject({ id: TOPIC, questions: 3 });
  });

  it('does not print a topic that is not released', async () => {
    const hidden = await call(`/api/worksheets/${HIDDEN_TOPIC}?answers=1`);
    expect(hidden.status).toBe(404);
    const missing = await call('/api/worksheets/synthetic-topic-that-is-not-here');
    expect(missing.status).toBe(404);
  });

  it('holds the paper to a sensible length', async () => {
    const short = await (await call(`/api/worksheets/${TOPIC}?count=2`)).text();
    expect(short).toContain('What is one third of 12?');
    expect(short).not.toContain('What is two fifths of 25?');

    const zero = await (await call(`/api/worksheets/${TOPIC}?count=0`)).text();
    expect(zero).toContain('1 question');

    const huge = await (await call(`/api/worksheets/${TOPIC}?count=999`)).text();
    expect(huge).toContain('3 questions');
  });

  it('sends headers that stop the page being treated as anything else', async () => {
    const response = await call(`/api/worksheets/${TOPIC}`);
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-security-policy')).toContain("default-src 'none'");
  });
});
