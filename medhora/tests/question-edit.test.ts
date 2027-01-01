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

let dir: string;
let raw: Client;
let dbShim: { execute: Client['execute']; batch: Client['batch']; close: () => void };
let worker: ReturnType<typeof createWorker>;

async function applyMigrations() {
  for (const file of ['0001_users_and_profiles.sql', '0009_content_review_release.sql']) {
    const sql = readFileSync(join(process.cwd(), 'migrations', file), 'utf8');
    await raw.executeMultiple(sql);
  }
}

async function seedUser(uid: string, role: string, enabled = 1) {
  await raw.execute({ sql: 'INSERT INTO users(uid,role,enabled) VALUES(?,?,?)', args: [uid, role, enabled] });
}

async function seedTopic(id: string, digest = 'v1', released = false) {
  await raw.execute({
    sql: `INSERT INTO topics(id,objective_id,digest,objective_json,question_count,release_digest,published_by,published_at)
      VALUES(?,?,?,?,?,?,?,?)`,
    args: [id, 'objective-' + id, digest, JSON.stringify({ title: 'Synthetic topic ' + id }), 1,
      released ? digest : null, released ? 'firebase-admin-1' : null, released ? new Date().toISOString() : null],
  });
}

async function seedQuestion(topicId: string, id: string) {
  const publicJson = JSON.stringify({
    questionId: id, stem: 'Old stem', optionsPublic: ['A', 'B'], hintsSafe: { L0: 'Old hint' },
    format: 'numeric', publicationStatus: 'published', quarantineStatus: 'none',
    requiresHumanReview: false, isActive: true,
  });
  const privateJson = JSON.stringify({
    evaluator: { evaluatorId: 'e', evaluatorVersion: '1.0', evaluatorType: 'deterministic_numeric', canonicalAnswer: 'A', allowEquivalentForms: true },
    explanation: 'exp',
  });
  const reviewJson = JSON.stringify({
    prompt: 'Old stem', answer: 'A', options: ['A', 'B'], hintLadder: { L0: 'Old hint' },
    workedSolution: 'ws',
  });
  await raw.execute({
    sql: `INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example)
      VALUES(?,?,?,?,?,?,?,?,?,?,0)`,
    args: [id, topicId, 'v1', 1, 'guided_practice', 5, publicJson, privateJson, reviewJson, 1],
  });
}

function request(path: string, method = 'GET', body?: unknown, token?: string) {
  return new Request('https://medhora.test' + path, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'medhora-qedit-'));
  raw = createClient({ url: 'file:' + join(dir, 'qedit.db') });
  await applyMigrations();
  dbShim = {
    execute: (input) => raw.execute(input),
    batch: (statements, mode) => raw.batch(statements, mode),
    close: () => {},
  };
  vi.mocked(getDb).mockReturnValue(dbShim as unknown as ReturnType<typeof getDb>);
  worker = createWorker(async (token) => {
    if (token === 'admin-token') return 'firebase-admin-1';
    if (token === 'student-token') return 'firebase-student-1';
    throw new Error('Invalid token');
  });
});

afterAll(() => {
  raw.close();
  rmSync(dir, { recursive: true, force: true });
});

beforeEach(async () => {
  await raw.execute('DELETE FROM review_events');
  await raw.execute('DELETE FROM questions');
  await raw.execute('DELETE FROM topics');
  await raw.execute('DELETE FROM users');
  await seedUser('firebase-admin-1', 'admin', 1);
  await seedUser('firebase-student-1', 'student', 1);
});

describe('admin question edit route', () => {
  it('returns 401 without a token', async () => {
    await seedTopic('t1', 'v1', true);
    await seedQuestion('t1', 'q1');
    const response = await worker.fetch(request('/api/admin/questions/q1', 'PATCH', { stem: 'New' }), {
      ENVIRONMENT: 'test', FIREBASE_PROJECT_ID: 'medhora-test-project', TURSO_DATABASE_URL: 'libsql://test.example',
    });
    expect(response.status).toBe(401);
  });

  it('returns 403 for a non-admin', async () => {
    await seedTopic('t1', 'v1', true);
    await seedQuestion('t1', 'q1');
    const response = await worker.fetch(request('/api/admin/questions/q1', 'PATCH', { stem: 'New' }, 'student-token'), {
      ENVIRONMENT: 'test', FIREBASE_PROJECT_ID: 'medhora-test-project', TURSO_DATABASE_URL: 'libsql://test.example',
    });
    expect(response.status).toBe(403);
  });

  it('edits a question, opens a new review pass and withdraws the topic', async () => {
    await seedTopic('t1', 'v1', true);
    await seedQuestion('t1', 'q1');
    const response = await worker.fetch(request('/api/admin/questions/q1', 'PATCH', {
      stem: 'New stem', options: ['X', 'Y'], correctAnswer: 'X', hint: 'New hint',
    }, 'admin-token'), {
      ENVIRONMENT: 'test', FIREBASE_PROJECT_ID: 'medhora-test-project', TURSO_DATABASE_URL: 'libsql://test.example',
    });
    expect(response.status).toBe(200);
    const body = await response.json() as any;
    expect(body.updated).toBe(true);
    expect(body.released).toBe(false);
    expect(body.reviewPass).toBe(2);

    const q = await raw.execute({ sql: 'SELECT content_review_pass, public_json, private_json, review_json FROM questions WHERE id=?', args: ['q1'] });
    const row = q.rows[0] as any;
    expect(Number(row.content_review_pass)).toBe(2);
    const publicData = JSON.parse(row.public_json);
    const reviewData = JSON.parse(row.review_json);
    const privateData = JSON.parse(row.private_json);
    expect(publicData.stem).toBe('New stem');
    expect(reviewData.prompt).toBe('New stem');
    expect(reviewData.options).toEqual(['X', 'Y']);
    expect(reviewData.answer).toBe('X');
    expect(privateData.evaluator.canonicalAnswer).toBe('X');
    expect(reviewData.hintLadder.L0).toBe('New hint');

    const t = await raw.execute({ sql: 'SELECT release_digest FROM topics WHERE id=?', args: ['t1'] });
    expect((t.rows[0] as any).release_digest).toBeNull();

    const events = await raw.execute({ sql: 'SELECT COUNT(*) AS c FROM review_events WHERE question_id=? AND action=?', args: ['q1', 'admin_edit'] });
    expect(Number((events.rows[0] as any).c)).toBe(1);
  });

  it('rolls back when the audit insert fails', async () => {
    await seedTopic('t1', 'v1', true);
    await seedQuestion('t1', 'q1');
    // Force the audit insert inside the batch to fail on the real database.
    await raw.execute(`CREATE TRIGGER fail_admin_edit BEFORE INSERT ON review_events
      WHEN NEW.action = 'admin_edit' BEGIN SELECT RAISE(ABORT, 'audit failed'); END`);
    try {
      const response = await worker.fetch(request('/api/admin/questions/q1', 'PATCH', { stem: 'New stem' }, 'admin-token'), {
        ENVIRONMENT: 'test', FIREBASE_PROJECT_ID: 'medhora-test-project', TURSO_DATABASE_URL: 'libsql://test.example',
      });
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ error: 'Question could not be saved.' });
    } finally {
      await raw.execute('DROP TRIGGER fail_admin_edit');
    }

    const q = await raw.execute({ sql: 'SELECT content_review_pass, review_json FROM questions WHERE id=?', args: ['q1'] });
    const row = q.rows[0] as any;
    expect(Number(row.content_review_pass)).toBe(1);
    expect(JSON.parse(row.review_json).prompt).toBe('Old stem');

    const t = await raw.execute({ sql: 'SELECT release_digest FROM topics WHERE id=?', args: ['t1'] });
    expect((t.rows[0] as any).release_digest).toBe('v1');
  });
});
