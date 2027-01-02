import type { Client } from '@libsql/client/web';

// TASK-092. Friends live inside a class. A request is one student asking one
// classmate, and a friendship exists only when the second student agrees. There is
// no free text anywhere in this feature: a class name label, at most, and the
// class boundary does the rest of the child-safety work.

type Db = Pick<Client, 'execute'>;

export type FriendPerson = { uid: string; label: string };
export type FriendRequestView = { id: string; label: string };
export type FriendsView = {
  classId: string | null;
  friends: FriendPerson[];
  incoming: FriendRequestView[];
  outgoing: FriendRequestView[];
  classmates: FriendPerson[];
  message: string;
};

export const MAX_FRIENDS = 30;

export async function activeClassOf(db: Db, uid: string): Promise<string | null> {
  const result = await db.execute({
    sql: 'SELECT class_id FROM class_members WHERE uid = ? AND left_at IS NULL ORDER BY joined_at DESC LIMIT 1',
    args: [uid],
  });
  const row = result.rows[0];
  return row ? String(row.class_id) : null;
}

// A label is the class nickname when the student set one, otherwise a neutral
// word, so a friend request never becomes a way to learn another child's name.
async function labelsFor(db: Db, uids: readonly string[]): Promise<Map<string, string>> {
  const labels = new Map<string, string>();
  if (uids.length === 0) return labels;
  const placeholders = uids.map(() => '?').join(', ');
  try {
    const result = await db.execute({
      sql: `SELECT uid, nickname FROM leaderboard_nicknames WHERE uid IN (${placeholders})`,
      args: [...uids],
    });
    for (const row of result.rows) labels.set(String(row.uid), String(row.nickname));
  } catch {
    // The nickname table belongs to TASK-119; without it every classmate is
    // 'A classmate', which is safe, just plainer.
  }
  for (const uid of uids) if (!labels.has(uid)) labels.set(uid, 'A classmate');
  return labels;
}

async function friendCount(db: Db, uid: string): Promise<number> {
  const result = await db.execute({
    sql: `SELECT COUNT(*) AS n FROM friend_requests
          WHERE status = 'accepted' AND (from_uid = ? OR to_uid = ?)`,
    args: [uid, uid],
  });
  return Number(result.rows[0]?.n ?? 0);
}

export async function listFriends(db: Db, uid: string): Promise<FriendsView> {
  const classId = await activeClassOf(db, uid);
  if (!classId) {
    return {
      classId: null,
      friends: [],
      incoming: [],
      outgoing: [],
      classmates: [],
      message: 'Friends are made inside a class. Join a class with a join code first.',
    };
  }

  const [members, links] = await Promise.all([
    db.execute({
      sql: `SELECT uid FROM class_members WHERE class_id = ? AND left_at IS NULL AND uid <> ?`,
      args: [classId, uid],
    }),
    db.execute({
      sql: `SELECT id, from_uid, to_uid, status FROM friend_requests
            WHERE status IN ('pending', 'accepted') AND (from_uid = ? OR to_uid = ?)`,
      args: [uid, uid],
    }),
  ]);

  const memberIds = new Set(members.rows.map((row) => String(row.uid)));
  const friendIds: string[] = [];
  const incomingIds: { id: string; uid: string }[] = [];
  const outgoingIds: { id: string; uid: string }[] = [];
  for (const row of links.rows) {
    const from = String(row.from_uid);
    const to = String(row.to_uid);
    const other = from === uid ? to : from;
    const status = String(row.status);
    if (status === 'accepted') {
      if (memberIds.has(other)) friendIds.push(other);
      continue;
    }
    if (to === uid && memberIds.has(from)) incomingIds.push({ id: String(row.id), uid: from });
    if (from === uid && memberIds.has(to)) outgoingIds.push({ id: String(row.id), uid: to });
  }

  const connected = new Set([...friendIds, ...incomingIds.map((entry) => entry.uid), ...outgoingIds.map((entry) => entry.uid)]);
  const classmates = [...memberIds].filter((member) => !connected.has(member));
  const labels = await labelsFor(db, [...memberIds, uid]);

  return {
    classId,
    friends: friendIds.map((id) => ({ uid: id, label: labels.get(id) ?? 'A classmate' })),
    incoming: incomingIds.map((entry) => ({ id: entry.id, label: labels.get(entry.uid) ?? 'A classmate' })),
    outgoing: outgoingIds.map((entry) => ({ id: entry.id, label: labels.get(entry.uid) ?? 'A classmate' })),
    classmates: classmates.map((id) => ({ uid: id, label: labels.get(id) ?? 'A classmate' })),
    message: classmates.length === 0 && friendIds.length === 0
      ? 'Nobody else is in your class yet.'
      : 'You can ask a classmate to be friends. They have to agree before it counts.',
  };
}

function requestId(fromUid: string, toUid: string): string {
  return `${fromUid}:${toUid}:${Date.now().toString(36)}`;
}

export async function sendFriendRequest(
  db: Db,
  fromUid: string,
  toUid: string,
): Promise<{ ok: true; status: 'pending' | 'accepted' } | { error: string }> {
  if (!toUid) return { error: 'Pick a classmate first.' };
  if (toUid === fromUid) return { error: 'You are already yourself.' };
  const classId = await activeClassOf(db, fromUid);
  if (!classId) return { error: 'Friends are made inside a class. Join a class first.' };
  const sameClass = await db.execute({
    sql: 'SELECT uid FROM class_members WHERE class_id = ? AND uid = ? AND left_at IS NULL',
    args: [classId, toUid],
  });
  if (sameClass.rows.length === 0) return { error: 'That student is not in your class.' };

  if (await friendCount(db, fromUid) >= MAX_FRIENDS) {
    return { error: `You can have up to ${MAX_FRIENDS} friends.` };
  }

  const existing = await db.execute({
    sql: `SELECT id, from_uid, status FROM friend_requests
          WHERE status IN ('pending', 'accepted')
            AND ((from_uid = ? AND to_uid = ?) OR (from_uid = ? AND to_uid = ?))`,
    args: [fromUid, toUid, toUid, fromUid],
  });
  const accepted = existing.rows.find((row) => String(row.status) === 'accepted');
  if (accepted) return { error: 'You are already friends.' };
  const pending = existing.rows.find((row) => String(row.status) === 'pending');
  if (pending) {
    // The classmate had already asked; two asks in both directions is consent.
    if (String(pending.from_uid) === toUid) {
      await db.execute({
        sql: `UPDATE friend_requests SET status = 'accepted', responded_at = datetime('now') WHERE id = ?`,
        args: [String(pending.id)],
      });
      return { ok: true, status: 'accepted' };
    }
    return { error: 'You have already asked this classmate.' };
  }

  await db.execute({
    sql: `INSERT INTO friend_requests (id, from_uid, to_uid, status) VALUES (?, ?, ?, 'pending')`,
    args: [requestId(fromUid, toUid), fromUid, toUid],
  });
  return { ok: true, status: 'pending' };
}

export async function respondToFriendRequest(
  db: Db,
  uid: string,
  requestIdToAnswer: string,
  accept: boolean,
): Promise<{ ok: true } | { error: string }> {
  const result = await db.execute({
    sql: 'SELECT id, to_uid, status FROM friend_requests WHERE id = ?',
    args: [requestIdToAnswer],
  });
  const row = result.rows[0];
  if (!row) return { error: 'That request is not available.' };
  if (String(row.to_uid) !== uid) return { error: 'That request is not yours to answer.' };
  if (String(row.status) !== 'pending') return { error: 'That request has already been answered.' };
  if (accept && await friendCount(db, uid) >= MAX_FRIENDS) {
    return { error: `You can have up to ${MAX_FRIENDS} friends.` };
  }
  await db.execute({
    sql: `UPDATE friend_requests SET status = ?, responded_at = datetime('now') WHERE id = ?`,
    args: [accept ? 'accepted' : 'declined', requestIdToAnswer],
  });
  return { ok: true };
}

export async function cancelFriendRequest(
  db: Db,
  uid: string,
  requestIdToCancel: string,
): Promise<{ ok: true } | { error: string }> {
  const result = await db.execute({
    sql: 'SELECT from_uid, status FROM friend_requests WHERE id = ?',
    args: [requestIdToCancel],
  });
  const row = result.rows[0];
  if (!row || String(row.from_uid) !== uid) return { error: 'That request is not yours to cancel.' };
  if (String(row.status) !== 'pending') return { error: 'That request has already been answered.' };
  await db.execute({
    sql: `UPDATE friend_requests SET status = 'cancelled', responded_at = datetime('now') WHERE id = ?`,
    args: [requestIdToCancel],
  });
  return { ok: true };
}
