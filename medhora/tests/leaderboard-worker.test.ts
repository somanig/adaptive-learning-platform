import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createClient, type Client } from '@libsql/client';
import {
  buildLeaderboard,
  cleanNickname,
  hasActiveOptIn,
  nicknameOf,
  setGuardianShare,
  setNickname,
} from '../worker/leaderboard';

// TASK-119. The board is built from a real libsql database, so the two gates, the
// class boundary and the ranking are the code the Worker runs.

const ME = 'firebase-student-me';
const PEER = 'firebase-student-peer';
const SECRET = 'firebase-student-unshared';
const GUARDIAN = 'firebase-guardian-1';
const NOW = new Date('2027-01-06T09:00:00.000Z');

let dir = '';
let db: Client;

async function schema() {
  await db.batch([
    `CREATE TABLE class_members (class_id TEXT, uid TEXT, joined_at TEXT, left_at TEXT, PRIMARY KEY (class_id, uid))`,
    `CREATE TABLE leaderboard_nicknames (uid TEXT PRIMARY KEY, nickname TEXT NOT NULL, updated_at TEXT)`,
    `CREATE UNIQUE INDEX leaderboard_nicknames_lower ON leaderboard_nicknames (lower(nickname))`,
    `CREATE TABLE leaderboard_opt_ins (uid TEXT PRIMARY KEY, guardian_user_id TEXT NOT NULL, granted_at TEXT, revoked_at TEXT)`,
    `CREATE TABLE practice_attempts (id TEXT PRIMARY KEY, uid TEXT, outcome TEXT, created_at TEXT)`,
    `CREATE TABLE guardian_links (guardian_user_id TEXT, learner_id TEXT, status TEXT)`,
    `CREATE TABLE consents (guardian_user_id TEXT, learner_id TEXT, scope TEXT, withdrawn_at TEXT)`,
  ], 'write');
  await db.batch([
    `INSERT INTO class_members VALUES ('class-1', '${ME}', '2027-01-01', NULL)`,
    `INSERT INTO class_members VALUES ('class-1', '${PEER}', '2027-01-01', NULL)`,
    `INSERT INTO class_members VALUES ('class-1', '${SECRET}', '2027-01-01', NULL)`,
    `INSERT INTO class_members VALUES ('class-2', 'outsider', '2027-01-01', NULL)`,
    `INSERT INTO guardian_links VALUES ('${GUARDIAN}', '${ME}', 'active')`,
    `INSERT INTO consents VALUES ('${GUARDIAN}', '${ME}', 'all', NULL)`,
    // three consecutive days of practice for the peer, one for me
    `INSERT INTO practice_attempts VALUES ('p1', '${PEER}', 'correct', '2027-01-03 10:00:00')`,
    `INSERT INTO practice_attempts VALUES ('p2', '${PEER}', 'correct', '2027-01-04 10:00:00')`,
    `INSERT INTO practice_attempts VALUES ('p3', '${PEER}', 'correct', '2027-01-05 10:00:00')`,
    `INSERT INTO practice_attempts VALUES ('p4', '${PEER}', 'correct', '2027-01-06 10:00:00')`,
    `INSERT INTO practice_attempts VALUES ('m1', '${ME}', 'correct', '2027-01-06 10:00:00')`,
  ], 'write');
}

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'medhora-board-'));
  db = createClient({ url: `file:${join(dir, 'board.db')}` });
  await schema();
});

afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('nickname safety', () => {
  it('accepts a friendly nickname and tidies the spaces', () => {
    expect(cleanNickname('  Blue   Comet ')).toEqual({ nickname: 'Blue Comet' });
    expect(cleanNickname("Ada's Rocket")).toEqual({ nickname: "Ada's Rocket" });
  });

  it('refuses a name that carries a contact detail or a link', () => {
    expect(cleanNickname('someone@example.com')).toHaveProperty('error');
    expect(cleanNickname('see http://x.io')).toHaveProperty('error');
    expect(cleanNickname('find/me')).toHaveProperty('error');
  });

  it('refuses a name with no letters, or the wrong length', () => {
    expect(cleanNickname('12345')).toHaveProperty('error');
    expect(cleanNickname('ab')).toHaveProperty('error');
    expect(cleanNickname('a'.repeat(21))).toHaveProperty('error');
  });

  it('refuses an unfriendly word', () => {
    expect(cleanNickname('kill')).toHaveProperty('error');
  });

  it('will not let two students take the same nickname', async () => {
    expect(await setNickname(db, ME, 'Comet')).toEqual({ nickname: 'Comet' });
    const clash = await setNickname(db, PEER, ' comet ');
    expect(clash).toHaveProperty('error');
    expect(await setNickname(db, PEER, 'Meteor')).toEqual({ nickname: 'Meteor' });
  });

  it('lets a student change their own nickname', async () => {
    await setNickname(db, ME, 'Comet');
    expect(await setNickname(db, ME, 'Rocket')).toEqual({ nickname: 'Rocket' });
    expect(await nicknameOf(db, ME)).toBe('Rocket');
  });
});

describe('places on the board', () => {
  it('gives equal streaks the same place and skips the next one', async () => {
    // Three classmates, no guardian flow needed: the ranking is what is under test.
    await db.batch([
      `INSERT INTO class_members VALUES ('class-3', 'board-a', '2027-01-01', NULL)`,
      `INSERT INTO class_members VALUES ('class-3', 'board-b', '2027-01-01', NULL)`,
      `INSERT INTO class_members VALUES ('class-3', 'board-c', '2027-01-01', NULL)`,
      `INSERT INTO leaderboard_nicknames VALUES ('board-a', 'Comet', '2027-01-01')`,
      `INSERT INTO leaderboard_nicknames VALUES ('board-b', 'Meteor', '2027-01-01')`,
      `INSERT INTO leaderboard_nicknames VALUES ('board-c', 'Nova', '2027-01-01')`,
      `INSERT INTO leaderboard_opt_ins VALUES ('board-a', '${GUARDIAN}', '2027-01-01', NULL)`,
      `INSERT INTO leaderboard_opt_ins VALUES ('board-b', '${GUARDIAN}', '2027-01-01', NULL)`,
      `INSERT INTO leaderboard_opt_ins VALUES ('board-c', '${GUARDIAN}', '2027-01-01', NULL)`,
      `INSERT INTO consents VALUES ('${GUARDIAN}', 'board-a', 'practice', NULL)`,
      `INSERT INTO consents VALUES ('${GUARDIAN}', 'board-b', 'practice', NULL)`,
      `INSERT INTO consents VALUES ('${GUARDIAN}', 'board-c', 'practice', NULL)`,
      // Two days each for a and b, one day for c.
      `INSERT INTO practice_attempts VALUES ('ba1', 'board-a', 'correct', '2027-01-05 10:00:00')`,
      `INSERT INTO practice_attempts VALUES ('ba2', 'board-a', 'correct', '2027-01-06 10:00:00')`,
      `INSERT INTO practice_attempts VALUES ('bb1', 'board-b', 'correct', '2027-01-05 10:00:00')`,
      `INSERT INTO practice_attempts VALUES ('bb2', 'board-b', 'correct', '2027-01-06 10:00:00')`,
      `INSERT INTO practice_attempts VALUES ('bc1', 'board-c', 'correct', '2027-01-06 10:00:00')`,
    ], 'write');

    const view = await buildLeaderboard(db, 'board-a', NOW);
    expect(view.rows.map((row) => [row.rank, row.nickname, row.streak])).toEqual([
      [1, 'Comet', 2],
      [1, 'Meteor', 2],
      [3, 'Nova', 1],
    ]);
    expect(view.rows.filter((row) => row.isYou)).toHaveLength(1);
  });
});

describe('a withdrawn consent takes the child off the board', () => {
  it('hides a classmate whose grown-up withdrew practice consent', async () => {
    await setNickname(db, ME, 'Comet');
    await setNickname(db, PEER, 'Meteor');
    await setGuardianShare(db, GUARDIAN, ME, true);
    await db.batch([
      `INSERT INTO guardian_links (guardian_user_id, learner_id, status) VALUES ('${GUARDIAN}', '${PEER}', 'active')`,
      `INSERT INTO consents VALUES ('${GUARDIAN}', '${PEER}', 'practice', NULL)`,
    ], 'write');
    expect(await setGuardianShare(db, GUARDIAN, PEER, true)).toEqual({ ok: true });
    expect((await buildLeaderboard(db, ME, NOW)).rows.map((row) => row.nickname).sort()).toEqual(['Comet', 'Meteor']);

    // Withdrawing consent only stamps the consents row. The child must still leave the board.
    await db.execute({
      sql: `UPDATE consents SET withdrawn_at = datetime('now') WHERE learner_id = ?`,
      args: [PEER],
    });
    const after = await buildLeaderboard(db, ME, NOW);
    expect(after.rows.map((row) => row.nickname)).toEqual(['Comet']);
  });

  it('hides the child own row and says practice is paused', async () => {
    await setNickname(db, ME, 'Comet');
    await setGuardianShare(db, GUARDIAN, ME, true);
    expect((await buildLeaderboard(db, ME, NOW)).rows).toHaveLength(1);

    await db.execute({
      sql: `UPDATE consents SET withdrawn_at = datetime('now') WHERE learner_id = ?`,
      args: [ME],
    });
    const view = await buildLeaderboard(db, ME, NOW);
    expect(view.rows).toEqual([]);
    expect(view.message).toMatch(/practice/i);
  });
});

describe('the two gates', () => {
  it('hides a student who has a nickname but no grown-up opt-in', async () => {
    await setNickname(db, ME, 'Comet');
    await setNickname(db, PEER, 'Meteor');
    const view = await buildLeaderboard(db, ME, NOW);
    expect(view.nickname).toBe('Comet');
    expect(view.optedIn).toBe(false);
    expect(view.rows).toEqual([]);
    expect(view.message).toMatch(/grown-up/i);
  });

  it('hides a student who opted in but has no nickname', async () => {
    await setGuardianShare(db, GUARDIAN, ME, true);
    const view = await buildLeaderboard(db, ME, NOW);
    expect(view.optedIn).toBe(true);
    expect(view.rows).toEqual([]);
    expect(view.message).toMatch(/nickname/i);
  });

  it('asks a student in no class to join one first', async () => {
    await setNickname(db, 'nobody', 'Ghost');
    const view = await buildLeaderboard(db, 'nobody', NOW);
    expect(view.scope).toBe('none');
    expect(view.rows).toEqual([]);
    expect(view.message).toMatch(/join a class/i);
  });

  it('refuses an opt-in from a guardian with no consented link', async () => {
    const outcome = await setGuardianShare(db, 'firebase-guardian-2', ME, true);
    expect(outcome).toHaveProperty('error');
    expect(await hasActiveOptIn(db, ME)).toBe(false);
  });

  it('lets a guardian switch sharing on and off again', async () => {
    expect(await setGuardianShare(db, GUARDIAN, ME, true)).toEqual({ ok: true });
    expect(await hasActiveOptIn(db, ME)).toBe(true);
    expect(await setGuardianShare(db, GUARDIAN, ME, false)).toEqual({ ok: true });
    expect(await hasActiveOptIn(db, ME)).toBe(false);
  });
});

describe('the board itself', () => {
  it('shows only classmates who cleared both gates, ranked by streak', async () => {
    await setNickname(db, ME, 'Comet');
    await setNickname(db, PEER, 'Meteor');
    await setNickname(db, SECRET, 'Hidden');
    await setGuardianShare(db, GUARDIAN, ME, true);
    // the peer's grown-up shares too
    await db.execute({ sql: `INSERT INTO guardian_links VALUES ('firebase-guardian-9', '${PEER}', 'active')`, args: [] });
    await db.execute({ sql: `INSERT INTO consents VALUES ('firebase-guardian-9', '${PEER}', 'practice', NULL)`, args: [] });
    await db.execute({ sql: `INSERT INTO leaderboard_opt_ins VALUES ('${PEER}', 'firebase-guardian-9', '2027-01-05', NULL)`, args: [] });

    const view = await buildLeaderboard(db, ME, NOW);
    expect(view.scope).toBe('class');
    expect(view.rows.map((row) => row.nickname)).toEqual(['Meteor', 'Comet']);
    expect(view.rows.map((row) => row.streak)).toEqual([4, 1]);
    expect(view.rows.map((row) => row.rank)).toEqual([1, 2]);
    expect(view.rows.find((row) => row.nickname === 'Comet')?.isYou).toBe(true);
    expect(view.rows.some((row) => row.nickname === 'Hidden')).toBe(false);
  });

  it('never shows a student from another class', async () => {
    await db.execute({ sql: `INSERT INTO leaderboard_nicknames VALUES ('outsider', 'Elsewhere', '2027-01-05')`, args: [] });
    await db.execute({ sql: `INSERT INTO leaderboard_opt_ins VALUES ('outsider', 'firebase-guardian-9', '2027-01-05', NULL)`, args: [] });
    await setNickname(db, ME, 'Comet');
    await setGuardianShare(db, GUARDIAN, ME, true);
    const view = await buildLeaderboard(db, ME, NOW);
    expect(view.rows.map((row) => row.nickname)).not.toContain('Elsewhere');
  });

  it('says so when nobody in the class is sharing yet', async () => {
    await setNickname(db, ME, 'Comet');
    await setGuardianShare(db, GUARDIAN, ME, true);
    const view = await buildLeaderboard(db, ME, NOW);
    expect(view.rows.map((row) => row.nickname)).toEqual(['Comet']);
    await setGuardianShare(db, GUARDIAN, ME, false);
    const after = await buildLeaderboard(db, ME, NOW);
    expect(after.rows).toEqual([]);
  });

  it('leaves a class whose membership was left behind', async () => {
    await db.execute({ sql: `UPDATE class_members SET left_at = '2027-01-05' WHERE uid = '${ME}'`, args: [] });
    const view = await buildLeaderboard(db, ME, NOW);
    expect(view.scope).toBe('none');
  });
});
