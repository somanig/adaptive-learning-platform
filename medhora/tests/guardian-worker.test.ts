import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { createClient, type Client } from '@libsql/client';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWorker } from '../worker/index';
import type { Env } from '../worker/env';

let activeTestDb: Client;
vi.mock('../worker/db', () => ({
  getDb: () => ({
    execute: (...args: Parameters<Client['execute']>) => activeTestDb.execute(...args),
    batch: (...args: Parameters<Client['batch']>) => activeTestDb.batch(...args),
    close: () => {},
  }),
  dbHealthy: async () => true,
}));

function makeEnv(dbUrl: string): Env {
  return {
    ENVIRONMENT: 'test',
    TURSO_DATABASE_URL: dbUrl,
    FIREBASE_PROJECT_ID: 'test-project',
  };
}

async function applyMigrations(db: Client) {
  // Apply the whole ordered set so the test schema matches the live database.
  const files = readdirSync(join(process.cwd(), 'migrations'))
    .filter((file) => file.endsWith('.sql'))
    .sort();
  for (const file of files) {
    const sql = readFileSync(join(process.cwd(), 'migrations', file), 'utf8');
    await db.executeMultiple(sql);
  }
}

describe('guardian worker routes', () => {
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
    dir = mkdtempSync(join(tmpdir(), 'medhora-guardian-'));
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
  });

  afterEach(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('rejects missing token with 401', async () => {
    const res = await worker.fetch(new Request('http://localhost/api/guardian/children'), makeEnv(dbUrl));
    expect(res.status).toBe(401);
  });

  it('rejects wrong role (student) on guardian route with 403', async () => {
    const res = await worker.fetch(
      new Request('http://localhost/api/guardian/children', {
        headers: { Authorization: 'Bearer child-token' },
      }),
      makeEnv(dbUrl),
    );
    expect(res.status).toBe(403);
  });

  it('ignores a self-chosen parent persona and keeps guardian routes to the stored role', async () => {
    // A signed-in learner can change their own profile persona, so the persona must
    // never be the thing that grants guardian access.
    await db.execute({ sql: `UPDATE medhora_profiles SET persona = 'parent' WHERE uid = 'child-1'`, args: [] });
    for (const [path, method] of [['/api/guardian/children', 'GET'], ['/api/guardian/consent', 'POST']] as const) {
      const res = await worker.fetch(
        new Request(`http://localhost${path}`, {
          method,
          headers: { Authorization: 'Bearer child-token', 'Content-Type': 'application/json' },
          body: method === 'POST' ? JSON.stringify({ learnerId: 'child-1', scope: 'all', granted: true }) : undefined,
        }),
        makeEnv(dbUrl),
      );
      expect(res.status).toBe(403);
    }
    const consents = await db.execute({ sql: 'SELECT * FROM consents', args: [] });
    expect(consents.rows).toHaveLength(0);
  });

  it('reads and switches the class streak board for a linked child', async () => {
    const env = makeEnv(dbUrl);
    await db.execute({
      sql: `INSERT INTO guardian_links (id, guardian_user_id, learner_id, status)
            VALUES ('link-board-1', 'guardian-1', 'child-1', 'active')`,
      args: [],
    });

    type BoardList = { children: Array<{ learnerId: string; leaderboard: { sharing: boolean; hasNickname: boolean } }> };
    const readList = async () => {
      const res = await worker.fetch(
        new Request('http://localhost/api/guardian/children', { headers: { Authorization: 'Bearer guardian-token' } }),
        env,
      );
      return (await res.json()) as BoardList;
    };

    // Sharing needs an active practice consent, so the first attempt is refused.
    const tooEarly = await worker.fetch(
      new Request('http://localhost/api/guardian/leaderboard', {
        method: 'POST',
        headers: { Authorization: 'Bearer guardian-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ learnerId: 'child-1', share: true }),
      }),
      env,
    );
    expect(tooEarly.status).toBe(403);
    expect((await readList()).children[0]?.leaderboard).toEqual({ sharing: false, hasNickname: false });

    await worker.fetch(
      new Request('http://localhost/api/guardian/consent', {
        method: 'POST',
        headers: { Authorization: 'Bearer guardian-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ learnerId: 'child-1', scope: 'practice', granted: true }),
      }),
      env,
    );

    const share = await worker.fetch(
      new Request('http://localhost/api/guardian/leaderboard', {
        method: 'POST',
        headers: { Authorization: 'Bearer guardian-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ learnerId: 'child-1', share: true }),
      }),
      env,
    );
    expect(share.status).toBe(200);

    // The parent gate is on, but the child has not picked a nickname yet.
    expect((await readList()).children[0]?.leaderboard).toEqual({ sharing: true, hasNickname: false });

    await db.execute({
      sql: `INSERT INTO leaderboard_nicknames (uid, nickname, updated_at) VALUES ('child-1', 'Blue Comet', datetime('now'))`,
      args: [],
    });
    expect((await readList()).children[0]?.leaderboard).toEqual({ sharing: true, hasNickname: true });

    const stop = await worker.fetch(
      new Request('http://localhost/api/guardian/leaderboard', {
        method: 'POST',
        headers: { Authorization: 'Bearer guardian-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ learnerId: 'child-1', share: false }),
      }),
      env,
    );
    expect(stop.status).toBe(200);
    expect((await readList()).children[0]?.leaderboard).toEqual({ sharing: false, hasNickname: true });
  });

  it('keeps the parent children list readable when the board tables are missing', async () => {
    await db.batch([
      `INSERT INTO guardian_links (guardian_user_id, learner_id, status, link_code, created_at)
       VALUES ('guardian-1', 'child-1', 'active', NULL, datetime('now'))`,
      `DROP TABLE leaderboard_opt_ins`,
      `DROP TABLE leaderboard_nicknames`,
    ], 'write');
    const res = await worker.fetch(
      new Request('http://localhost/api/guardian/children', { headers: { Authorization: 'Bearer guardian-token' } }),
      makeEnv(dbUrl),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { children: Array<{ leaderboard: { sharing: boolean; hasNickname: boolean } }> };
    expect(data.children[0]?.leaderboard).toEqual({ sharing: false, hasNickname: false });
  });

  it('refuses a link code that is older than the window', async () => {
    await db.execute({
      sql: `INSERT INTO guardian_links (id, guardian_user_id, learner_id, link_code, status, created_at)
            VALUES ('stale-link', NULL, 'child-1', 'OLDCODE2', 'pending', datetime('now', '-30 days'))`,
      args: [],
    });
    const stale = await worker.fetch(
      new Request('http://localhost/api/guardian/link', {
        method: 'POST',
        headers: { Authorization: 'Bearer guardian-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: 'OLDCODE2' }),
      }),
      makeEnv(dbUrl),
    );
    expect(stale.status).toBe(404);

    const statusRes = await worker.fetch(
      new Request('http://localhost/api/me/consent-status', { headers: { Authorization: 'Bearer child-token' } }),
      makeEnv(dbUrl),
    );
    const status = (await statusRes.json()) as { linkCode: string };
    expect(status.linkCode).not.toBe('OLDCODE2');
    const cleared = await db.execute({ sql: `SELECT link_code FROM guardian_links WHERE id = 'stale-link'`, args: [] });
    expect(cleared.rows[0]?.link_code).toBeNull();
  });


  it('returns consent-scoped learning evidence only to the linked guardian', async () => {
    await db.execute({
      sql: `INSERT INTO guardian_links (id, guardian_user_id, learner_id, status)
            VALUES ('link-child-1', 'guardian-1', 'child-1', 'active')`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO consents (id, learner_id, guardian_user_id, scope, version)
            VALUES ('analytics-consent-1', 'child-1', 'guardian-1', 'analytics', 'v1')`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO curriculum
            (id, subject, level, pathway, content_strand, sub_strand, topic, objective_text)
            VALUES ('p4-fractions', 'mathematics', 4, 'common', 'Number', 'Fractions', 'Fractions', 'Compare fractions')`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO curriculum
            (id, subject, level, pathway, content_strand, sub_strand, topic, objective_text)
            VALUES ('p4-fractions-equivalent', 'mathematics', 4, 'common', 'Number', 'Fractions', 'Fractions', 'Find equivalent fractions')`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO practice_attempts
            (id, uid, curriculum_id, question_json, difficulty, answer_text, outcome, created_at)
            VALUES
            ('attempt-1', 'child-1', 'p4-fractions', '{}', '1', '3/4', 'correct', datetime('now', '-1 day')),
            ('attempt-2', 'child-1', 'p4-fractions', '{}', '1', '2/4', 'incorrect', datetime('now', '-1 day')),
            ('attempt-3', 'child-1', 'p4-fractions', '{}', '1', '1/4', 'incorrect', datetime('now')),
            ('attempt-4', 'child-1', 'p4-fractions-equivalent', '{}', '1', '2/3', 'correct', datetime('now'))`,
      args: [],
    });

    for (let visit = 0; visit < 2; visit += 1) {
      const profileResponse = await worker.fetch(
        new Request('http://localhost/api/me/profile', {
          headers: { Authorization: 'Bearer child-token' },
        }),
        makeEnv(dbUrl),
      );
      expect(profileResponse.status).toBe(200);
    }

    const response = await worker.fetch(
      new Request('http://localhost/api/guardian/children/child-1/summary', {
        headers: { Authorization: 'Bearer guardian-token' },
      }),
      makeEnv(dbUrl),
    );
    expect(response.status).toBe(200);
    const summary = await response.json() as {
      attempts: number;
      topicsPractised: number;
      correct: number;
      incorrect: number;
      activityDaysLast7: number;
      topicBreakdown: Array<{ topic: string; attempts: number; accuracy: number }>;
      recentActivity: Array<{ topic: string; outcome: string }>;
      loginHistory: string[];
    };
    expect(summary.attempts).toBe(4);
    expect(summary.topicsPractised).toBe(1);
    expect(summary.correct).toBe(2);
    expect(summary.incorrect).toBe(2);
    expect(summary.activityDaysLast7).toBe(2);
    expect(summary.topicBreakdown[0]).toMatchObject({ topic: 'Fractions', attempts: 4, accuracy: 50 });
    expect(summary.recentActivity).toHaveLength(4);
    expect(summary.loginHistory).toHaveLength(2);
    expect(JSON.stringify(summary)).not.toContain('3/4');

    const unrelated = await worker.fetch(
      new Request('http://localhost/api/guardian/children/child-2/summary', {
        headers: { Authorization: 'Bearer guardian-token' },
      }),
      makeEnv(dbUrl),
    );
    expect(unrelated.status).toBe(403);
  });

  it('requires analytics consent before returning child learning insights', async () => {
    await db.execute({
      sql: `INSERT INTO guardian_links (id, guardian_user_id, learner_id, status)
            VALUES ('link-child-1', 'guardian-1', 'child-1', 'active')`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO consents (id, learner_id, guardian_user_id, scope, version)
            VALUES ('practice-consent-1', 'child-1', 'guardian-1', 'practice', 'v1')`,
      args: [],
    });
    const response = await worker.fetch(
      new Request('http://localhost/api/guardian/children/child-1/summary', {
        headers: { Authorization: 'Bearer guardian-token' },
      }),
      makeEnv(dbUrl),
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: 'ANALYTICS_CONSENT_REQUIRED' });
  });

  it('blocks unconsented student from practice and completes full guardian journey', async () => {
    const env = makeEnv(dbUrl);

    // 1. Child checks consent status -> blocked, receives linkCode
    const statusRes1 = await worker.fetch(
      new Request('http://localhost/api/me/consent-status', {
        headers: { Authorization: 'Bearer child-token' },
      }),
      env,
    );
    expect(statusRes1.status).toBe(200);
    const status1 = (await statusRes1.json()) as { active: boolean; linkCode: string };
    expect(status1.active).toBe(false);
    expect(status1.linkCode).toMatch(/^[A-Z0-9]{8}$/);

    // 2. Child is blocked from practice
    const practiceBlocked = await worker.fetch(
      new Request('http://localhost/api/practice/next?curriculumId=p4-1', {
        headers: { Authorization: 'Bearer child-token' },
      }),
      env,
    );
    expect(practiceBlocked.status).toBe(403);

    // 3. Guardian links child by code
    const linkRes = await worker.fetch(
      new Request('http://localhost/api/guardian/link', {
        method: 'POST',
        headers: { Authorization: 'Bearer guardian-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: status1.linkCode }),
      }),
      env,
    );
    expect(linkRes.status).toBe(200);

    // 4. Guardian lists linked children
    const listRes = await worker.fetch(
      new Request('http://localhost/api/guardian/children', {
        headers: { Authorization: 'Bearer guardian-token' },
      }),
      env,
    );
    const listData = (await listRes.json()) as { children: Array<{ learnerId: string; consentActive: boolean }> };
    expect(listData.children).toHaveLength(1);
    expect(listData.children[0]?.learnerId).toBe('child-1');
    expect(listData.children[0]?.consentActive).toBe(false);

    // 5. Guardian gives consent
    const grantRes = await worker.fetch(
      new Request('http://localhost/api/guardian/consent', {
        method: 'POST',
        headers: { Authorization: 'Bearer guardian-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ learnerId: 'child-1', scope: 'all', granted: true }),
      }),
      env,
    );
    expect(grantRes.status).toBe(200);

    // 6. Child consent status is now active
    const statusRes2 = await worker.fetch(
      new Request('http://localhost/api/me/consent-status', {
        headers: { Authorization: 'Bearer child-token' },
      }),
      env,
    );
    const status2 = (await statusRes2.json()) as { active: boolean };
    expect(status2.active).toBe(true);

    // Record a learner workspace visit so export and deletion cover this data too.
    const childProfile = await worker.fetch(
      new Request('http://localhost/api/me/profile', {
        headers: { Authorization: 'Bearer child-token' },
      }),
      env,
    );
    expect(childProfile.status).toBe(200);

    // Seed one row in each wider store so the export and the delete have to cover them.
    await db.execute({
      sql: `INSERT INTO mastery (learner_id, objective_id, state, evidence_count, last_seen, strength)
            VALUES ('child-1', 'p4-1', 'learning', 2, datetime('now'), 0.4)`,
      args: [],
    });
    await db.execute({ sql: `INSERT INTO points_wallet (uid, balance, lifetime_earned) VALUES ('child-1', 5, 5)`, args: [] });
    await db.execute({
      sql: `INSERT INTO points_ledger (id, uid, direction, amount, source, source_ref, description)
            VALUES ('ledger-1', 'child-1', 'earn', 5, 'practice', 'attempt-1', 'Practice answer')`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO starting_levels (uid, curriculum_id, difficulty_band, practice_method, correct)
            VALUES ('child-1', 'p4-1', 'standard', 'independent', 1)`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO practice_resume (uid, curriculum_id, method, attempt_id) VALUES ('child-1', 'p4-1', 'guided', 'attempt-1')`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO study_sessions (id, uid, topic, goal_minutes, status) VALUES ('session-1', 'child-1', 'Fractions', 10, 'active')`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO study_circles (id, name, join_code, created_by) VALUES ('circle-1', 'Friday group', 'JOIN1234', 'child-1')`,
      args: [],
    });

    // 7. Guardian exports child data
    const exportRes = await worker.fetch(
      new Request('http://localhost/api/guardian/export', {
        method: 'POST',
        headers: { Authorization: 'Bearer guardian-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ learnerId: 'child-1' }),
      }),
      env,
    );
    expect(exportRes.status).toBe(200);
    const exportData = (await exportRes.json()) as {
      status: string;
      profile: { uid: string };
      loginHistory: Array<{ signed_in_at: string }>;
      mastery: Array<{ objective_id: string }>;
      startingLevels: Array<{ curriculum_id: string }>;
      points: { balance: number } | null;
    };
    expect(exportData.status).toBe('done');
    expect(exportData.profile.uid).toBe('child-1');
    expect(exportData.loginHistory).toHaveLength(1);
    expect(exportData.mastery).toHaveLength(1);
    expect(exportData.startingLevels).toHaveLength(1);
    expect(exportData.points?.balance).toBe(5);

    // 8. Guardian withdraws consent -> child blocked again, audit line kept
    const withdrawRes = await worker.fetch(
      new Request('http://localhost/api/guardian/consent', {
        method: 'POST',
        headers: { Authorization: 'Bearer guardian-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ learnerId: 'child-1', scope: 'all', granted: false }),
      }),
      env,
    );
    expect(withdrawRes.status).toBe(200);

    const statusRes3 = await worker.fetch(
      new Request('http://localhost/api/me/consent-status', {
        headers: { Authorization: 'Bearer child-token' },
      }),
      env,
    );
    const status3 = (await statusRes3.json()) as { active: boolean };
    expect(status3.active).toBe(false);

    // 9. Guardian deletes child data -> records gone, audit line kept without child data
    const deleteRes = await worker.fetch(
      new Request('http://localhost/api/guardian/delete', {
        method: 'POST',
        headers: { Authorization: 'Bearer guardian-token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ learnerId: 'child-1' }),
      }),
      env,
    );
    expect(deleteRes.status).toBe(200);

    const remainingProfile = await db.execute({ sql: `SELECT * FROM medhora_profiles WHERE uid = 'child-1'`, args: [] });
    expect(remainingProfile.rows).toHaveLength(0);
    const remainingLoginHistory = await db.execute({ sql: `SELECT * FROM learner_login_activity WHERE learner_id = 'child-1'`, args: [] });
    expect(remainingLoginHistory.rows).toHaveLength(0);
    for (const [table, column] of [
      ['mastery', 'learner_id'],
      ['points_wallet', 'uid'],
      ['points_ledger', 'uid'],
      ['starting_levels', 'uid'],
      ['practice_resume', 'uid'],
      ['study_sessions', 'uid'],
      ['study_circles', 'created_by'],
      ['practice_attempts', 'uid'],
      ['practice_questions', 'uid'],
      ['consents', 'learner_id'],
      ['guardian_links', 'learner_id'],
      ['users', 'uid'],
    ] as const) {
      const left = await db.execute({ sql: `SELECT 1 FROM ${table} WHERE ${column} = 'child-1'`, args: [] });
      expect({ table, rows: left.rows.length }).toEqual({ table, rows: 0 });
    }

    const auditRows = await db.execute({
      sql: `SELECT type, requested_by, learner_id, status FROM data_requests WHERE type = 'delete'`,
      args: [],
    });
    expect(auditRows.rows).toHaveLength(1);
    expect(auditRows.rows[0]?.status).toBe('done');
    expect(auditRows.rows[0]?.learner_id).toBeNull();
  });
});
