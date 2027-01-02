import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient, type Client } from '@libsql/client';
import {
  displayNameProblem, normalizeDisplayName, rankCandidates, visibleBoard,
} from '../shared/streakBoard';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const STUDENT = 'synthetic-student-1';
const OTHER = 'synthetic-student-2';
const GUARDIAN = 'synthetic-guardian-1';
const OTHER_GUARDIAN = 'synthetic-guardian-2';

const env = {
  ENVIRONMENT: 'test',
  FIREBASE_PROJECT_ID: 'medhora-test-project',
  TURSO_DATABASE_URL: 'libsql://unused.example',
};

const worker = createWorker(async (token) => {
  if (token === 'student-token') return STUDENT;
  if (token === 'other-student-token') return OTHER;
  if (token === 'guardian-token') return GUARDIAN;
  if (token === 'other-guardian-token') return OTHER_GUARDIAN;
  throw new Error('Invalid token');
});

let db: Client;

function migration(...names: string[]) {
  return names.map((name) => readFileSync(join(__dirname, '..', 'migrations', name), 'utf8')).join('\n');
}

type SeedOptions = {
  consent?: boolean;
  persona?: string;
  guardianUid?: string;
  optedIn?: boolean;
  displayName?: string;
};

async function seedLearner(uid: string, options: SeedOptions = {}) {
  const {
    consent = true, persona = 'student', guardianUid = GUARDIAN,
    optedIn = false, displayName = 'Sunny S.',
  } = options;
  await db.execute({ sql: 'INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)', args: [uid, persona] });
  await db.execute({
    sql: `INSERT INTO medhora_profiles (uid, persona, full_name, age, primary_level, maths_pathway)
          VALUES (?, ?, 'Synthetic Learner', 10, 4, NULL)`,
    args: [uid, persona],
  });
  if (consent) {
    await db.execute({
      sql: `INSERT INTO guardian_links (id, guardian_user_id, learner_id, status)
            VALUES (?, ?, ?, 'active')`,
      args: [`link-${uid}`, guardianUid, uid],
    });
    await db.execute({
      sql: `INSERT INTO consents (id, learner_id, guardian_user_id, scope) VALUES (?, ?, ?, 'practice')`,
      args: [`consent-${uid}`, uid, guardianUid],
    });
  }
  if (optedIn) {
    await db.execute({
      sql: `INSERT INTO leaderboard_opt_ins (learner_id, guardian_user_id, display_name) VALUES (?, ?, ?)`,
      args: [uid, guardianUid, displayName],
    });
  }
}

async function seedGuardianAccount(uid: string) {
  await db.execute({ sql: 'INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)', args: [uid, 'guardian'] });
}

/** Days back from today in Singapore time, so a streak is easy to read in a test. */
async function seedPracticeDays(uid: string, daysAgo: number[]) {
  let index = 0;
  for (const days of daysAgo) {
    const offset = days === 0 ? '' : `, '-${days} days'`;
    await db.execute({
      sql: `INSERT INTO practice_attempts (id, uid, curriculum_id, question_json, difficulty, answer_text, outcome, created_at)
            VALUES (?, ?, 'curriculum-1', '{}', 'easy', '1', 'correct', datetime('now'${offset}))`,
      args: [`attempt-${uid}-${index}`, uid],
    });
    index += 1;
  }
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

beforeEach(async () => {
  db = createClient({ url: ':memory:' });
  await db.executeMultiple(migration(
    '0001_users_and_profiles.sql', '0003_curriculum.sql', '0004_practice.sql', '0005_medhora_profiles.sql',
    '0006_guardian.sql', '0017_teacher_accounts.sql', '0018_points_and_student_world.sql',
    '0024_streak_leaderboard.sql',
  ));
  vi.mocked(getDb).mockReturnValue({
    execute: db.execute.bind(db),
    batch: db.batch.bind(db),
    close: () => {},
  } as unknown as ReturnType<typeof getDb>);
});

describe('display names on the streak board', () => {
  it('keeps a friendly name and trims the spaces around it', () => {
    expect(normalizeDisplayName('  Sunny   S.  ')).toBe('Sunny S.');
    expect(displayNameProblem('Sunny S.')).toBeNull();
    expect(displayNameProblem('Amira')).toBeNull();
    expect(displayNameProblem("Nur A'isyah")).toBeNull();
  });

  it('refuses a name that is too short, too long, an email or a long number', () => {
    expect(displayNameProblem('A')).toContain('at least 2');
    expect(displayNameProblem('  ')).toContain('at least 2');
    expect(displayNameProblem('x'.repeat(21))).toContain('20 characters');
    expect(displayNameProblem('sunny@example.com')).toContain('email');
    expect(displayNameProblem('Child 12345')).toContain('long numbers');
    expect(displayNameProblem('Sunny!')).toContain('letters');
  });

  it('refuses a name that is not a string at all', () => {
    expect(displayNameProblem(undefined)).toContain('at least 2');
    expect(displayNameProblem(42)).toContain('at least 2');
  });
});

describe('ranking a streak board', () => {
  const candidates = [
    { learnerId: 'c', displayName: 'Charlie', streakDays: 5 },
    { learnerId: 'a', displayName: 'Amira', streakDays: 9 },
    { learnerId: 'b', displayName: 'Ben', streakDays: 5 },
    { learnerId: 'd', displayName: 'Dara', streakDays: 1 },
  ];

  it('ranks by days in a row, gives a tie the same rank and skips the places it uses', () => {
    const rows = rankCandidates(candidates, 'b');
    expect(rows.map((row) => [row.rank, row.displayName, row.streakDays])).toEqual([
      [1, 'Amira', 9],
      [2, 'Ben', 5],
      [2, 'Charlie', 5],
      [4, 'Dara', 1],
    ]);
    expect(rows.filter((row) => row.isYou).map((row) => row.displayName)).toEqual(['Ben']);
  });

  it('shows the top of the board plus the child own row when it falls below it', () => {
    const rows = rankCandidates(
      Array.from({ length: 25 }, (_, index) => ({
        learnerId: `learner-${index}`,
        displayName: `Learner ${index}`,
        streakDays: 30 - index,
      })),
      'learner-24',
    );
    const shown = visibleBoard(rows, 20);
    expect(shown).toHaveLength(21);
    expect(shown[shown.length - 1]!.displayName).toBe('Learner 24');
    expect(shown[shown.length - 1]!.rank).toBe(25);
  });

  it('never carries a learner id into a board row', () => {
    const rows = rankCandidates(candidates, 'a');
    expect(JSON.stringify(rows)).not.toContain('"learnerId"');
    expect(Object.keys(rows[0]!).sort()).toEqual(['displayName', 'isYou', 'rank', 'streakDays']);
  });
});

describe('the streak board a child sees', () => {
  it('is empty until a parent adds a child', async () => {
    await seedLearner(STUDENT);
    await seedPracticeDays(STUDENT, [0, 1, 2]);

    const response = await call('/api/world/leaderboard');
    expect(response.status).toBe(200);
    const payload = await response.json() as {
      rows: unknown[]; participants: number; you: { optedIn: boolean; streakDays: number; onBoard: boolean };
    };
    expect(payload.rows).toEqual([]);
    expect(payload.participants).toBe(0);
    expect(payload.you).toMatchObject({ optedIn: false, streakDays: 3, onBoard: false });
  });

  it('lists only children whose parent opted in, ranked by days in a row', async () => {
    await seedGuardianAccount(GUARDIAN);
    await seedLearner(STUDENT, { optedIn: true, displayName: 'Sunny S.' });
    await seedLearner(OTHER, { optedIn: true, displayName: 'Blue Bird' });
    await seedPracticeDays(STUDENT, [0, 1, 2]);
    await seedPracticeDays(OTHER, [0]);

    const response = await call('/api/world/leaderboard');
    const payload = await response.json() as {
      rows: { rank: number; displayName: string; streakDays: number; isYou: boolean }[];
      participants: number;
      you: { optedIn: boolean; displayName: string; rank: number; streakDays: number; onBoard: boolean };
    };

    expect(payload.rows.map((row) => [row.rank, row.displayName, row.streakDays, row.isYou])).toEqual([
      [1, 'Sunny S.', 3, true],
      [2, 'Blue Bird', 1, false],
    ]);
    expect(payload.participants).toBe(2);
    expect(payload.you).toMatchObject({ optedIn: true, displayName: 'Sunny S.', rank: 1, streakDays: 3, onBoard: true });
  });

  it('keeps a child off the board when practice consent is not active', async () => {
    await seedGuardianAccount(GUARDIAN);
    await seedLearner(STUDENT, { optedIn: true, displayName: 'Sunny S.' });
    await db.execute({ sql: 'DELETE FROM consents WHERE learner_id = ?', args: [STUDENT] });
    await seedPracticeDays(STUDENT, [0]);

    const payload = await (await call('/api/world/leaderboard')).json() as { rows: unknown[]; participants: number };
    expect(payload.rows).toEqual([]);
    expect(payload.participants).toBe(0);
  });

  it('hides a child again once the parent takes the opt-in back', async () => {
    await seedGuardianAccount(GUARDIAN);
    await seedLearner(STUDENT, { optedIn: true, displayName: 'Sunny S.' });
    await seedPracticeDays(STUDENT, [0]);
    expect((await (await call('/api/world/leaderboard')).json() as { participants: number }).participants).toBe(1);

    const off = await call('/api/guardian/leaderboard', {
      method: 'POST', token: 'guardian-token', body: { learnerId: STUDENT, optedIn: false },
    });
    expect(off.status).toBe(200);

    const payload = await (await call('/api/world/leaderboard')).json() as { participants: number; rows: unknown[] };
    expect(payload.participants).toBe(0);
    expect(payload.rows).toEqual([]);
  });

  it('publishes no name, id, points or answer from another child', async () => {
    await seedGuardianAccount(GUARDIAN);
    await seedLearner(STUDENT, { optedIn: true, displayName: 'Sunny S.' });
    await seedLearner(OTHER, { optedIn: true, displayName: 'Blue Bird' });
    await seedPracticeDays(OTHER, [0, 1]);

    const body = await (await call('/api/world/leaderboard')).text();
    expect(body).toContain('Blue Bird');
    expect(body).not.toContain(OTHER);
    expect(body).not.toContain('Synthetic Learner');
    expect(body).not.toContain('points');
    expect(body).not.toContain('accuracy');
  });

  it('stays a read-only screen: posting to it is not a board action', async () => {
    await seedLearner(STUDENT);
    const response = await call('/api/world/leaderboard', { method: 'POST', body: {} });
    expect(response.status).toBe(404);
  });
});

describe('a parent choosing to show a child on the board', () => {
  beforeEach(async () => {
    await seedGuardianAccount(GUARDIAN);
    await seedGuardianAccount(OTHER_GUARDIAN);
    await seedLearner(STUDENT);
  });

  it('adds the child with the display name the parent typed', async () => {
    const response = await call('/api/guardian/leaderboard', {
      method: 'POST', token: 'guardian-token',
      body: { learnerId: STUDENT, optedIn: true, displayName: '  Sunny   S. ' },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, optedIn: true, displayName: 'Sunny S.' });

    const children = await (await call('/api/guardian/children', { token: 'guardian-token' })).json() as {
      children: { learnerId: string; leaderboard: { optedIn: boolean; displayName: string | null } }[];
    };
    expect(children.children[0]!.leaderboard).toEqual({ optedIn: true, displayName: 'Sunny S.' });
  });

  it('refuses a display name that leaks an email or a long number', async () => {
    for (const displayName of ['sunny@example.com', 'Child 12345', 'A']) {
      const response = await call('/api/guardian/leaderboard', {
        method: 'POST', token: 'guardian-token', body: { learnerId: STUDENT, optedIn: true, displayName },
      });
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ code: 'DISPLAY_NAME_INVALID' });
    }
    const rows = await db.execute({ sql: 'SELECT COUNT(*) AS total FROM leaderboard_opt_ins', args: [] });
    expect(Number(rows.rows[0]!.total)).toBe(0);
  });

  it('needs practice consent before a child can go on the board', async () => {
    await db.execute({ sql: 'DELETE FROM consents WHERE learner_id = ?', args: [STUDENT] });
    const response = await call('/api/guardian/leaderboard', {
      method: 'POST', token: 'guardian-token', body: { learnerId: STUDENT, optedIn: true, displayName: 'Sunny S.' },
    });
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: 'CONSENT_REQUIRED' });
  });

  it('refuses a guardian who is not linked to the child', async () => {
    const response = await call('/api/guardian/leaderboard', {
      method: 'POST', token: 'other-guardian-token',
      body: { learnerId: STUDENT, optedIn: true, displayName: 'Sunny S.' },
    });
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining('No active guardian link') });
  });

  it('refuses a student account on the parent route', async () => {
    const response = await call('/api/guardian/leaderboard', {
      method: 'POST', token: 'student-token',
      body: { learnerId: STUDENT, optedIn: true, displayName: 'Sunny S.' },
    });
    expect(response.status).toBe(403);
  });

  it('rejects a body that is missing the learner or the yes/no answer', async () => {
    const missing = await call('/api/guardian/leaderboard', {
      method: 'POST', token: 'guardian-token', body: { optedIn: true, displayName: 'Sunny S.' },
    });
    expect(missing.status).toBe(400);
    const wrongType = await call('/api/guardian/leaderboard', {
      method: 'POST', token: 'guardian-token', body: { learnerId: STUDENT, optedIn: 'yes' },
    });
    expect(wrongType.status).toBe(400);
  });

  it('lets a parent rename a child who is already on the board', async () => {
    await call('/api/guardian/leaderboard', {
      method: 'POST', token: 'guardian-token', body: { learnerId: STUDENT, optedIn: true, displayName: 'Sunny S.' },
    });
    const renamed = await call('/api/guardian/leaderboard', {
      method: 'POST', token: 'guardian-token', body: { learnerId: STUDENT, optedIn: true, displayName: 'Sunflower' },
    });
    expect(renamed.status).toBe(200);
    const rows = await db.execute({
      sql: 'SELECT COUNT(*) AS total FROM leaderboard_opt_ins WHERE learner_id = ?', args: [STUDENT],
    });
    expect(Number(rows.rows[0]!.total)).toBe(1);
    expect(await (await call('/api/world/leaderboard')).json()).toMatchObject({
      rows: [{ displayName: 'Sunflower' }],
    });
  });

  it('keeps the board off for a child whose parent said no from the start', async () => {
    const children = await (await call('/api/guardian/children', { token: 'guardian-token' })).json() as {
      children: { leaderboard: { optedIn: boolean; displayName: string | null } }[];
    };
    expect(children.children[0]!.leaderboard).toEqual({ optedIn: false, displayName: null });
  });
});
