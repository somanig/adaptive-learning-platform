import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient, type Client } from '@libsql/client';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const PARENT = 'synthetic-parent-1';
const OTHER_PARENT = 'synthetic-parent-2';
const THIRD_PARENT = 'synthetic-parent-3';
const TEACHER = 'synthetic-teacher-1';
const STUDENT = 'synthetic-student-1';
const ADMIN = 'synthetic-admin-1';
const CHILD = 'synthetic-child-1';

const env = {
  ENVIRONMENT: 'test',
  FIREBASE_PROJECT_ID: 'medhora-test-project',
  TURSO_DATABASE_URL: 'libsql://unused.example',
};

const worker = createWorker(async (token) => {
  if (token === 'parent-token') return PARENT;
  if (token === 'other-parent-token') return OTHER_PARENT;
  if (token === 'third-parent-token') return THIRD_PARENT;
  if (token === 'teacher-token') return TEACHER;
  if (token === 'student-token') return STUDENT;
  if (token === 'admin-token') return ADMIN;
  throw new Error('Invalid token');
});

let db: Client;

function migration(...names: string[]) {
  return names.map((name) => readFileSync(join(__dirname, '..', 'migrations', name), 'utf8')).join('\n');
}

function call(path: string, init: { method?: string; body?: unknown; token?: string } = {}) {
  const token = init.token ?? 'parent-token';
  return worker.fetch(new Request(`https://medhora.test${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  }), env);
}

async function seedPerson(uid: string, persona: 'parent' | 'student' | 'teacher', name: string) {
  await db.execute({ sql: 'INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)', args: [uid, 'student'] });
  await db.execute({
    sql: `INSERT INTO medhora_profiles (uid, persona, full_name, age, primary_level, maths_pathway)
          VALUES (?, ?, ?, 35, 4, NULL)`,
    args: [uid, persona, name],
  });
}

async function linkChild(guardianUid: string) {
  await db.execute({
    sql: `INSERT INTO guardian_links (id, guardian_user_id, learner_id, status)
          VALUES (?, ?, ?, 'active')`,
    args: [crypto.randomUUID(), guardianUid, CHILD],
  });
}

async function issueCode(token = 'parent-token'): Promise<string> {
  const response = await call('/api/referrals/code', { method: 'POST', token });
  const body = await response.json() as { code: string };
  return body.code;
}

async function promote(token = 'admin-token') {
  const response = await call('/api/admin/referrals/promote', { method: 'POST', token });
  return { status: response.status, body: await response.json() as { qualified: number; rewarded: number; monthsGranted: number } };
}

beforeEach(async () => {
  db = createClient({ url: ':memory:' });
  await db.executeMultiple(migration(
    '0001_users_and_profiles.sql',
    '0005_medhora_profiles.sql',
    '0006_guardian.sql',
    '0028_referrals.sql',
  ));
  await db.execute({ sql: 'INSERT INTO users (uid, role, enabled) VALUES (?, ?, 1)', args: [ADMIN, 'admin'] });
  await seedPerson(PARENT, 'parent', 'Synthetic Parent One');
  await seedPerson(OTHER_PARENT, 'parent', 'Synthetic Parent Two');
  await seedPerson(THIRD_PARENT, 'parent', 'Synthetic Parent Three');
  await seedPerson(TEACHER, 'teacher', 'Synthetic Teacher');
  await seedPerson(STUDENT, 'student', 'Synthetic Learner');
  vi.mocked(getDb).mockReturnValue({
    execute: db.execute.bind(db),
    batch: db.batch.bind(db),
    close: () => {},
  } as unknown as ReturnType<typeof getDb>);
});

describe('parent referral program', () => {
  it('issues one code per parent and returns the same code on a repeat call', async () => {
    const first = await call('/api/referrals/code', { method: 'POST' });
    expect(first.status).toBe(201);
    const created = await first.json() as { code: string; created: boolean };
    expect(created.created).toBe(true);
    expect(created.code).toMatch(/^[A-Z2-9]{7}$/);

    const again = await call('/api/referrals/code', { method: 'POST' });
    expect(again.status).toBe(200);
    expect(await again.json()).toMatchObject({ code: created.code, created: false });
  });

  it('moves a referral from pending to qualified to rewarded', async () => {
    const code = await issueCode();

    const redeemed = await call('/api/referrals/redeem', {
      method: 'POST', body: { code: code.toLowerCase() }, token: 'other-parent-token',
    });
    expect(redeemed.status).toBe(201);
    expect(await redeemed.json()).toMatchObject({ referral: { state: 'pending' }, created: true });

    const pendingView = await (await call('/api/referrals')).json() as {
      referrals: Array<{ state: string }>; counts: { pending: number };
    };
    expect(pendingView.referrals.map((entry) => entry.state)).toEqual(['pending']);
    expect(pendingView.counts.pending).toBe(1);

    const firstPass = await promote();
    expect(firstPass.body).toEqual({ qualified: 0, rewarded: 0, monthsGranted: 0 });

    await linkChild(OTHER_PARENT);
    const secondPass = await promote();
    expect(secondPass.body).toEqual({ qualified: 1, rewarded: 0, monthsGranted: 0 });

    const qualifiedView = await (await call('/api/referrals')).json() as {
      referrals: Array<{ state: string; qualifiedAt: string | null }>; counts: { qualified: number };
    };
    expect(qualifiedView.referrals[0]?.state).toBe('qualified');
    expect(qualifiedView.referrals[0]?.qualifiedAt).not.toBeNull();
    expect(qualifiedView.counts.qualified).toBe(1);

    const thirdPass = await promote();
    expect(thirdPass.body).toEqual({ qualified: 0, rewarded: 1, monthsGranted: 1 });

    const rewardedView = await (await call('/api/referrals')).json() as {
      referrals: Array<{ state: string; rewardMonths: number; rewardedAt: string | null }>;
      counts: { rewarded: number; monthsGranted: number };
    };
    expect(rewardedView.referrals[0]?.state).toBe('rewarded');
    expect(rewardedView.referrals[0]?.rewardMonths).toBe(1);
    expect(rewardedView.referrals[0]?.rewardedAt).not.toBeNull();
    expect(rewardedView.counts).toMatchObject({ rewarded: 1, monthsGranted: 1 });
  });

  it('does not pay out twice when the pass runs again', async () => {
    const code = await issueCode();
    await call('/api/referrals/redeem', { method: 'POST', body: { code }, token: 'other-parent-token' });
    await linkChild(OTHER_PARENT);
    await promote();
    await promote();

    const repeat = await promote();
    expect(repeat.body).toEqual({ qualified: 0, rewarded: 0, monthsGranted: 0 });

    const view = await (await call('/api/referrals')).json() as { counts: { monthsGranted: number } };
    expect(view.counts.monthsGranted).toBe(1);
  });

  it('keeps a referral pending while the referred parent has no child linked', async () => {
    const code = await issueCode();
    await call('/api/referrals/redeem', { method: 'POST', body: { code }, token: 'other-parent-token' });

    await promote();
    const view = await (await call('/api/referrals')).json() as { referrals: Array<{ state: string }> };
    expect(view.referrals[0]?.state).toBe('pending');
  });

  it('shows the referred parent their own inbound referral state', async () => {
    const code = await issueCode();
    await call('/api/referrals/redeem', { method: 'POST', body: { code }, token: 'other-parent-token' });

    const inbound = await (await call('/api/referrals', { token: 'other-parent-token' })).json() as {
      inbound: { state: string } | null; code: string | null;
    };
    expect(inbound.inbound?.state).toBe('pending');
    expect(inbound.code).toBeNull();
  });

  it('refuses your own code, an unknown code and a second referral', async () => {
    const code = await issueCode();

    const own = await call('/api/referrals/redeem', { method: 'POST', body: { code } });
    expect(own.status).toBe(400);
    expect(await own.json()).toMatchObject({ code: 'OWN_CODE' });

    const unknown = await call('/api/referrals/redeem', {
      method: 'POST', body: { code: 'ZZZZZZZ' }, token: 'other-parent-token',
    });
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toMatchObject({ code: 'UNKNOWN_CODE' });

    await call('/api/referrals/redeem', { method: 'POST', body: { code }, token: 'other-parent-token' });
    const otherCode = await issueCode('third-parent-token');
    const twice = await call('/api/referrals/redeem', {
      method: 'POST', body: { code: otherCode }, token: 'other-parent-token',
    });
    expect(twice.status).toBe(409);
    expect(await twice.json()).toMatchObject({ code: 'ALREADY_REFERRED' });
  });

  it('refuses a blank code', async () => {
    await issueCode();
    const blank = await call('/api/referrals/redeem', {
      method: 'POST', body: { code: '   ' }, token: 'other-parent-token',
    });
    expect(blank.status).toBe(400);
  });

  it('keeps referrals to parents and the promotion pass to admins', async () => {
    const student = await call('/api/referrals/code', { method: 'POST', token: 'student-token' });
    expect(student.status).toBe(403);
    const teacher = await call('/api/referrals', { token: 'teacher-token' });
    expect(teacher.status).toBe(403);
    const anonymous = await call('/api/referrals', { token: 'not-a-token' });
    expect(anonymous.status).toBe(401);

    const teacherPass = await promote('teacher-token');
    expect(teacherPass.status).toBe(403);
  });

  it('never puts a child name or learner id in the referral answer', async () => {
    const code = await issueCode();
    await call('/api/referrals/redeem', { method: 'POST', body: { code }, token: 'other-parent-token' });
    await linkChild(OTHER_PARENT);
    await promote();
    await promote();

    const raw = await (await call('/api/referrals')).text();
    expect(raw).not.toContain(CHILD);
    expect(raw).not.toContain('Synthetic Learner');
    const parsed = JSON.parse(raw) as { referrals: Array<{ state: string }> };
    expect(parsed.referrals[0]?.state).toBe('rewarded');
  });
});
