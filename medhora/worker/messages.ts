import type { Client } from '@libsql/client/web';
import { jsonResponse } from './points';

// TASK-098. A student asks their teacher inside the class link, the teacher
// replies, and a parent reads the thread through the guardian link. Text only:
// no attachments, no links and no outside contact details are accepted.

export type MessageDb = Pick<Client, 'execute'>;

const MAX_BODY = 1000;
const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const LINK_PATTERN = /(https?:\/\/|www\.)/i;
const PHONE_PATTERN = /(\+?\d[\d\s().-]{6,}\d)/;

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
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

async function persona(db: MessageDb, uid: string): Promise<string | null> {
  const result = await db.execute({
    sql: 'SELECT persona FROM medhora_profiles WHERE uid = ?',
    args: [uid],
  });
  return result.rows.length ? String(result.rows[0]?.persona) : null;
}

async function isClassMember(db: MessageDb, classId: string, uid: string): Promise<boolean> {
  const result = await db.execute({
    sql: 'SELECT 1 FROM class_members WHERE class_id = ? AND uid = ? AND left_at IS NULL LIMIT 1',
    args: [classId, uid],
  });
  return result.rows.length > 0;
}

async function ownsClass(db: MessageDb, classId: string, uid: string): Promise<boolean> {
  const result = await db.execute({
    sql: 'SELECT 1 FROM classes WHERE id = ? AND created_by = ? AND closed_at IS NULL LIMIT 1',
    args: [classId, uid],
  });
  return result.rows.length > 0;
}

async function isGuardianOf(db: MessageDb, guardianUid: string, studentUid: string): Promise<boolean> {
  const result = await db.execute({
    sql: `SELECT 1 FROM guardian_links
          WHERE guardian_user_id = ? AND learner_id = ? AND status = 'active' LIMIT 1`,
    args: [guardianUid, studentUid],
  });
  return result.rows.length > 0;
}

function bodyProblem(value: unknown): { error: string; code: string } | null {
  const body = text(value);
  if (!body) return { error: 'Write a message before you send it.', code: 'TEXT_REQUIRED' };
  if (body.length > MAX_BODY) {
    return { error: `Keep the message to ${MAX_BODY} characters.`, code: 'TEXT_TOO_LONG' };
  }
  if (LINK_PATTERN.test(body)) {
    return { error: 'Messages cannot contain links. Describe it in your own words.', code: 'NO_LINKS' };
  }
  if (EMAIL_PATTERN.test(body) || PHONE_PATTERN.test(body)) {
    return { error: 'Messages cannot contain contact details.', code: 'NO_CONTACT' };
  }
  return null;
}

function threadSummary(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    classId: String(row.class_id),
    className: String(row.class_name ?? ''),
    studentUid: String(row.student_uid),
    studentName: row.student_name == null ? null : String(row.student_name),
    lastMessageAt: String(row.last_message_at),
    messages: Number(row.messages ?? 0),
  };
}

function messageSummary(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    senderRole: String(row.sender_role),
    body: String(row.body),
    createdAt: String(row.created_at),
  };
}

async function threadRow(db: MessageDb, threadId: string) {
  const result = await db.execute({
    sql: `SELECT t.id, t.class_id, t.student_uid, t.last_message_at, c.name AS class_name,
            p.full_name AS student_name,
            (SELECT COUNT(*) FROM class_messages m WHERE m.thread_id = t.id) AS messages
          FROM message_threads t
          JOIN classes c ON c.id = t.class_id
          LEFT JOIN medhora_profiles p ON p.uid = t.student_uid
          WHERE t.id = ?`,
    args: [threadId],
  });
  return result.rows.length ? threadSummary(result.rows[0]!) : null;
}

async function readThreadMessages(db: MessageDb, threadId: string) {
  const result = await db.execute({
    sql: `SELECT id, sender_role, body, created_at FROM class_messages
          WHERE thread_id = ? ORDER BY created_at, rowid`,
    args: [threadId],
  });
  return result.rows.map((row) => messageSummary(row));
}

/** A student opens one thread per class; a repeat call returns the same thread. */
export async function openThread(db: MessageDb, uid: string, body: Record<string, unknown>): Promise<Response> {
  if ((await persona(db, uid)) !== 'student') {
    return jsonResponse({ error: 'A student profile is required.' }, 403);
  }
  const classId = text(body.classId);
  if (!classId) return jsonResponse({ error: 'Choose the class to write to.' }, 400);
  if (!(await isClassMember(db, classId, uid))) {
    return jsonResponse({ error: 'You are not in that class.', code: 'NOT_IN_CLASS' }, 403);
  }

  const existing = await db.execute({
    sql: 'SELECT id FROM message_threads WHERE class_id = ? AND student_uid = ?',
    args: [classId, uid],
  });
  if (existing.rows.length) {
    const id = String(existing.rows[0]?.id);
    return jsonResponse({ thread: await threadRow(db, id), created: false });
  }

  const id = crypto.randomUUID();
  await db.execute({
    sql: 'INSERT INTO message_threads (id, class_id, student_uid) VALUES (?, ?, ?)',
    args: [id, classId, uid],
  });
  return jsonResponse({ thread: await threadRow(db, id), created: true }, 201);
}

/** Students see their own threads, teachers the threads of classes they own. */
export async function listThreads(db: MessageDb, uid: string): Promise<Response> {
  const role = await persona(db, uid);
  if (role === 'student') {
    const result = await db.execute({
      sql: `SELECT t.id, t.class_id, t.student_uid, t.last_message_at, c.name AS class_name,
              p.full_name AS student_name,
              (SELECT COUNT(*) FROM class_messages m WHERE m.thread_id = t.id) AS messages
            FROM message_threads t
            JOIN classes c ON c.id = t.class_id
            LEFT JOIN medhora_profiles p ON p.uid = t.student_uid
            WHERE t.student_uid = ? ORDER BY t.last_message_at DESC`,
      args: [uid],
    });
    return jsonResponse({ threads: result.rows.map((row) => threadSummary(row)) });
  }
  if (role === 'teacher') {
    const result = await db.execute({
      sql: `SELECT t.id, t.class_id, t.student_uid, t.last_message_at, c.name AS class_name,
              p.full_name AS student_name,
              (SELECT COUNT(*) FROM class_messages m WHERE m.thread_id = t.id) AS messages
            FROM message_threads t
            JOIN classes c ON c.id = t.class_id
            LEFT JOIN medhora_profiles p ON p.uid = t.student_uid
            WHERE c.created_by = ? AND c.closed_at IS NULL ORDER BY t.last_message_at DESC`,
      args: [uid],
    });
    return jsonResponse({ threads: result.rows.map((row) => threadSummary(row)) });
  }
  if (role === 'parent') {
    const result = await db.execute({
      sql: `SELECT t.id, t.class_id, t.student_uid, t.last_message_at, c.name AS class_name,
              p.full_name AS student_name,
              (SELECT COUNT(*) FROM class_messages m WHERE m.thread_id = t.id) AS messages
            FROM message_threads t
            JOIN classes c ON c.id = t.class_id
            LEFT JOIN medhora_profiles p ON p.uid = t.student_uid
            JOIN guardian_links g ON g.learner_id = t.student_uid
                 AND g.guardian_user_id = ? AND g.status = 'active'
            ORDER BY t.last_message_at DESC`,
      args: [uid],
    });
    return jsonResponse({ threads: result.rows.map((row) => threadSummary(row)), readOnly: true });
  }
  return jsonResponse({ error: 'A student, teacher or parent profile is required.' }, 403);
}

export async function readThread(db: MessageDb, uid: string, threadId: string): Promise<Response> {
  const thread = await threadRow(db, threadId);
  if (!thread) return jsonResponse({ error: 'That conversation does not exist.' }, 404);

  const role = await persona(db, uid);
  let allowed = false;
  if (role === 'student') allowed = thread.studentUid === uid && (await isClassMember(db, thread.classId, uid));
  else if (role === 'teacher') allowed = await ownsClass(db, thread.classId, uid);
  else if (role === 'parent') allowed = await isGuardianOf(db, uid, thread.studentUid);

  if (!allowed) return jsonResponse({ error: 'That conversation does not exist.' }, 404);

  return jsonResponse({
    thread,
    messages: await readThreadMessages(db, threadId),
    readOnly: role === 'parent',
  });
}

export async function postMessage(
  db: MessageDb,
  uid: string,
  threadId: string,
  body: Record<string, unknown>,
): Promise<Response> {
  const extra = Object.keys(body).filter((key) => key !== 'body');
  if (extra.length) {
    return jsonResponse({ error: 'Messages are text only.', code: 'TEXT_ONLY', fields: extra }, 400);
  }

  const problem = bodyProblem(body.body);
  if (problem) return jsonResponse(problem, 400);

  const thread = await threadRow(db, threadId);
  if (!thread) return jsonResponse({ error: 'That conversation does not exist.' }, 404);

  const role = await persona(db, uid);
  if (role === 'parent') {
    return jsonResponse({ error: 'A parent can read this conversation but not write to it.', code: 'READ_ONLY' }, 403);
  }

  let senderRole: 'student' | 'teacher' | null = null;
  if (role === 'student' && thread.studentUid === uid && (await isClassMember(db, thread.classId, uid))) {
    senderRole = 'student';
  } else if (role === 'teacher' && (await ownsClass(db, thread.classId, uid))) {
    senderRole = 'teacher';
  }
  if (!senderRole) return jsonResponse({ error: 'That conversation does not exist.' }, 404);

  const id = crypto.randomUUID();
  await db.execute({
    sql: `INSERT INTO class_messages (id, thread_id, sender_uid, sender_role, body)
          VALUES (?, ?, ?, ?, ?)`,
    args: [id, threadId, uid, senderRole, text(body.body)],
  });
  await db.execute({
    sql: `UPDATE message_threads SET last_message_at = datetime('now') WHERE id = ?`,
    args: [threadId],
  });

  return jsonResponse({
    message: { id, senderRole, body: text(body.body) },
    messages: await readThreadMessages(db, threadId),
  }, 201);
}

export async function handleMessageRoute(
  db: MessageDb,
  uid: string,
  url: URL,
  request: Request,
): Promise<Response | null> {
  if (!url.pathname.startsWith('/api/messages')) return null;

  const path = url.pathname.slice('/api/messages'.length) || '/';
  const method = request.method;

  if (path === '/threads' && method === 'GET') return listThreads(db, uid);
  if (path === '/threads' && method === 'POST') {
    const body = await readJsonObject(request);
    if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
    return openThread(db, uid, body);
  }

  const one = path.match(/^\/threads\/([A-Za-z0-9_-]{8,64})$/);
  if (one && method === 'GET') return readThread(db, uid, one[1]!);
  if (one && method === 'POST') {
    const body = await readJsonObject(request);
    if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
    return postMessage(db, uid, one[1]!, body);
  }

  return jsonResponse({ error: 'Not found.' }, 404);
}
