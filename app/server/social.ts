import type { Ctx } from './audit';
import { recordAudit } from './audit';
import type { StudentRow } from './auth';
import { optionalText } from './db/database';
import { conflict, forbidden, invalidInput, notFound } from './errors';
import { linkCode as makeCode, newId } from './ids';

/** A learner may study with up to five friends. */
export const MAX_FRIENDS = 5;

export interface FriendRow {
  id: string;
  studentId: string;
  displayName: string;
  username: string;
  status: 'pending' | 'accepted' | 'declined';
  direction: 'outgoing' | 'incoming';
}

function studentByUsername(ctx: Ctx, username: string): { id: string; displayName: string; username: string } | null {
  const row = ctx.db.get(
    `SELECT s.id, u.display_name, u.username FROM students s JOIN users u ON u.id = s.user_id
      WHERE u.username = ? AND u.enabled = 1`,
    [username.trim().toLowerCase()],
  );
  if (!row) return null;
  return { id: String(row.id), displayName: String(row.display_name), username: String(row.username) };
}

function nameOf(ctx: Ctx, studentId: string): { displayName: string; username: string } {
  const row = ctx.db.get(
    'SELECT u.display_name, u.username FROM students s JOIN users u ON u.id = s.user_id WHERE s.id = ?',
    [studentId],
  );
  return {
    displayName: String(row?.display_name ?? 'Learner'),
    username: String(row?.username ?? ''),
  };
}

function activeCount(ctx: Ctx, studentId: string): number {
  const row = ctx.db.get(
    `SELECT COUNT(*) AS total FROM friendships
      WHERE status IN ('pending', 'accepted')
        AND (requester_student_id = ? OR addressee_student_id = ?)`,
    [studentId, studentId],
  );
  return row ? Number(row.total) : 0;
}

export function friendsFor(ctx: Ctx, studentId: string): FriendRow[] {
  const rows = ctx.db.all(
    `SELECT id, requester_student_id, addressee_student_id, status FROM friendships
      WHERE status IN ('pending', 'accepted') AND (requester_student_id = ? OR addressee_student_id = ?)
      ORDER BY created_at DESC`,
    [studentId, studentId],
  );
  return rows.map((row) => {
    const outgoing = String(row.requester_student_id) === studentId;
    const other = outgoing ? String(row.addressee_student_id) : String(row.requester_student_id);
    const who = nameOf(ctx, other);
    return {
      id: String(row.id),
      studentId: other,
      displayName: who.displayName,
      username: who.username,
      status: String(row.status) as FriendRow['status'],
      direction: outgoing ? 'outgoing' : 'incoming',
    };
  });
}

export function inviteFriend(ctx: Ctx, student: StudentRow, username: string): { message: string } {
  const other = studentByUsername(ctx, username);
  if (!other) throw notFound();
  if (other.id === student.id) throw invalidInput('That is your own name.');
  if (activeCount(ctx, student.id) >= MAX_FRIENDS) {
    throw conflict(`You can study with up to ${MAX_FRIENDS} friends. Remove one to invite someone new.`);
  }
  const existing = ctx.db.get(
    `SELECT id, status FROM friendships
      WHERE (requester_student_id = ? AND addressee_student_id = ?)
         OR (requester_student_id = ? AND addressee_student_id = ?)`,
    [student.id, other.id, other.id, student.id],
  );
  if (existing && String(existing.status) === 'accepted') {
    throw conflict('You already study with this friend.');
  }
  const at = ctx.clock().toISOString();
  if (existing) {
    ctx.db.run(
      `UPDATE friendships SET status = 'pending', requester_student_id = ?, addressee_student_id = ?,
        created_at = ?, responded_at = NULL WHERE id = ?`,
      [student.id, other.id, at, String(existing.id)],
    );
  } else {
    ctx.db.run(
      'INSERT INTO friendships (id, requester_student_id, addressee_student_id, status, created_at) VALUES (?, ?, ?, ?, ?)',
      [newId('frd'), student.id, other.id, 'pending', at],
    );
  }
  recordAudit(ctx, student.userId, 'friend.invited', 'student');
  return { message: `Invite sent to ${other.displayName}.` };
}

export function respondToFriend(ctx: Ctx, student: StudentRow, friendshipId: string, accept: boolean): { message: string } {
  const row = ctx.db.get('SELECT id, addressee_student_id, status FROM friendships WHERE id = ?', [friendshipId]);
  if (!row) throw notFound();
  if (String(row.addressee_student_id) !== student.id) throw forbidden();
  if (String(row.status) !== 'pending') throw conflict('That invite has already been answered.');
  ctx.db.run('UPDATE friendships SET status = ?, responded_at = ? WHERE id = ?', [
    accept ? 'accepted' : 'declined',
    ctx.clock().toISOString(),
    friendshipId,
  ]);
  recordAudit(ctx, student.userId, accept ? 'friend.accepted' : 'friend.declined', 'student');
  return { message: accept ? 'You now study together.' : 'Invite declined.' };
}

export function removeFriend(ctx: Ctx, student: StudentRow, friendshipId: string): { message: string } {
  const row = ctx.db.get(
    'SELECT id, requester_student_id, addressee_student_id FROM friendships WHERE id = ?',
    [friendshipId],
  );
  if (!row) throw notFound();
  const mine = String(row.requester_student_id) === student.id || String(row.addressee_student_id) === student.id;
  if (!mine) throw forbidden();
  ctx.db.run("UPDATE friendships SET status = 'removed', responded_at = ? WHERE id = ?", [
    ctx.clock().toISOString(),
    friendshipId,
  ]);
  recordAudit(ctx, student.userId, 'friend.removed', 'student');
  return { message: 'Removed from your study circle.' };
}

function areFriends(ctx: Ctx, a: string, b: string): boolean {
  const row = ctx.db.get(
    `SELECT id FROM friendships WHERE status = 'accepted'
      AND ((requester_student_id = ? AND addressee_student_id = ?)
        OR (requester_student_id = ? AND addressee_student_id = ?))`,
    [a, b, a, b],
  );
  return row !== null;
}

function isMember(ctx: Ctx, roomId: string, studentId: string): boolean {
  return ctx.db.get('SELECT room_id FROM study_room_members WHERE room_id = ? AND student_id = ?', [
    roomId,
    studentId,
  ]) !== null;
}

export interface RoomSummary {
  id: string;
  name: string;
  subject: string;
  code: string;
  goal: string;
  ownerName: string;
  isOwner: boolean;
  members: number;
}

export function createRoom(
  ctx: Ctx,
  student: StudentRow,
  input: { name: string; subject: string; goal?: string },
): RoomSummary {
  const name = input.name.trim().slice(0, 60);
  if (name.length < 2) throw invalidInput('Give the room a name of at least two letters.');
  const subject = input.subject.trim().toLowerCase().slice(0, 30) || 'maths';
  const id = newId('room');
  const code = makeCode();
  const at = ctx.clock().toISOString();
  ctx.db.run(
    'INSERT INTO study_rooms (id, owner_student_id, name, subject, code, goal, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, student.id, name, subject, code, (input.goal ?? '').trim().slice(0, 120), at],
  );
  ctx.db.run('INSERT INTO study_room_members (room_id, student_id, joined_at) VALUES (?, ?, ?)', [
    id,
    student.id,
    at,
  ]);
  recordAudit(ctx, student.userId, 'study_room.created', 'student');
  return {
    id,
    name,
    subject,
    code,
    goal: (input.goal ?? '').trim().slice(0, 120),
    ownerName: student.displayName,
    isOwner: true,
    members: 1,
  };
}

export function roomsFor(ctx: Ctx, student: StudentRow): RoomSummary[] {
  const rows = ctx.db.all(
    `SELECT r.id, r.name, r.subject, r.code, r.goal, r.owner_student_id, u.display_name,
            (SELECT COUNT(*) FROM study_room_members m WHERE m.room_id = r.id) AS members
       FROM study_rooms r
       JOIN students s ON s.id = r.owner_student_id
       JOIN users u ON u.id = s.user_id
      WHERE r.closed_at IS NULL
        AND (r.owner_student_id = ? OR r.id IN (SELECT room_id FROM study_room_members WHERE student_id = ?))
      ORDER BY r.created_at DESC`,
    [student.id, student.id],
  );
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    subject: String(row.subject),
    code: String(row.code),
    goal: optionalText(row.goal) ?? '',
    ownerName: String(row.display_name),
    isOwner: String(row.owner_student_id) === student.id,
    members: Number(row.members),
  }));
}

export function joinRoom(ctx: Ctx, student: StudentRow, code: string): RoomSummary {
  const row = ctx.db.get(
    'SELECT id, owner_student_id, name, subject, code, goal, closed_at FROM study_rooms WHERE code = ?',
    [code.trim().toUpperCase()],
  );
  if (!row) throw notFound();
  if (row.closed_at) throw conflict('That room has closed.');
  const roomId = String(row.id);
  const owner = String(row.owner_student_id);
  if (owner !== student.id && !areFriends(ctx, owner, student.id)) {
    throw forbidden();
  }
  if (!isMember(ctx, roomId, student.id)) {
    ctx.db.run('INSERT INTO study_room_members (room_id, student_id, joined_at) VALUES (?, ?, ?)', [
      roomId,
      student.id,
      ctx.clock().toISOString(),
    ]);
  }
  return {
    id: roomId,
    name: String(row.name),
    subject: String(row.subject),
    code: String(row.code),
    goal: optionalText(row.goal) ?? '',
    ownerName: nameOf(ctx, owner).displayName,
    isOwner: owner === student.id,
    members: roomsFor(ctx, student).find((room) => room.id === roomId)?.members ?? 1,
  };
}

export interface RoomDetail {
  room: RoomSummary;
  members: { studentId: string; displayName: string }[];
  messages: { id: string; displayName: string; body: string; at: string }[];
}

export function roomDetail(ctx: Ctx, student: StudentRow, roomId: string): RoomDetail {
  if (!isMember(ctx, roomId, student.id)) throw forbidden();
  const room = roomsFor(ctx, student).find((candidate) => candidate.id === roomId);
  if (!room) throw notFound();
  const members = ctx.db
    .all(
      `SELECT m.student_id, u.display_name FROM study_room_members m
        JOIN students s ON s.id = m.student_id JOIN users u ON u.id = s.user_id
        WHERE m.room_id = ? ORDER BY m.joined_at`,
      [roomId],
    )
    .map((row) => ({ studentId: String(row.student_id), displayName: String(row.display_name) }));
  const messages = ctx.db
    .all(
      `SELECT m.id, m.body, m.at, u.display_name FROM study_room_messages m
        JOIN students s ON s.id = m.student_id JOIN users u ON u.id = s.user_id
        WHERE m.room_id = ? ORDER BY m.at DESC LIMIT 20`,
      [roomId],
    )
    .map((row) => ({
      id: String(row.id),
      displayName: String(row.display_name),
      body: String(row.body),
      at: String(row.at),
    }))
    .reverse();
  return { room, members, messages };
}

export function postRoomMessage(ctx: Ctx, student: StudentRow, roomId: string, body: string): RoomDetail {
  if (!isMember(ctx, roomId, student.id)) throw forbidden();
  const text = body.trim().slice(0, 240);
  if (text.length === 0) throw invalidInput('Write a short message first.');
  ctx.db.run('INSERT INTO study_room_messages (id, room_id, student_id, body, at) VALUES (?, ?, ?, ?, ?)', [
    newId('msg'),
    roomId,
    student.id,
    text,
    ctx.clock().toISOString(),
  ]);
  return roomDetail(ctx, student, roomId);
}

export function leaveRoom(ctx: Ctx, student: StudentRow, roomId: string): { message: string } {
  const row = ctx.db.get('SELECT owner_student_id FROM study_rooms WHERE id = ?', [roomId]);
  if (!row) throw notFound();
  if (String(row.owner_student_id) === student.id) {
    ctx.db.run('UPDATE study_rooms SET closed_at = ? WHERE id = ?', [ctx.clock().toISOString(), roomId]);
    return { message: 'Room closed.' };
  }
  ctx.db.run('DELETE FROM study_room_members WHERE room_id = ? AND student_id = ?', [roomId, student.id]);
  return { message: 'You left the room.' };
}

/** A teacher joins a learner's class with the code the learner shows a grown-up. */
export function addToClass(ctx: Ctx, teacherUserId: string, code: string): { studentId: string } {
  const found = ctx.db.get("SELECT id, student_id FROM link_codes WHERE code = ? AND status = 'active'", [
    code.trim().toUpperCase(),
  ]);
  if (!found) throw notFound();
  const studentId = String(found.student_id);
  const existing = ctx.db.get('SELECT id FROM class_links WHERE teacher_user_id = ? AND student_id = ?', [
    teacherUserId,
    studentId,
  ]);
  if (existing) {
    ctx.db.run("UPDATE class_links SET status = 'active' WHERE id = ?", [String(existing.id)]);
  } else {
    ctx.db.run(
      'INSERT INTO class_links (id, teacher_user_id, student_id, status, created_at) VALUES (?, ?, ?, ?, ?)',
      [newId('cls'), teacherUserId, studentId, 'active', ctx.clock().toISOString()],
    );
  }
  recordAudit(ctx, teacherUserId, 'class.linked', 'student');
  return { studentId };
}

export interface ClassMember {
  studentId: string;
  displayName: string;
  level: string;
  attempts: number;
  correct: number;
  lastActiveAt: string | null;
}

export function classFor(ctx: Ctx, teacherUserId: string): ClassMember[] {
  const rows = ctx.db.all(
    `SELECT c.student_id, u.display_name, s.level,
            (SELECT COUNT(*) FROM attempts a WHERE a.student_id = c.student_id) AS attempts,
            (SELECT COUNT(*) FROM attempts a WHERE a.student_id = c.student_id AND a.correct = 1) AS correct,
            (SELECT MAX(a.at) FROM attempts a WHERE a.student_id = c.student_id) AS last_at
       FROM class_links c
       JOIN students s ON s.id = c.student_id
       JOIN users u ON u.id = s.user_id
      WHERE c.teacher_user_id = ? AND c.status = 'active'
      ORDER BY u.display_name`,
    [teacherUserId],
  );
  return rows.map((row) => ({
    studentId: String(row.student_id),
    displayName: String(row.display_name),
    level: String(row.level),
    attempts: Number(row.attempts),
    correct: Number(row.correct),
    lastActiveAt: optionalText(row.last_at),
  }));
}
