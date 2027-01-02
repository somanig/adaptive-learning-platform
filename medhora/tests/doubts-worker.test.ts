import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createClient, type Client } from '@libsql/client';
import { fallbackHintFor } from '../../api/tutor/hints';
import { DISTRESS_MESSAGE } from '../../api/tutor/safety';
import { handleDoubtRoute, listDoubts, MAX_DOUBTS_PER_DAY, submitDoubt } from '../worker/doubts';

// TASK-076. The doubt box runs against a real libsql database, so the redaction,
// the consent check, the daily cap, the stored row and the reviewer list are the
// same code that runs in the Worker.

const STUDENT = 'firebase-student-doubt';
const OTHER_STUDENT = 'firebase-student-other';

let dir = '';
let db: Client;

async function schema() {
  await db.batch([
    `CREATE TABLE medhora_profiles (uid TEXT PRIMARY KEY, persona TEXT)`,
    `CREATE TABLE guardian_links (guardian_user_id TEXT, learner_id TEXT, status TEXT)`,
    `CREATE TABLE consents (guardian_user_id TEXT, learner_id TEXT, scope TEXT, withdrawn_at TEXT)`,
    `CREATE TABLE feature_flags (key TEXT PRIMARY KEY, enabled INTEGER, scope TEXT)`,
    `CREATE TABLE tutor_exchanges (id TEXT PRIMARY KEY, at TEXT, request_id TEXT, intent TEXT, hint_level INTEGER,
       status TEXT, provider_id TEXT, model_version TEXT, was_blocked INTEGER, was_fallback INTEGER,
       pii_redacted INTEGER, distress_detected INTEGER)`,
    `CREATE TABLE tutor_hint_calls (caller_key TEXT, called_at TEXT)`,
    `CREATE TABLE practice_questions (attempt_id TEXT PRIMARY KEY, uid TEXT, curriculum_id TEXT, question_json TEXT)`,
    `CREATE TABLE student_doubts (id TEXT PRIMARY KEY, uid TEXT NOT NULL, message TEXT NOT NULL, hint TEXT NOT NULL,
       hint_source TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', distress INTEGER NOT NULL DEFAULT 0,
       pii_redacted INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  ], 'write');
}

async function linkWithConsent(uid: string, scope: 'practice' | 'all' | null = 'all') {
  await db.execute({ sql: `INSERT OR REPLACE INTO medhora_profiles (uid, persona) VALUES (?, 'student')`, args: [uid] });
  if (!scope) return;
  await db.execute({ sql: `INSERT INTO guardian_links (guardian_user_id, learner_id, status) VALUES ('guardian-1', ?, 'active')`, args: [uid] });
  await db.execute({ sql: `INSERT INTO consents (guardian_user_id, learner_id, scope, withdrawn_at) VALUES ('guardian-1', ?, ?, NULL)`, args: [uid, scope] });
}

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'medhora-doubts-'));
  db = createClient({ url: `file:${join(dir, 'doubts.db')}` });
  await schema();
});

afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('student doubt box', () => {
  it('gives a safe hint and keeps the doubt for a reviewer', async () => {
    await linkWithConsent(STUDENT);

    const result = await submitDoubt(db, STUDENT, '  I do not understand which operation to use  ');
    expect(result.status).toBe(201);
    const hint = String(result.body.hint);
    expect(hint).toBe(fallbackHintFor(1));
    expect(hint).not.toMatch(/\banswer is\b/i);

    const rows = await listDoubts(db);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ uid: STUDENT, message: 'I do not understand which operation to use', hintSource: 'stored' });
  });

  it('takes personal details out before storing the message', async () => {
    await linkWithConsent(STUDENT);

    const result = await submitDoubt(db, STUDENT, 'My email is a.b@example.com and my phone is 91234567.');
    expect(result.status).toBe(201);
    expect(result.body.piiRedacted).toBe(true);

    const rows = await listDoubts(db);
    expect(rows[0]!.message).toContain('[redacted-email]');
    expect(rows[0]!.message).toContain('[redacted-phone]');
    expect(rows[0]!.message).not.toContain('a.b@example.com');
    expect(rows[0]!.message).not.toContain('91234567');
    expect(rows[0]!.piiRedacted).toBe(true);
  });

  it('stops the maths help and gives the calm message when a child is distressed', async () => {
    await linkWithConsent(STUDENT);

    const result = await submitDoubt(db, STUDENT, 'I want to die, maths is too much');
    expect(result.status).toBe(201);
    expect(result.body.distress).toBe(true);
    expect(result.body.hint).toBe(DISTRESS_MESSAGE);
    expect(String(result.body.hint)).toMatch(/trusted adult/i);

    const rows = await listDoubts(db);
    expect(rows[0]!.distress).toBe(true);
  });

  it('refuses a doubt while a parent has not turned practice on', async () => {
    await linkWithConsent(STUDENT, null);

    const result = await submitDoubt(db, STUDENT, 'What is a fraction?');
    expect(result.status).toBe(403);
    expect(String(result.body.error)).toMatch(/parent or guardian/i);
    expect(await listDoubts(db)).toHaveLength(0);
  });

  it('refuses an empty doubt and one that is too long', async () => {
    await linkWithConsent(STUDENT);

    expect((await submitDoubt(db, STUDENT, '   ')).status).toBe(400);
    expect((await submitDoubt(db, STUDENT, undefined)).status).toBe(400);
    expect((await submitDoubt(db, STUDENT, 'x'.repeat(401))).status).toBe(400);
    expect(await listDoubts(db)).toHaveLength(0);
  });

  it('stops after the daily allowance', async () => {
    await linkWithConsent(STUDENT);
    const now = new Date('2027-01-02T02:00:00.000Z');
    for (let index = 0; index < MAX_DOUBTS_PER_DAY; index += 1) {
      const result = await submitDoubt(db, STUDENT, `Doubt ${index}`, { role: 'student', now: () => now });
      expect(result.status).toBe(201);
    }

    const blocked = await submitDoubt(db, STUDENT, 'One more doubt', { role: 'student', now: () => now });
    expect(blocked.status).toBe(429);
  });

  it('asks the tutor about the learner\'s own stored question and logs the exchange', async () => {
    await linkWithConsent(STUDENT);
    await db.execute({ sql: `INSERT INTO feature_flags (key, enabled, scope) VALUES ('tutor.enabled', 1, 'global')`, args: [] });
    await db.execute({
      sql: 'INSERT INTO practice_questions (attempt_id, uid, curriculum_id, question_json) VALUES (?, ?, ?, ?)',
      args: ['attempt-doubt-1', STUDENT, 'maths-p4', JSON.stringify({ text: 'Share 3 pizzas between 4 friends.', answer: '0.75', steps: ['Divide 3 by 4.'] })],
    });

    const result = await submitDoubt(db, STUDENT, 'How do I start this one?', { role: 'student' }, 'attempt-doubt-1');
    expect(result.status).toBe(201);
    expect(String(result.body.hint).length).toBeGreaterThan(0);

    const logged = await db.execute({ sql: 'SELECT COUNT(*) AS total FROM tutor_exchanges', args: [] });
    expect(Number(logged.rows[0]?.total)).toBe(1);
    const calls = await db.execute({ sql: 'SELECT COUNT(*) AS total FROM tutor_hint_calls', args: [] });
    expect(Number(calls.rows[0]?.total)).toBe(1);
  });

  it('does not ask the tutor about a question that belongs to someone else', async () => {
    await linkWithConsent(STUDENT);
    await db.execute({ sql: `INSERT INTO feature_flags (key, enabled, scope) VALUES ('tutor.enabled', 1, 'global')`, args: [] });
    await db.execute({
      sql: 'INSERT INTO practice_questions (attempt_id, uid, curriculum_id, question_json) VALUES (?, ?, ?, ?)',
      args: ['attempt-other', OTHER_STUDENT, 'maths-p4', JSON.stringify({ text: 'Share 3 pizzas.', answer: '0.75', steps: [] })],
    });

    const result = await submitDoubt(db, STUDENT, 'How do I start this one?', { role: 'student' }, 'attempt-other');
    expect(result.status).toBe(201);
    expect(result.body.hint).toBe(fallbackHintFor(1));

    const logged = await db.execute({ sql: 'SELECT COUNT(*) AS total FROM tutor_exchanges', args: [] });
    expect(Number(logged.rows[0]?.total)).toBe(0);
  });
});

describe('reviewer doubt list', () => {
  async function ask(uid: string, message: string, at: string) {
    await submitDoubt(db, uid, message, { role: 'student', now: () => new Date(at), newId: () => `${uid}-${at}` });
  }

  it('lists what students asked, newest first, for a reviewer', async () => {
    await linkWithConsent(STUDENT);
    await linkWithConsent(OTHER_STUDENT);
    await ask(STUDENT, 'Why do we flip the second fraction?', '2027-01-01T09:00:00.000Z');
    await ask(OTHER_STUDENT, 'What is a mixed number?', '2027-01-02T09:00:00.000Z');

    const url = new URL('https://medhora.test/api/doubts?limit=10');
    const response = await handleDoubtRoute(db, 'reviewer-1', url, new Request(url, { method: 'GET' }), { role: 'reviewer' });
    expect(response?.status).toBe(200);
    const body = await response!.json() as { doubts: Array<{ message: string }> };
    expect(body.doubts.map((doubt) => doubt.message)).toEqual([
      'What is a mixed number?',
      'Why do we flip the second fraction?',
    ]);
  });

  it('keeps the list away from a student and from a bad limit', async () => {
    const url = new URL('https://medhora.test/api/doubts');
    const asStudent = await handleDoubtRoute(db, STUDENT, url, new Request(url, { method: 'GET' }), { role: 'student' });
    expect(asStudent?.status).toBe(403);
    expect(await asStudent!.json()).toMatchObject({ error: 'Reviewer access required.' });

    const badLimit = new URL('https://medhora.test/api/doubts?limit=0');
    const asReviewer = await handleDoubtRoute(db, 'reviewer-1', badLimit, new Request(badLimit, { method: 'GET' }), { role: 'reviewer' });
    expect(asReviewer?.status).toBe(400);
  });

  it('accepts a posted doubt through the route', async () => {
    await linkWithConsent(STUDENT);
    const url = new URL('https://medhora.test/api/doubts');
    const response = await handleDoubtRoute(db, STUDENT, url, new Request(url, {
      method: 'POST',
      body: JSON.stringify({ message: 'I get lost when the numbers get big.' }),
    }), { role: 'student' });

    expect(response?.status).toBe(201);
    expect(await listDoubts(db)).toHaveLength(1);
  });
});
