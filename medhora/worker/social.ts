import type { Client } from '@libsql/client/web';
import { generateCode, jsonResponse, newId, numberValue, readJsonBody, text } from './http';
import type { LearnerContext } from './features';

export const MAX_FRIENDS = 5;

async function friendCodeFor(db: Client, uid: string): Promise<string> {
  const existing = await db.execute({ sql: 'SELECT code FROM friend_codes WHERE uid = ?', args: [uid] });
  if (existing.rows.length > 0) return String(existing.rows[0]!.code);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateCode(6);
    const clash = await db.execute({ sql: 'SELECT 1 AS taken FROM friend_codes WHERE code = ?', args: [code] });
    if (clash.rows.length > 0) continue;
    await db.execute({ sql: 'INSERT INTO friend_codes (uid, code) VALUES (?, ?)', args: [uid, code] });
    return code;
  }
  throw new Error('Could not create a friend code.');
}

async function friendCount(db: Client, uid: string): Promise<number> {
  const result = await db.execute({
    sql: `SELECT COUNT(*) AS total FROM friendships
          WHERE status = 'accepted' AND (requester_uid = ? OR addressee_uid = ?)`,
    args: [uid, uid],
  });
  return numberValue(result.rows[0]?.total);
}

async function nameFor(db: Client, uid: string): Promise<string> {
  const result = await db.execute({
    sql: 'SELECT full_name FROM medhora_profiles WHERE uid = ?',
    args: [uid],
  });
  return result.rows.length > 0 ? String(result.rows[0]!.full_name) : 'Learner';
}

async function handleStudyOverview(db: Client, ctx: LearnerContext): Promise<Response> {
  const [friends, incoming, outgoing, rooms, code] = await Promise.all([
    db.execute({
      sql: `SELECT f.id, CASE WHEN f.requester_uid = ? THEN f.addressee_uid ELSE f.requester_uid END AS other_uid
            FROM friendships f
            WHERE f.status = 'accepted' AND (f.requester_uid = ? OR f.addressee_uid = ?)
            ORDER BY f.responded_at DESC`,
      args: [ctx.uid, ctx.uid, ctx.uid],
    }),
    db.execute({
      sql: `SELECT f.id, f.requester_uid AS other_uid FROM friendships f
            WHERE f.addressee_uid = ? AND f.status = 'pending' ORDER BY f.created_at DESC`,
      args: [ctx.uid],
    }),
    db.execute({
      sql: `SELECT f.id, f.addressee_uid AS other_uid FROM friendships f
            WHERE f.requester_uid = ? AND f.status = 'pending' ORDER BY f.created_at DESC`,
      args: [ctx.uid],
    }),
    db.execute({
      sql: `SELECT r.id, r.code, r.name, r.topic, r.owner_uid,
                   (SELECT COUNT(*) FROM study_room_members m WHERE m.room_id = r.id) AS members
            FROM study_rooms r
            WHERE EXISTS (SELECT 1 FROM study_room_members m WHERE m.room_id = r.id AND m.uid = ?)
            ORDER BY r.created_at DESC`,
      args: [ctx.uid],
    }),
    friendCodeFor(db, ctx.uid),
  ]);

  const withNames = async (rows: { id: string; otherUid: string }[]) =>
    Promise.all(
      rows.map(async (row) => ({ id: row.id, uid: row.otherUid, name: await nameFor(db, row.otherUid) })),
    );

  return jsonResponse({
    code,
    maxFriends: MAX_FRIENDS,
    friends: await withNames(
      friends.rows.map((row) => ({ id: String(row.id), otherUid: String(row.other_uid) })),
    ),
    incoming: await withNames(
      incoming.rows.map((row) => ({ id: String(row.id), otherUid: String(row.other_uid) })),
    ),
    outgoing: await withNames(
      outgoing.rows.map((row) => ({ id: String(row.id), otherUid: String(row.other_uid) })),
    ),
    rooms: rooms.rows.map((row) => ({
      id: String(row.id),
      code: String(row.code),
      name: String(row.name),
      topic: row.topic === null ? null : String(row.topic),
      owner: String(row.owner_uid) === ctx.uid,
      members: numberValue(row.members),
    })),
  });
}

async function handleInvite(db: Client, ctx: LearnerContext, request: Request): Promise<Response> {
  const body = await readJsonBody(request);
  const code = text(body?.code, 12).toUpperCase();
  if (!code) return jsonResponse({ error: 'Enter your friend’s code.' }, 400);
  const owner = await db.execute({ sql: 'SELECT uid FROM friend_codes WHERE code = ?', args: [code] });
  if (!owner.rows.length) return jsonResponse({ error: 'That code does not belong to anyone yet.' }, 404);
  const otherUid = String(owner.rows[0]!.uid);
  if (otherUid === ctx.uid) return jsonResponse({ error: 'That is your own code. Share it with a friend instead.' }, 400);

  const existing = await db.execute({
    sql: `SELECT id, status FROM friendships
          WHERE (requester_uid = ? AND addressee_uid = ?) OR (requester_uid = ? AND addressee_uid = ?)`,
    args: [ctx.uid, otherUid, otherUid, ctx.uid],
  });
  if (existing.rows.length > 0) {
    const status = String(existing.rows[0]!.status);
    return jsonResponse(
      { error: status === 'accepted' ? 'You are already in each other’s circle.' : 'You have already sent an invite to this learner.' },
      409,
    );
  }
  if ((await friendCount(db, ctx.uid)) >= MAX_FRIENDS) {
    return jsonResponse({ error: `You can have up to ${MAX_FRIENDS} friends in your circle.` }, 400);
  }
  await db.execute({
    sql: `INSERT INTO friendships (id, requester_uid, addressee_uid, status) VALUES (?, ?, ?, 'pending')`,
    args: [newId('fr'), ctx.uid, otherUid],
  });
  return jsonResponse({ invited: true, name: await nameFor(db, otherUid) });
}

async function handleRespond(db: Client, ctx: LearnerContext, request: Request): Promise<Response> {
  const body = await readJsonBody(request);
  const accept = body?.accept === true;
  const id = text(body?.id, 60);
  if (!id) return jsonResponse({ error: 'Choose an invite to answer.' }, 400);
  const invite = await db.execute({
    sql: `SELECT id, requester_uid FROM friendships WHERE id = ? AND addressee_uid = ? AND status = 'pending'`,
    args: [id, ctx.uid],
  });
  if (!invite.rows.length) return jsonResponse({ error: 'That invite is no longer waiting.' }, 404);
  if (accept) {
    const [mine, theirs] = await Promise.all([friendCount(db, ctx.uid), friendCount(db, String(invite.rows[0]!.requester_uid))]);
    if (mine >= MAX_FRIENDS || theirs >= MAX_FRIENDS) {
      return jsonResponse({ error: `A circle holds up to ${MAX_FRIENDS} friends, so this invite cannot be accepted.` }, 400);
    }
  }
  await db.execute({
    sql: `UPDATE friendships SET status = ?, responded_at = datetime('now') WHERE id = ?`,
    args: [accept ? 'accepted' : 'declined', id],
  });
  return jsonResponse({ accepted: accept });
}

async function handleRemoveFriend(db: Client, ctx: LearnerContext, request: Request): Promise<Response> {
  const body = await readJsonBody(request);
  const id = text(body?.id, 60);
  if (!id) return jsonResponse({ error: 'Choose a friend to remove.' }, 400);
  await db.execute({
    sql: `DELETE FROM friendships
          WHERE id = ? AND (requester_uid = ? OR addressee_uid = ?)`,
    args: [id, ctx.uid, ctx.uid],
  });
  return jsonResponse({ removed: true });
}

async function handleCreateRoom(db: Client, ctx: LearnerContext, request: Request): Promise<Response> {
  const body = await readJsonBody(request);
  const name = text(body?.name, 80);
  const topic = text(body?.topic, 80);
  if (!name) return jsonResponse({ error: 'Give the room a name.' }, 400);
  let code = generateCode(6);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const clash = await db.execute({ sql: 'SELECT 1 AS taken FROM study_rooms WHERE code = ?', args: [code] });
    if (clash.rows.length === 0) break;
    code = generateCode(6);
  }
  const id = newId('room');
  await db.execute({
    sql: 'INSERT INTO study_rooms (id, code, name, owner_uid, topic) VALUES (?, ?, ?, ?, ?)',
    args: [id, code, name, ctx.uid, topic || null],
  });
  await db.execute({
    sql: 'INSERT INTO study_room_members (room_id, uid) VALUES (?, ?)',
    args: [id, ctx.uid],
  });
  return jsonResponse({ room: { id, code, name, topic: topic || null, owner: true, members: 1 } });
}

async function handleJoinRoom(db: Client, ctx: LearnerContext, request: Request): Promise<Response> {
  const body = await readJsonBody(request);
  const code = text(body?.code, 12).toUpperCase();
  if (!code) return jsonResponse({ error: 'Enter the room code.' }, 400);
  const room = await db.execute({ sql: 'SELECT id, name FROM study_rooms WHERE code = ?', args: [code] });
  if (!room.rows.length) return jsonResponse({ error: 'No room uses that code.' }, 404);
  const roomId = String(room.rows[0]!.id);
  await db.execute({
    sql: 'INSERT INTO study_room_members (room_id, uid) VALUES (?, ?) ON CONFLICT(room_id, uid) DO NOTHING',
    args: [roomId, ctx.uid],
  });
  return jsonResponse({ joined: true, roomId, name: String(room.rows[0]!.name) });
}

async function handleRoomDetail(
  db: Client,
  ctx: LearnerContext,
  roomId: string,
  request: Request,
): Promise<Response> {
  const member = await db.execute({
    sql: 'SELECT 1 AS member FROM study_room_members WHERE room_id = ? AND uid = ?',
    args: [roomId, ctx.uid],
  });
  if (!member.rows.length) return jsonResponse({ error: 'Join the room with its code first.' }, 403);

  if (request.method === 'POST') {
    const body = await readJsonBody(request);
    const message = text(body?.body, 500);
    if (!message) return jsonResponse({ error: 'Write a message before sending it.' }, 400);
    await db.execute({
      sql: 'INSERT INTO study_room_messages (id, room_id, uid, body) VALUES (?, ?, ?, ?)',
      args: [newId('msg'), roomId, ctx.uid, message],
    });
  }

  const [room, messages] = await Promise.all([
    db.execute({
      sql: `SELECT r.id, r.code, r.name, r.topic,
                   (SELECT COUNT(*) FROM study_room_members m WHERE m.room_id = r.id) AS members
            FROM study_rooms r WHERE r.id = ?`,
      args: [roomId],
    }),
    db.execute({
      sql: `SELECT m.id, m.uid, m.body, m.created_at, p.full_name AS name
            FROM study_room_messages m LEFT JOIN medhora_profiles p ON p.uid = m.uid
            WHERE m.room_id = ? ORDER BY m.created_at DESC LIMIT 50`,
      args: [roomId],
    }),
  ]);
  if (!room.rows.length) return jsonResponse({ error: 'Room not found.' }, 404);
  const row = room.rows[0]!;
  return jsonResponse({
    room: {
      id: String(row.id),
      code: String(row.code),
      name: String(row.name),
      topic: row.topic === null ? null : String(row.topic),
      members: numberValue(row.members),
    },
    messages: messages.rows
      .map((message) => ({
        id: String(message.id),
        uid: String(message.uid),
        name: message.name === null ? 'Learner' : String(message.name),
        body: String(message.body),
        createdAt: String(message.created_at),
        mine: String(message.uid) === ctx.uid,
      }))
      .reverse(),
  });
}

export async function handleStudyRoute(
  db: Client,
  ctx: LearnerContext,
  url: URL,
  request: Request,
): Promise<Response | null> {
  const path = url.pathname;
  const method = request.method;
  if (path === '/api/study' && method === 'GET') return handleStudyOverview(db, ctx);
  if (path === '/api/study/friends' && method === 'POST') return handleInvite(db, ctx, request);
  if (path === '/api/study/friends/respond' && method === 'POST') return handleRespond(db, ctx, request);
  if (path === '/api/study/friends/remove' && method === 'POST') return handleRemoveFriend(db, ctx, request);
  if (path === '/api/study/rooms' && method === 'POST') return handleCreateRoom(db, ctx, request);
  if (path === '/api/study/rooms/join' && method === 'POST') return handleJoinRoom(db, ctx, request);
  const detail = path.match(/^\/api\/study\/rooms\/([^/]+)$/);
  if (detail && (method === 'GET' || method === 'POST')) {
    return handleRoomDetail(db, ctx, decodeURIComponent(detail[1]!), request);
  }
  return null;
}
