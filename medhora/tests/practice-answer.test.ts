import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { createClient, type Client } from '@libsql/client';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWorker } from '../worker/index';
import type { Env } from '../worker/env';
import type { Question } from '../shared/questionGenerator';

let activeTestDb: Client;
vi.mock('../worker/db', () => ({
  getDb: () => ({
    execute: (...args: Parameters<Client['execute']>) => activeTestDb.execute(...args),
    close: () => {},
  }),
  dbHealthy: async () => true,
}));

function makeEnv(dbUrl: string): Env {
  return { ENVIRONMENT: 'test', TURSO_DATABASE_URL: dbUrl, FIREBASE_PROJECT_ID: 'test-project' };
}

async function applyMigrations(db: Client) {
  const files = [
    '0001_users_and_profiles.sql',
    '0002_subjects.sql',
    '0003_curriculum.sql',
    '0004_practice.sql',
    '0005_medhora_profiles.sql',
    '0006_guardian.sql',
    '0007_practice_questions.sql',
  ];
  for (const file of files) {
    const sql = readFileSync(join(process.cwd(), 'migrations', file), 'utf8');
    await db.executeMultiple(sql);
  }
}

describe('practice answer route', () => {
  let dir: string;
  let dbUrl: string;
  let db: Client;

  const verifyMock = async (token: string): Promise<string> => {
    if (token === 'child-token') return 'child-1';
    if (token === 'guardian-token') return 'guardian-1';
    throw new Error('Invalid token');
  };

  const worker = createWorker(verifyMock);

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'medhora-pa-'));
    dbUrl = `file:${join(dir, 'test.db')}`;
    db = createClient({ url: dbUrl });
    activeTestDb = db;
    await applyMigrations(db);
    await db.execute({ sql: `INSERT INTO users (uid, role, enabled) VALUES ('child-1', 'student', 1)`, args: [] });
    await db.execute({
      sql: `INSERT INTO medhora_profiles (uid, persona, full_name, age, primary_level, maths_pathway)
            VALUES ('child-1', 'student', 'Synthetic Child', 10, 4, NULL)`,
      args: [],
    });
    await db.execute({ sql: `INSERT INTO users (uid, role, enabled) VALUES ('guardian-1', 'guardian', 1)`, args: [] });
    await db.execute({
      sql: `INSERT INTO medhora_profiles (uid, persona, full_name, age, primary_level, maths_pathway)
            VALUES ('guardian-1', 'parent', 'Synthetic Guardian', 38, 1, NULL)`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO curriculum (id, subject, level, pathway, content_strand, sub_strand, topic, objective_code, objective_text)
            VALUES ('curriculum-1', 'mathematics', 4, 'common', 'Number and Algebra', NULL, 'Numbers up to 100', 'num-01', 'Read numbers')`,
      args: [],
    });
  });

  afterEach(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  async function linkAndConsent() {
    const statusRes = await worker.fetch(
      new Request('http://localhost/api/me/consent-status', { headers: { Authorization: 'Bearer child-token' } }),
      makeEnv(dbUrl),
    );
    const status = (await statusRes.json()) as { linkCode: string };
    await worker.fetch(
      new Request('http://localhost/api/guardian/link', {
        method: 'POST',
        headers: { Authorization: 'Bearer guardian-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: status.linkCode }),
      }),
      makeEnv(dbUrl),
    );
    await worker.fetch(
      new Request('http://localhost/api/guardian/consent', {
        method: 'POST',
        headers: { Authorization: 'Bearer guardian-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ learnerId: 'child-1', scope: 'all', granted: true }),
      }),
      makeEnv(dbUrl),
    );
  }

  async function nextQuestion(): Promise<{ attemptId: string; question: Question }> {
    const res = await worker.fetch(
      new Request('http://localhost/api/practice/next?curriculumId=curriculum-1', {
        headers: { Authorization: 'Bearer child-token' },
      }),
      makeEnv(dbUrl),
    );
    expect(res.status).toBe(200);
    return (await res.json()) as { attemptId: string; question: Question };
  }

  it('refuses wrong role with 403', async () => {
    const res = await worker.fetch(
      new Request('http://localhost/api/practice/answer', {
        method: 'POST',
        headers: { Authorization: 'Bearer guardian-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId: 'a1', curriculumId: 'curriculum-1', answer: '2' }),
      }),
      makeEnv(dbUrl),
    );
    expect(res.status).toBe(403);
  });

  it('refuses missing consent with 403 CONSENT_REQUIRED', async () => {
    const res = await worker.fetch(
      new Request('http://localhost/api/practice/answer', {
        method: 'POST',
        headers: { Authorization: 'Bearer child-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId: 'missing-consent-attempt', curriculumId: 'curriculum-1', answer: '2' }),
      }),
      makeEnv(dbUrl),
    );
    expect(res.status).toBe(403);
    const body = (await res.json()) as { code?: string };
    expect(body.code).toBe('CONSENT_REQUIRED');
  });

  it('refuses withdrawn consent and persists nothing', async () => {
    await linkAndConsent();
    const { attemptId } = await nextQuestion();
    // withdraw
    await worker.fetch(
      new Request('http://localhost/api/guardian/consent', {
        method: 'POST',
        headers: { Authorization: 'Bearer guardian-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ learnerId: 'child-1', scope: 'all', granted: false }),
      }),
      makeEnv(dbUrl),
    );
    const res = await worker.fetch(
      new Request('http://localhost/api/practice/answer', {
        method: 'POST',
        headers: { Authorization: 'Bearer child-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId, curriculumId: 'curriculum-1', answer: '2' }),
      }),
      makeEnv(dbUrl),
    );
    expect(res.status).toBe(403);
    const rows = await db.execute({ sql: `SELECT COUNT(*) AS c FROM practice_attempts WHERE id = ?`, args: [attemptId] });
    expect(Number(rows.rows[0]?.c)).toBe(0);
  });

  it('ignores a tampered question object from the browser', async () => {
    await linkAndConsent();
    const { attemptId, question } = await nextQuestion();
    const tampered = { ...question, answer: '999999' };
    const res = await worker.fetch(
      new Request('http://localhost/api/practice/answer', {
        method: 'POST',
        headers: { Authorization: 'Bearer child-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId, curriculumId: 'curriculum-1', answer: '999999', question: tampered }),
      }),
      makeEnv(dbUrl),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { outcome: string; correctAnswer: string };
    // stored answer is not 999999, so submitted answer is wrong
    expect(body.outcome).toBe('incorrect');
    expect(body.correctAnswer).toBe(question.answer);
    expect(body.correctAnswer).not.toBe('999999');
  });

  it('handles a duplicate submit', async () => {
    await linkAndConsent();
    const { attemptId, question } = await nextQuestion();
    const first = await worker.fetch(
      new Request('http://localhost/api/practice/answer', {
        method: 'POST',
        headers: { Authorization: 'Bearer child-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId, curriculumId: 'curriculum-1', answer: question.answer }),
      }),
      makeEnv(dbUrl),
    );
    expect(first.status).toBe(200);
    const firstBody = (await first.json()) as { duplicate: boolean; outcome: string };
    expect(firstBody.duplicate).toBe(false);
    expect(firstBody.outcome).toBe('correct');

    const second = await worker.fetch(
      new Request('http://localhost/api/practice/answer', {
        method: 'POST',
        headers: { Authorization: 'Bearer child-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId, curriculumId: 'curriculum-1', answer: question.answer }),
      }),
      makeEnv(dbUrl),
    );
    expect(second.status).toBe(200);
    const secondBody = (await second.json()) as { duplicate: boolean };
    expect(secondBody.duplicate).toBe(true);
  });

  it('normal success path returns correct outcome', async () => {
    await linkAndConsent();
    const { attemptId, question } = await nextQuestion();
    const res = await worker.fetch(
      new Request('http://localhost/api/practice/answer', {
        method: 'POST',
        headers: { Authorization: 'Bearer child-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId, curriculumId: 'curriculum-1', answer: question.answer }),
      }),
      makeEnv(dbUrl),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { outcome: string; duplicate: boolean; correctAnswer: string; steps: string[] };
    expect(body.outcome).toBe('correct');
    expect(body.duplicate).toBe(false);
    expect(body.correctAnswer).toBe(question.answer);
    expect(Array.isArray(body.steps)).toBe(true);
  });

  it('allows an answer when the users row is missing', async () => {
    await linkAndConsent();
    const { attemptId, question } = await nextQuestion();
    await db.execute({ sql: `DELETE FROM users WHERE uid = 'child-1'`, args: [] });
    const res = await worker.fetch(
      new Request('http://localhost/api/practice/answer', {
        method: 'POST',
        headers: { Authorization: 'Bearer child-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId, curriculumId: 'curriculum-1', answer: question.answer }),
      }),
      makeEnv(dbUrl),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { outcome: string };
    expect(body.outcome).toBe('correct');
  });

  it('refuses a disabled account with 403', async () => {
    await linkAndConsent();
    const { attemptId, question } = await nextQuestion();
    await db.execute({ sql: `UPDATE users SET enabled = 0 WHERE uid = 'child-1'`, args: [] });
    const res = await worker.fetch(
      new Request('http://localhost/api/practice/answer', {
        method: 'POST',
        headers: { Authorization: 'Bearer child-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId, curriculumId: 'curriculum-1', answer: question.answer }),
      }),
      makeEnv(dbUrl),
    );
    expect(res.status).toBe(403);
  });
});
