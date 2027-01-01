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

function makeEnv(dbUrl: string): Env {
  return {
    ENVIRONMENT: 'test',
    TURSO_DATABASE_URL: dbUrl,
    FIREBASE_PROJECT_ID: 'test-project',
  };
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
    '0008_learner_login_activity.sql',
  ];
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
      activityDaysLast28: number;
      weeklyActivity: Array<{ label: string; attempts: number; activeDays: number }>;
      subjectBreakdown: Array<{ subject: string; attempts: number; topicsPractised: number; accuracy: number }>;
      topicBreakdown: Array<{ subject: string; strand: string; topic: string; attempts: number; accuracy: number; activeDays: number }>;
      recentActivity: Array<{ subject: string; topic: string; outcome: string }>;
      loginHistory: string[];
    };
    expect(summary.attempts).toBe(4);
    expect(summary.topicsPractised).toBe(1);
    expect(summary.correct).toBe(2);
    expect(summary.incorrect).toBe(2);
    expect(summary.activityDaysLast7).toBe(2);
    expect(summary.activityDaysLast28).toBe(2);
    expect(summary.subjectBreakdown[0]).toMatchObject({
      subject: 'mathematics', attempts: 4, topicsPractised: 1, accuracy: 50,
    });
    expect(summary.topicBreakdown[0]).toMatchObject({
      subject: 'mathematics', strand: 'Number', topic: 'Fractions', attempts: 4, accuracy: 50, activeDays: 2,
    });
    expect(summary.weeklyActivity).toHaveLength(4);
    expect(summary.weeklyActivity[3]).toMatchObject({ attempts: 4, activeDays: 2 });
    expect(summary.recentActivity[0]).toMatchObject({ subject: 'mathematics' });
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
    expect(status1.linkCode).toMatch(/^[A-Z0-9]{6}$/);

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
    const exportData = (await exportRes.json()) as { status: string; profile: { uid: string }; loginHistory: Array<{ signed_in_at: string }> };
    expect(exportData.status).toBe('done');
    expect(exportData.profile.uid).toBe('child-1');
    expect(exportData.loginHistory).toHaveLength(1);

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

    const auditRows = await db.execute({
      sql: `SELECT type, requested_by, learner_id, status FROM data_requests WHERE type = 'delete'`,
      args: [],
    });
    expect(auditRows.rows).toHaveLength(1);
    expect(auditRows.rows[0]?.status).toBe('done');
    expect(auditRows.rows[0]?.learner_id).toBeNull();
  });
});
