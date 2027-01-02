import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient, type Client } from '@libsql/client';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWorker } from '../worker/index';
import type { Env } from '../worker/env';

// TASK-119. The class board shows other children's nicknames, so the route that
// serves it follows the same consent rule as practice and the doubt box: a child
// with no active consent cannot read it either.

let activeTestDb: Client;
vi.mock('../worker/db', () => ({
  getDb: () => ({
    execute: (...args: Parameters<Client['execute']>) => activeTestDb.execute(...args),
    batch: (...args: Parameters<Client['batch']>) => activeTestDb.batch(...args),
    close: () => {},
  }),
  dbHealthy: async () => true,
}));

const ME = 'board-student-1';
const PEER = 'board-student-2';
const GUARDIAN = 'board-guardian-1';

const verifyMock = async (token: string): Promise<string> => {
  if (token !== 'student-token') throw new Error('Invalid token');
  return ME;
};
const worker = createWorker(verifyMock);

function makeEnv(): Env {
  return { ENVIRONMENT: 'test', TURSO_DATABASE_URL: 'file:board-route.db', FIREBASE_PROJECT_ID: 'test-project' };
}

const headers = { Authorization: 'Bearer student-token', 'Content-Type': 'application/json' };

async function applyMigrations(db: Client) {
  const files = readdirSync(join(process.cwd(), 'migrations')).filter((file) => file.endsWith('.sql')).sort();
  for (const file of files) await db.executeMultiple(readFileSync(join(process.cwd(), 'migrations', file), 'utf8'));
}

describe('the class board route and consent', () => {
  let dir: string;
  let db: Client;

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'medhora-board-route-'));
    db = createClient({ url: `file:${join(dir, 'route.db')}` });
    activeTestDb = db;
    await applyMigrations(db);
    await db.batch([
      `INSERT INTO medhora_profiles (uid, persona, full_name, age, primary_level, maths_pathway)
       VALUES ('${ME}', 'student', 'Synthetic Child', 10, 4, NULL)`,
      `INSERT INTO medhora_profiles (uid, persona, full_name, age, primary_level, maths_pathway)
       VALUES ('${PEER}', 'student', 'Synthetic Peer', 10, 4, NULL)`,
      `INSERT INTO class_members (class_id, uid, joined_at, left_at) VALUES ('class-1', '${ME}', '2027-01-01', NULL)`,
      `INSERT INTO class_members (class_id, uid, joined_at, left_at) VALUES ('class-1', '${PEER}', '2027-01-01', NULL)`,
      `INSERT INTO leaderboard_nicknames (uid, nickname, updated_at) VALUES ('${PEER}', 'Meteor', '2027-01-01')`,
      `INSERT INTO leaderboard_opt_ins (uid, guardian_user_id, granted_at, revoked_at) VALUES ('${PEER}', '${GUARDIAN}', '2027-01-01', NULL)`,
      `INSERT INTO guardian_links (id, guardian_user_id, learner_id, status) VALUES ('link-peer', '${GUARDIAN}', '${PEER}', 'active')`,
      `INSERT INTO consents (guardian_user_id, learner_id, scope, withdrawn_at) VALUES ('${GUARDIAN}', '${PEER}', 'practice', NULL)`,
    ], 'write');
  });

  afterEach(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('refuses the board to a child with no consent, and says why', async () => {
    const res = await worker.fetch(new Request('http://localhost/api/leaderboard', { headers }), makeEnv());
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: string; code?: string };
    expect(body.code).toBe('CONSENT_REQUIRED');
    expect(body.error).toMatch(/class board is hidden/i);
  });

  it('refuses a nickname change to a child with no consent', async () => {
    const res = await worker.fetch(
      new Request('http://localhost/api/leaderboard/nickname', {
        method: 'POST',
        headers,
        body: JSON.stringify({ nickname: 'Comet' }),
      }),
      makeEnv(),
    );
    expect(res.status).toBe(403);
    expect(((await res.json()) as { code?: string }).code).toBe('CONSENT_REQUIRED');
    expect((await db.execute({ sql: 'SELECT uid FROM leaderboard_nicknames WHERE uid = ?', args: [ME] })).rows).toHaveLength(0);
  });

  it('serves the class board once a guardian has given consent, and stops again on withdrawal', async () => {
    await db.batch([
      `INSERT INTO guardian_links (id, guardian_user_id, learner_id, status) VALUES ('link-me', '${GUARDIAN}', '${ME}', 'active')`,
      `INSERT INTO consents (guardian_user_id, learner_id, scope, withdrawn_at) VALUES ('${GUARDIAN}', '${ME}', 'practice', NULL)`,
    ], 'write');

    const allowed = await worker.fetch(new Request('http://localhost/api/leaderboard', { headers }), makeEnv());
    expect(allowed.status).toBe(200);
    const view = (await allowed.json()) as { rows: Array<{ nickname: string }> };
    expect(view.rows.map((row) => row.nickname)).toEqual(['Meteor']);

    await db.execute({ sql: `UPDATE consents SET withdrawn_at = datetime('now') WHERE learner_id = ?`, args: [ME] });
    const refused = await worker.fetch(new Request('http://localhost/api/leaderboard', { headers }), makeEnv());
    expect(refused.status).toBe(403);
    expect(((await refused.json()) as { code?: string }).code).toBe('CONSENT_REQUIRED');
  });
});
