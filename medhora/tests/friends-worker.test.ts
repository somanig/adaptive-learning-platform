import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createClient, type Client } from '@libsql/client';
import {
  cancelFriendRequest,
  listFriends,
  MAX_FRIENDS,
  respondToFriendRequest,
  sendFriendRequest,
} from '../worker/friends';

// TASK-092. Friends run against a real libsql database, so the class boundary, the
// mutual agreement and the limits are the code the Worker runs.

const ME = 'firebase-student-me';
const PEER = 'firebase-student-peer';
const OUTSIDE = 'firebase-student-other-class';

let dir = '';
let db: Client;

async function schema() {
  await db.batch([
    `CREATE TABLE class_members (class_id TEXT, uid TEXT, joined_at TEXT, left_at TEXT, PRIMARY KEY (class_id, uid))`,
    `CREATE TABLE friend_requests (id TEXT PRIMARY KEY, from_uid TEXT NOT NULL, to_uid TEXT NOT NULL,
       status TEXT NOT NULL, created_at TEXT, responded_at TEXT, CHECK (from_uid <> to_uid))`,
    `CREATE UNIQUE INDEX friend_requests_one_pending ON friend_requests (from_uid, to_uid) WHERE status = 'pending'`,
    `CREATE TABLE leaderboard_nicknames (uid TEXT PRIMARY KEY, nickname TEXT)`,
  ], 'write');
  await db.batch([
    `INSERT INTO class_members VALUES ('class-1', '${ME}', '2027-01-01', NULL)`,
    `INSERT INTO class_members VALUES ('class-1', '${PEER}', '2027-01-01', NULL)`,
    `INSERT INTO class_members VALUES ('class-2', '${OUTSIDE}', '2027-01-01', NULL)`,
  ], 'write');
}

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'medhora-friends-'));
  db = createClient({ url: `file:${join(dir, 'friends.db')}` });
  await schema();
});

afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('asking a classmate', () => {
  it('creates a pending request and hides that classmate from the ask list', async () => {
    expect(await sendFriendRequest(db, ME, PEER)).toEqual({ ok: true, status: 'pending' });
    const view = await listFriends(db, ME);
    expect(view.outgoing).toHaveLength(1);
    expect(view.classmates).toHaveLength(0);
    expect(view.friends).toHaveLength(0);
  });

  it('refuses a classmate from another class', async () => {
    expect(await sendFriendRequest(db, ME, OUTSIDE)).toHaveProperty('error');
  });

  it('refuses asking yourself, or a student who does not exist', async () => {
    expect(await sendFriendRequest(db, ME, ME)).toHaveProperty('error');
    expect(await sendFriendRequest(db, ME, 'nobody')).toHaveProperty('error');
  });

  it('refuses a second ask to the same classmate', async () => {
    await sendFriendRequest(db, ME, PEER);
    expect(await sendFriendRequest(db, ME, PEER)).toHaveProperty('error');
  });

  it('treats two asks in opposite directions as agreement', async () => {
    await sendFriendRequest(db, ME, PEER);
    expect(await sendFriendRequest(db, PEER, ME)).toEqual({ ok: true, status: 'accepted' });
    expect((await listFriends(db, ME)).friends.map((entry) => entry.uid)).toEqual([PEER]);
  });

  it('refuses an ask that crosses a class boundary', async () => {
    expect(await sendFriendRequest(db, OUTSIDE, PEER)).toHaveProperty('error');
    expect((await listFriends(db, OUTSIDE)).classmates).toHaveLength(0);
  });

  it('asks a student with no class to join one first', async () => {
    expect(await sendFriendRequest(db, 'no-class-student', PEER)).toHaveProperty('error');
    const view = await listFriends(db, 'no-class-student');
    expect(view.classId).toBeNull();
    expect(view.message).toMatch(/join a class/i);
  });
});

describe('answering', () => {
  async function pending() {
    await sendFriendRequest(db, ME, PEER);
    const view = await listFriends(db, PEER);
    return view.incoming[0]?.id ?? '';
  }

  it('accepts only when the addressee answers', async () => {
    const id = await pending();
    expect(await respondToFriendRequest(db, ME, id, true)).toHaveProperty('error');
    expect(await respondToFriendRequest(db, PEER, id, true)).toEqual({ ok: true });
    expect((await listFriends(db, ME)).friends.map((entry) => entry.uid)).toEqual([PEER]);
    expect((await listFriends(db, PEER)).friends.map((entry) => entry.uid)).toEqual([ME]);
  });

  it('declines without creating a friendship, and can be answered only once', async () => {
    const id = await pending();
    expect(await respondToFriendRequest(db, PEER, id, false)).toEqual({ ok: true });
    expect((await listFriends(db, ME)).friends).toHaveLength(0);
    expect((await listFriends(db, ME)).outgoing).toHaveLength(0);
    expect(await respondToFriendRequest(db, PEER, id, true)).toHaveProperty('error');
  });

  it('lets the asker cancel before an answer', async () => {
    const id = await pending();
    expect(await cancelFriendRequest(db, PEER, id)).toHaveProperty('error');
    expect(await cancelFriendRequest(db, ME, id)).toEqual({ ok: true });
    expect((await listFriends(db, PEER)).incoming).toHaveLength(0);
  });

  it('refuses an unknown request', async () => {
    expect(await respondToFriendRequest(db, PEER, 'missing', true)).toHaveProperty('error');
    expect(await cancelFriendRequest(db, ME, 'missing')).toHaveProperty('error');
  });
});

describe('the label a classmate sees', () => {
  it('uses the class nickname when there is one, and a neutral word otherwise', async () => {
    await sendFriendRequest(db, PEER, ME);
    await sendFriendRequest(db, ME, PEER);
    await db.execute({ sql: `INSERT INTO leaderboard_nicknames VALUES ('${ME}', 'Comet')`, args: [] });
    const peerView = await listFriends(db, PEER);
    expect(peerView.friends[0]?.label).toBe('Comet');
    const myView = await listFriends(db, ME);
    expect(myView.friends[0]?.label).toBe('A classmate');
  });
});

describe('limits', () => {
  it('stops at the friend limit', async () => {
    for (let index = 0; index < MAX_FRIENDS + 1; index += 1) {
      const uid = `peer-${index}`;
      await db.execute({ sql: `INSERT INTO class_members VALUES ('class-1', ?, '2027-01-01', NULL)`, args: [uid] });
      await db.execute({
        sql: `INSERT INTO friend_requests (id, from_uid, to_uid, status) VALUES (?, ?, ?, 'accepted')`,
        args: [`r-${index}`, uid, ME],
      });
    }
    await db.execute({ sql: `INSERT INTO class_members VALUES ('class-1', 'late-peer', '2027-01-01', NULL)`, args: [] });
    const outcome = await sendFriendRequest(db, ME, 'late-peer');
    expect(outcome).toHaveProperty('error');
    expect(String((outcome as { error: string }).error)).toContain(String(MAX_FRIENDS));
  });

  it('drops a friendship whose classmate left the class', async () => {
    await sendFriendRequest(db, ME, PEER);
    const id = (await listFriends(db, PEER)).incoming[0]?.id ?? '';
    await respondToFriendRequest(db, PEER, id, true);
    expect((await listFriends(db, ME)).friends).toHaveLength(1);
    await db.execute({ sql: `UPDATE class_members SET left_at = '2027-01-05' WHERE uid = '${PEER}'`, args: [] });
    expect((await listFriends(db, ME)).friends).toHaveLength(0);
  });
});
