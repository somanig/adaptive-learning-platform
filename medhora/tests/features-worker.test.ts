import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { createClient, type Client } from '@libsql/client';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWorker } from '../worker/index';
import type { Env } from '../worker/env';

let activeTestDb: Client;
vi.mock('../worker/db', () => ({
  getDb: () => ({
    execute: (...args: Parameters<Client['execute']>) => activeTestDb.execute(...args),
    close: () => {},
  }),
  dbHealthy: async () => true,
}));

const MIGRATIONS = [
  '0001_users_and_profiles.sql',
  '0002_subjects.sql',
  '0003_curriculum.sql',
  '0004_practice.sql',
  '0005_medhora_profiles.sql',
  '0006_guardian.sql',
  '0007_learning_features.sql',
];

function makeEnv(dbUrl: string): Env {
  return {
    ENVIRONMENT: 'test',
    TURSO_DATABASE_URL: dbUrl,
    FIREBASE_PROJECT_ID: 'test-project',
  };
}

describe('learning feature worker routes', () => {
  let dir: string;
  let dbUrl: string;
  let db: Client;

  const tokens: Record<string, string> = {
    'learner-token': 'learner-1',
    'second-token': 'learner-2',
    'third-token': 'learner-3',
    'fourth-token': 'learner-4',
    'fifth-token': 'learner-5',
    'sixth-token': 'learner-6',
    'teacher-token': 'teacher-1',
    'admin-token': 'admin-1',
  };
  const verifyMock = async (token: string): Promise<string> => {
    const uid = tokens[token];
    if (!uid) throw new Error('Invalid token');
    return uid;
  };
  const worker = createWorker(verifyMock);

  function call(path: string, init: RequestInit & { token?: string } = {}): Promise<Response> {
    const { token, ...rest } = init;
    return worker.fetch(
      new Request(`http://localhost${path}`, {
        ...rest,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(rest.headers ?? {}),
        },
      }),
      makeEnv(dbUrl),
    );
  }

  async function addLearner(uid: string, level: number, persona = 'student') {
    await db.execute({ sql: `INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)`, args: [uid, persona === 'teacher' ? 'parent' : persona] });
    await db.execute({
      sql: `INSERT INTO medhora_profiles (uid, persona, full_name, age, primary_level, maths_pathway, practise_as_student)
            VALUES (?, ?, ?, 10, ?, ?, 1)`,
      args: [uid, persona, `Learner ${uid}`, level, level >= 5 ? 'standard' : null],
    });
  }

  async function grantConsent(learnerUid: string) {
    await db.execute({
      sql: `INSERT INTO guardian_links (id, guardian_user_id, learner_id, status) VALUES (?, 'guardian-1', ?, 'active')`,
      args: [crypto.randomUUID(), learnerUid],
    });
    await db.execute({
      sql: `INSERT INTO consents (id, learner_id, guardian_user_id, scope) VALUES (?, ?, 'guardian-1', 'practice')`,
      args: [crypto.randomUUID(), learnerUid],
    });
  }

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'medhora-features-'));
    dbUrl = `file:${join(dir, 'test.db')}`;
    db = createClient({ url: dbUrl });
    activeTestDb = db;
    for (const file of MIGRATIONS) {
      await db.executeMultiple(readFileSync(join(process.cwd(), 'migrations', file), 'utf8'));
    }
    await addLearner('learner-1', 4);
    await addLearner('learner-2', 4);
    await addLearner('learner-3', 4);
    await addLearner('learner-4', 4);
    await addLearner('learner-5', 4);
    await addLearner('learner-6', 4);
    await addLearner('teacher-1', 4, 'teacher');
    await addLearner('admin-1', 4, 'teacher');
    await db.execute({ sql: `INSERT INTO users (uid, role, enabled) VALUES ('admin-1', 'admin', 1) ON CONFLICT(uid) DO UPDATE SET role = 'admin'`, args: [] });
    await db.execute({ sql: `INSERT INTO users (uid, role, enabled) VALUES ('guardian-1', 'guardian', 1)`, args: [] });
    await grantConsent('learner-1');
  });

  afterEach(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('requires a signed-in learner for the new routes', async () => {
    const res = await call('/api/learning/materials');
    expect(res.status).toBe(401);
  });

  it('serves lessons, worked examples and the practice methods for the saved level', async () => {
    const res = await call('/api/learning/materials', { token: 'learner-token' });
    expect(res.status).toBe(200);
    const data = await res.json() as {
      level: number;
      methods: { method: string }[];
      lessons: { level: number; url: string; title: string }[];
      examples: { level: number; steps: string[] }[];
    };
    expect(data.level).toBe(4);
    expect(data.methods.map((entry) => entry.method)).toEqual(['practice', 'check', 'worked', 'video']);
    expect(data.lessons.length).toBeGreaterThan(0);
    expect(data.lessons.every((lesson) => lesson.level === 4)).toBe(true);
    expect(data.lessons[0]!.url.startsWith('https://')).toBe(true);
    expect(data.examples[0]!.steps.length).toBeGreaterThan(0);
  });

  it('records a calm session and awards one coin per minute, capped at ten', async () => {
    const short = await call('/api/calm/complete', { method: 'POST', token: 'learner-token', body: JSON.stringify({ seconds: 180 }) });
    expect(short.status).toBe(200);
    expect(await short.json()).toMatchObject({ coinsEarned: 3, coins: 3, calmMinutesThisWeek: 3 });

    const long = await call('/api/calm/complete', { method: 'POST', token: 'learner-token', body: JSON.stringify({ seconds: 1800 }) });
    expect(await long.json()).toMatchObject({ coinsEarned: 10, coins: 13 });

    const invalid = await call('/api/calm/complete', { method: 'POST', token: 'learner-token', body: JSON.stringify({ seconds: 2 }) });
    expect(invalid.status).toBe(400);
  });

  it('adopts a pet with earned coins and refuses when the learner is short', async () => {
    const refused = await call('/api/rewards/pets/pet-lumi/buy', { method: 'POST', token: 'second-token' });
    expect(refused.status).toBe(400);

    await call('/api/calm/complete', { method: 'POST', token: 'learner-token', body: JSON.stringify({ seconds: 360 }) });
    const bought = await call('/api/rewards/pets/pet-lumi/buy', { method: 'POST', token: 'learner-token' });
    expect(bought.status).toBe(200);
    expect(await bought.json()).toMatchObject({ owned: true, coins: 0 });

    const again = await call('/api/rewards/pets/pet-lumi/buy', { method: 'POST', token: 'learner-token' });
    expect(again.status).toBe(409);

    const rewards = await call('/api/rewards', { token: 'learner-token' });
    const data = await rewards.json() as { pets: { id: string; owned: boolean }[]; coins: number };
    expect(data.coins).toBe(0);
    expect(data.pets.find((pet) => pet.id === 'pet-lumi')?.owned).toBe(true);
  });

  it('keeps a study circle to five friends and refuses an invite beyond it', async () => {
    const mine = await call('/api/study', { token: 'learner-token' });
    const overview = await mine.json() as { code: string; maxFriends: number };
    expect(overview.maxFriends).toBe(5);
    expect(overview.code).toHaveLength(6);

    const pairs: [string, string][] = [
      ['second-token', 'learner-2'],
      ['third-token', 'learner-3'],
      ['fourth-token', 'learner-4'],
      ['fifth-token', 'learner-5'],
      ['sixth-token', 'learner-6'],
    ];
    for (const [token] of pairs) {
      const theirs = await call('/api/study', { token });
      const theirCode = (await theirs.json() as { code: string }).code;
      const invite = await call('/api/study/friends', { method: 'POST', token: 'learner-token', body: JSON.stringify({ code: theirCode }) });
      expect(invite.status).toBe(200);
      const waiting = await call('/api/study', { token });
      const incoming = (await waiting.json() as { incoming: { id: string; uid: string }[] }).incoming;
      const inviteRow = incoming.find((row) => row.uid === 'learner-1');
      expect(inviteRow).toBeTruthy();
      const accepted = await call('/api/study/friends/respond', {
        method: 'POST',
        token,
        body: JSON.stringify({ id: inviteRow!.id, accept: true }),
      });
      expect(accepted.status).toBe(200);
    }

    const circle = await call('/api/study', { token: 'learner-token' });
    const circleData = await circle.json() as { friends: { name: string }[] };
    expect(circleData.friends).toHaveLength(5);

    // A sixth learner cannot be added once the circle is full.
    await addLearner('learner-7', 4);
    await db.execute({ sql: `INSERT INTO friend_codes (uid, code) VALUES ('learner-7', 'ABCDEF')`, args: [] });
    const overflow = await call('/api/study/friends', {
      method: 'POST',
      token: 'learner-token',
      body: JSON.stringify({ code: 'ABCDEF' }),
    });
    expect(overflow.status).toBe(400);
    expect((await overflow.json() as { error: string }).error).toContain('5');
  });

  it('creates a study room and keeps its messages to members', async () => {
    const created = await call('/api/study/rooms', {
      method: 'POST',
      token: 'learner-token',
      body: JSON.stringify({ name: 'Fractions club', topic: 'Fractions' }),
    });
    expect(created.status).toBe(200);
    const room = (await created.json() as { room: { id: string; code: string } }).room;

    const outsider = await call(`/api/study/rooms/${room.id}`, { token: 'second-token' });
    expect(outsider.status).toBe(403);

    const joined = await call('/api/study/rooms/join', {
      method: 'POST',
      token: 'second-token',
      body: JSON.stringify({ code: room.code }),
    });
    expect(joined.status).toBe(200);

    const sent = await call(`/api/study/rooms/${room.id}`, {
      method: 'POST',
      token: 'second-token',
      body: JSON.stringify({ body: 'Shall we try question 3?' }),
    });
    expect(sent.status).toBe(200);
    const detail = await sent.json() as { messages: { body: string; name: string }[]; room: { members: number } };
    expect(detail.room.members).toBe(2);
    expect(detail.messages.at(-1)?.body).toBe('Shall we try question 3?');
  });

  it('shows learners their own audience of updates and lets a teacher post one', async () => {
    const learnerFeed = await call('/api/updates', { token: 'learner-token' });
    const learnerData = await learnerFeed.json() as { canPost: boolean; updates: { audience: string; kind: string }[] };
    expect(learnerData.canPost).toBe(false);
    expect(learnerData.updates.every((entry) => entry.audience === 'all' || entry.audience === 'student')).toBe(true);
    expect(learnerData.updates.some((entry) => entry.kind === 'upcoming')).toBe(true);

    const refused = await call('/api/updates', {
      method: 'POST',
      token: 'learner-token',
      body: JSON.stringify({ title: 'Nope', body: 'Learners cannot post.', audience: 'all', kind: 'update' }),
    });
    expect(refused.status).toBe(403);

    const posted = await call('/api/updates', {
      method: 'POST',
      token: 'teacher-token',
      body: JSON.stringify({ title: 'Fractions check', body: 'Bring your workbook on Friday.', audience: 'student', kind: 'upcoming' }),
    });
    expect(posted.status).toBe(200);

    const refreshed = await call('/api/updates', { token: 'learner-token' });
    const refreshedData = await refreshed.json() as { updates: { title: string }[] };
    expect(refreshedData.updates.some((entry) => entry.title === 'Fractions check')).toBe(true);
  });

  it('records a donation pledge and only an administrator can verify it', async () => {
    const pledged = await call('/api/donations', {
      method: 'POST',
      token: 'learner-token',
      body: JSON.stringify({ amountCents: 1000, note: 'Thank you' }),
    });
    expect(pledged.status).toBe(200);
    const donation = (await pledged.json() as { donation: { id: string; status: string; reference: string } }).donation;
    expect(donation.status).toBe('pledged');
    expect(donation.reference.startsWith('MED-')).toBe(true);

    const refused = await call(`/api/donations/${donation.id}/verify`, { method: 'POST', token: 'teacher-token' });
    expect(refused.status).toBe(403);

    const verified = await call(`/api/donations/${donation.id}/verify`, { method: 'POST', token: 'admin-token' });
    expect(verified.status).toBe(200);

    const list = await call('/api/donations', { token: 'learner-token' });
    const listData = await list.json() as { canVerify: boolean; donations: { status: string }[] };
    expect(listData.canVerify).toBe(false);
    expect(listData.donations[0]!.status).toBe('verified');
  });

  it('answers a tutor question with a worked example, but only with guardian consent', async () => {
    const blocked = await call('/api/tutor/ask', {
      method: 'POST',
      token: 'second-token',
      body: JSON.stringify({ question: 'How do I add fractions?' }),
    });
    expect(blocked.status).toBe(403);

    const answered = await call('/api/tutor/ask', {
      method: 'POST',
      token: 'learner-token',
      body: JSON.stringify({ question: 'How do I find three quarters of twenty?' }),
    });
    expect(answered.status).toBe(200);
    const data = await answered.json() as { answer: string; matched: boolean };
    expect(data.matched).toBe(true);
    expect(data.answer).toContain('3/4 of 20');
  });

  it('locks a learner role and lets a parent switch to the teacher view', async () => {
    const locked = await call('/api/me/persona', {
      method: 'POST',
      token: 'learner-token',
      body: JSON.stringify({ persona: 'teacher' }),
    });
    expect(locked.status).toBe(403);
    expect((await locked.json() as { error: string }).error).toContain('learner account cannot change its role');

    const parent = await call('/api/me/persona', {
      method: 'POST',
      token: 'teacher-token',
      body: JSON.stringify({ persona: 'parent' }),
    });
    expect(parent.status).toBe(200);
    const back = await call('/api/me/persona', {
      method: 'POST',
      token: 'teacher-token',
      body: JSON.stringify({ persona: 'teacher' }),
    });
    expect(back.status).toBe(200);
  });

  it('reports access flags so the shell can show the teacher and admin entries', async () => {
    const learner = await call('/api/me/access', { token: 'learner-token' });
    expect(await learner.json()).toMatchObject({ persona: 'student', canSwitchPersona: false, canPractise: true, isAdmin: false });

    const teacher = await call('/api/me/access', { token: 'teacher-token' });
    expect(await teacher.json()).toMatchObject({ persona: 'teacher', canSwitchPersona: true });

    const admin = await call('/api/me/access', { token: 'admin-token' });
    expect(await admin.json()).toMatchObject({ isAdmin: true });
  });
});
