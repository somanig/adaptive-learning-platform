import type { Client } from '@libsql/client/web';
import { canTeach, isStudent } from './access';
import { newJoinCode, normalizeJoinCode } from './joinCode';
import { jsonResponse } from './points';

export type ClassDb = Pick<Client, 'execute'>;

const classIdPattern = /^[A-Za-z0-9_-]{8,64}$/;
const MAX_CLASSES_PER_TEACHER = 10;
const MAX_CLASSES_PER_STUDENT = 10;

function int(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
}

function classSummary(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    name: String(row.name),
    joinCode: String(row.join_code),
    createdAt: String(row.created_at),
    members: int(row.members),
  };
}

async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await request.json();
    return value && typeof value === 'object' && !Array.isArray(value)
      ? value as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

export async function listOwnedClasses(db: ClassDb, uid: string): Promise<Response> {
  const result = await db.execute({
    sql: `SELECT c.id, c.name, c.join_code, c.created_at,
            (SELECT COUNT(*) FROM class_members m WHERE m.class_id = c.id AND m.left_at IS NULL) AS members
          FROM classes c WHERE c.created_by = ? AND c.closed_at IS NULL ORDER BY c.created_at DESC`,
    args: [uid],
  });
  return jsonResponse({ classes: result.rows.map((row) => classSummary(row)) });
}

export async function createClass(db: ClassDb, uid: string, body: Record<string, unknown>): Promise<Response> {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name.length < 2 || name.length > 60) {
    return jsonResponse({ error: 'Give the class a name of 2 to 60 characters.' }, 400);
  }
  const owned = await db.execute({
    sql: 'SELECT COUNT(*) AS total FROM classes WHERE created_by = ? AND closed_at IS NULL',
    args: [uid],
  });
  if (int(owned.rows[0]?.total) >= MAX_CLASSES_PER_TEACHER) {
    return jsonResponse({ error: `You already have ${MAX_CLASSES_PER_TEACHER} open classes. Close one first.`, code: 'CLASS_LIMIT' }, 409);
  }
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const joinCode = newJoinCode();
    const clash = await db.execute({ sql: 'SELECT 1 FROM classes WHERE join_code = ?', args: [joinCode] });
    if (clash.rows.length) continue;
    const id = crypto.randomUUID();
    try {
      await db.execute({
        sql: 'INSERT INTO classes (id, name, join_code, created_by) VALUES (?, ?, ?, ?)',
        args: [id, name, joinCode, uid],
      });
      return jsonResponse({ class: { id, name, joinCode }, created: true });
    } catch {
      // A join-code collision is retried; any other insert failure is reported below.
    }
  }
  return jsonResponse({ error: 'Could not create a join code. Please try again.' }, 503);
}

export async function listStudentClasses(db: ClassDb, uid: string): Promise<Response> {
  const result = await db.execute({
    sql: `SELECT c.id, c.name, c.join_code, c.created_at, m.joined_at
          FROM class_members m JOIN classes c ON c.id = m.class_id
          WHERE m.uid = ? AND m.left_at IS NULL AND c.closed_at IS NULL
          ORDER BY m.joined_at DESC`,
    args: [uid],
  });
  return jsonResponse({
    classes: result.rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      joinedAt: String(row.joined_at),
    })),
  });
}

export async function joinClass(db: ClassDb, uid: string, body: Record<string, unknown>): Promise<Response> {
  const code = normalizeJoinCode(body.code);
  if (!code) return jsonResponse({ error: 'Enter the six-character join code from your teacher.' }, 400);
  const found = await db.execute({
    sql: 'SELECT id, name FROM classes WHERE join_code = ? AND closed_at IS NULL',
    args: [code],
  });
  const classroom = found.rows[0];
  if (!classroom) return jsonResponse({ error: 'That join code was not found. Check it with your teacher.' }, 404);
  const classId = String(classroom.id);
  const existing = await db.execute({
    sql: 'SELECT left_at FROM class_members WHERE class_id = ? AND uid = ?',
    args: [classId, uid],
  });
  if (existing.rows.length && existing.rows[0]?.left_at === null) {
    return jsonResponse({ class: { id: classId, name: String(classroom.name) }, joined: true, duplicate: true });
  }
  const count = await db.execute({
    sql: 'SELECT COUNT(*) AS total FROM class_members WHERE uid = ? AND left_at IS NULL',
    args: [uid],
  });
  if (int(count.rows[0]?.total) >= MAX_CLASSES_PER_STUDENT) {
    return jsonResponse({ error: `You are already in ${MAX_CLASSES_PER_STUDENT} classes. Leave one before joining another.`, code: 'CLASS_LIMIT' }, 409);
  }
  await db.execute({
    sql: `INSERT INTO class_members (class_id, uid) VALUES (?, ?)
          ON CONFLICT(class_id, uid) DO UPDATE SET left_at = NULL, joined_at = datetime('now')`,
    args: [classId, uid],
  });
  return jsonResponse({ class: { id: classId, name: String(classroom.name) }, joined: true, duplicate: false });
}

export async function leaveClass(db: ClassDb, uid: string, body: Record<string, unknown>): Promise<Response> {
  const classId = typeof body.classId === 'string' ? body.classId.trim() : '';
  if (!classIdPattern.test(classId)) return jsonResponse({ error: 'Unknown class.' }, 400);
  const result = await db.execute({
    sql: "UPDATE class_members SET left_at = datetime('now') WHERE class_id = ? AND uid = ? AND left_at IS NULL",
    args: [classId, uid],
  });
  return jsonResponse({ left: int(result.rowsAffected) > 0 });
}

export async function readClassRoster(db: ClassDb, uid: string, classId: string): Promise<Response> {
  const owned = await db.execute({
    sql: 'SELECT id, name FROM classes WHERE id = ? AND created_by = ? AND closed_at IS NULL',
    args: [classId, uid],
  });
  const classroom = owned.rows[0];
  if (!classroom) return jsonResponse({ error: 'Class not found.' }, 404);
  const result = await db.execute({
    sql: `SELECT m.joined_at,
            COALESCE(ap.display_name, mp.full_name, 'Learner') AS display_name,
            COALESCE(mp.primary_level, sp.primary_level) AS primary_level
          FROM class_members m
          LEFT JOIN account_profiles ap ON ap.uid = m.uid
          LEFT JOIN medhora_profiles mp ON mp.uid = m.uid
          LEFT JOIN student_profiles sp ON sp.uid = m.uid
          WHERE m.class_id = ? AND m.left_at IS NULL
          ORDER BY display_name`,
    args: [classId],
  });
  return jsonResponse({
    class: { id: String(classroom.id), name: String(classroom.name) },
    students: result.rows.map((row) => ({
      displayName: String(row.display_name),
      primaryLevel: row.primary_level === null || row.primary_level === undefined ? null : Number(row.primary_level),
      joinedAt: String(row.joined_at),
    })),
  });
}

/** Teacher and student class routes. The caller has already verified the token. */
export async function handleClassRoute(
  db: ClassDb, uid: string, url: URL, request: Request,
): Promise<Response | null> {
  if (url.pathname !== '/api/classes' && !url.pathname.startsWith('/api/classes/')) return null;
  const path = url.pathname.slice('/api/classes'.length).replace(/\/+$/, '');
  const method = request.method;

  if (path === '/owned' && method === 'GET') {
    if (!(await canTeach(db, uid))) return jsonResponse({ error: 'A teacher account is required.' }, 403);
    return listOwnedClasses(db, uid);
  }
  if (path === '' && method === 'POST') {
    if (!(await canTeach(db, uid))) return jsonResponse({ error: 'A teacher account is required.' }, 403);
    const body = await readJsonObject(request);
    if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
    return createClass(db, uid, body);
  }
  if (path === '/mine' && method === 'GET') {
    if (!(await isStudent(db, uid))) return jsonResponse({ error: 'A student profile is required.' }, 403);
    return listStudentClasses(db, uid);
  }
  if (path === '/join' && method === 'POST') {
    if (!(await isStudent(db, uid))) return jsonResponse({ error: 'A student profile is required.' }, 403);
    const body = await readJsonObject(request);
    if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
    return joinClass(db, uid, body);
  }
  if (path === '/leave' && method === 'POST') {
    if (!(await isStudent(db, uid))) return jsonResponse({ error: 'A student profile is required.' }, 403);
    const body = await readJsonObject(request);
    if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
    return leaveClass(db, uid, body);
  }
  const roster = path.match(/^\/([A-Za-z0-9_-]{8,64})\/roster$/);
  if (roster && method === 'GET') {
    if (!(await canTeach(db, uid))) return jsonResponse({ error: 'A teacher account is required.' }, 403);
    return readClassRoster(db, uid, roster[1]!);
  }
  return jsonResponse({ error: 'Not found.' }, 404);
}
