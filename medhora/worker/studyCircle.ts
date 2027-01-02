import {
  CHEER_MESSAGES, findCheerMessage, findStudyTopic, STUDY_SESSION_REWARD, STUDY_TOPICS,
  STUDY_WEEKLY_GOAL_MINUTES,
} from '../shared/world';
import {
  awardPoints, ensureWallet, jsonResponse, minutesBetween, readWallet, singaporeDayKey, type WorldDb,
} from './points';

const codePattern = /^[A-Z0-9]{6}$/;
const idPattern = /^[A-Za-z0-9_-]{8,64}$/;
const MAX_SESSIONS_PER_DAY = 6;

function int(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
}

/** Monday of the current Singapore week, as a YYYY-MM-DD key. */
export function singaporeWeekStart(now: Date = new Date()): string {
  const day = singaporeDayKey(now);
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  const back = (weekday + 6) % 7;
  return new Date(Date.parse(`${day}T00:00:00Z`) - back * 86400000).toISOString().slice(0, 10);
}

function newJoinCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
}

type CircleRow = { id: string; name: string; join_code: string; created_at: string };

async function memberships(db: WorldDb, uid: string): Promise<CircleRow[]> {
  const result = await db.execute({
    sql: `SELECT c.id, c.name, c.join_code, c.created_at FROM study_circle_members m
          JOIN study_circles c ON c.id = m.circle_id
          WHERE m.uid = ? AND m.left_at IS NULL AND c.closed_at IS NULL
          ORDER BY m.joined_at`,
    args: [uid],
  });
  return result.rows.map((row) => ({
    id: String(row.id), name: String(row.name), join_code: String(row.join_code), created_at: String(row.created_at),
  }));
}

export async function readStudyCircle(db: WorldDb, uid: string, now: Date = new Date()) {
  const day = singaporeDayKey(now);
  const weekStart = singaporeWeekStart(now);
  const circles = await memberships(db, uid);
  const circle = circles[0] ?? null;
  const [sessions, wallet] = await Promise.all([
    db.execute({
      sql: `SELECT id, topic, goal_minutes, status, minutes, started_at, completed_at FROM study_sessions
            WHERE uid = ? ORDER BY started_at DESC LIMIT 10`,
      args: [uid],
    }),
    ensureWallet(db, uid),
  ]);

  const ownWeek = await db.execute({
    sql: `SELECT COALESCE(SUM(minutes), 0) AS minutes, COUNT(*) AS sessions FROM study_sessions
          WHERE uid = ? AND status = 'completed' AND date(completed_at, '+8 hours') >= ?`,
    args: [uid, weekStart],
  });

  let group: { memberCount: number; minutes: number; targetMinutes: number; cheersToday: number; cheers: { messageId: string; count: number }[] } | null = null;
  let cheeredToday = false;
  if (circle) {
    const [members, minutes, cheers] = await Promise.all([
      db.execute({
        sql: `SELECT COUNT(*) AS total FROM study_circle_members WHERE circle_id = ? AND left_at IS NULL`,
        args: [circle.id],
      }),
      db.execute({
        sql: `SELECT COALESCE(SUM(s.minutes), 0) AS minutes FROM study_sessions s
              JOIN study_circle_members m ON m.uid = s.uid AND m.circle_id = ?
              WHERE m.left_at IS NULL AND s.status = 'completed' AND date(s.completed_at, '+8 hours') >= ?`,
        args: [circle.id, weekStart],
      }),
      db.execute({
        sql: `SELECT message_id, COUNT(*) AS total FROM study_circle_cheers
              WHERE circle_id = ? AND day = ? GROUP BY message_id`,
        args: [circle.id, day],
      }),
    ]);
    const memberCount = int(members.rows[0]?.total);
    const cheerRows = cheers.rows.map((row) => ({ messageId: String(row.message_id), count: int(row.total) }));
    group = {
      memberCount,
      minutes: int(minutes.rows[0]?.minutes),
      targetMinutes: Math.max(memberCount, 1) * STUDY_WEEKLY_GOAL_MINUTES,
      cheersToday: cheerRows.reduce((sum, entry) => sum + entry.count, 0),
      cheers: cheerRows,
    };
    const mine = await db.execute({
      sql: 'SELECT 1 FROM study_circle_cheers WHERE circle_id = ? AND from_uid = ? AND day = ?',
      args: [circle.id, uid, day],
    });
    cheeredToday = mine.rows.length > 0;
  }

  return {
    circles,
    circle,
    group,
    weekStart,
    own: {
      minutes: int(ownWeek.rows[0]?.minutes),
      sessions: int(ownWeek.rows[0]?.sessions),
      targetMinutes: STUDY_WEEKLY_GOAL_MINUTES,
    },
    sessions: sessions.rows.map((row) => ({
      id: String(row.id),
      topic: String(row.topic),
      goalMinutes: int(row.goal_minutes),
      status: String(row.status),
      minutes: int(row.minutes),
      startedAt: String(row.started_at),
      completedAt: row.completed_at === null ? null : String(row.completed_at),
    })),
    sessionsToday: sessions.rows.filter((row) => singaporeDayKey(new Date(String(row.started_at).replace(' ', 'T') + 'Z')) === day).length,
    sessionLimit: MAX_SESSIONS_PER_DAY,
    topics: STUDY_TOPICS,
    messages: CHEER_MESSAGES,
    cheeredToday,
    wallet,
  };
}

export async function joinCircle(db: WorldDb, uid: string, body: Record<string, unknown>) {
  const code = String(body.code ?? '').trim().toUpperCase();
  if (!codePattern.test(code)) return jsonResponse({ error: 'Enter the six-character join code from your teacher.' }, 400);
  const found = await db.execute({
    sql: 'SELECT id, name FROM study_circles WHERE join_code = ? AND closed_at IS NULL',
    args: [code],
  });
  const circle = found.rows[0];
  if (!circle) return jsonResponse({ error: 'That join code was not found. Check it with your teacher.' }, 404);
  const circleId = String(circle.id);
  const existing = await db.execute({
    sql: 'SELECT left_at FROM study_circle_members WHERE circle_id = ? AND uid = ?',
    args: [circleId, uid],
  });
  if (existing.rows.length && existing.rows[0]?.left_at === null) {
    return jsonResponse({ circle: { id: circleId, name: String(circle.name) }, joined: true, duplicate: true });
  }
  await db.execute({
    sql: `INSERT INTO study_circle_members (circle_id, uid) VALUES (?, ?)
          ON CONFLICT(circle_id, uid) DO UPDATE SET left_at = NULL, joined_at = datetime('now')`,
    args: [circleId, uid],
  });
  return jsonResponse({ circle: { id: circleId, name: String(circle.name) }, joined: true, duplicate: false });
}

export async function leaveCircle(db: WorldDb, uid: string) {
  await db.execute({
    sql: 'UPDATE study_circle_members SET left_at = datetime(\'now\') WHERE uid = ? AND left_at IS NULL',
    args: [uid],
  });
  return jsonResponse({ left: true });
}

export async function startStudySession(db: WorldDb, uid: string, body: Record<string, unknown>) {
  const topic = findStudyTopic(String(body.topicId ?? ''));
  if (!topic) return jsonResponse({ error: 'Choose a study topic.' }, 400);
  const goal = int(body.goalMinutes);
  if (!Number.isInteger(goal) || goal < 5 || goal > 60) {
    return jsonResponse({ error: 'Choose a focus time from 5 to 60 minutes.' }, 400);
  }
  const today = await db.execute({
    sql: `SELECT COUNT(*) AS total FROM study_sessions
          WHERE uid = ? AND date(started_at, '+8 hours') = ?`,
    args: [uid, singaporeDayKey(new Date())],
  });
  if (int(today.rows[0]?.total) >= MAX_SESSIONS_PER_DAY) {
    return jsonResponse({
      error: `You have started ${MAX_SESSIONS_PER_DAY} focus blocks today. Take a rest and come back tomorrow.`,
      code: 'SESSION_LIMIT', limit: MAX_SESSIONS_PER_DAY,
    }, 429);
  }
  const circle = (await memberships(db, uid))[0] ?? null;
  const sessionId = crypto.randomUUID();
  await db.execute({
    sql: `INSERT INTO study_sessions (id, uid, circle_id, topic, goal_minutes, status) VALUES (?, ?, ?, ?, ?, 'active')`,
    args: [sessionId, uid, circle?.id ?? null, topic.name, goal],
  });
  return jsonResponse({
    session: { id: sessionId, topic: topic.name, goalMinutes: goal, status: 'active' },
    circleId: circle?.id ?? null,
  });
}

export async function completeStudySession(
  db: WorldDb, uid: string, sessionId: string, now: Date = new Date(),
) {
  if (!idPattern.test(sessionId)) return jsonResponse({ error: 'Unknown study session.' }, 400);
  const result = await db.execute({
    sql: 'SELECT id, uid, topic, goal_minutes, status, started_at FROM study_sessions WHERE id = ?',
    args: [sessionId],
  });
  const row = result.rows[0];
  if (!row || String(row.uid) !== uid) return jsonResponse({ error: 'Study session not found for this account.' }, 404);
  if (String(row.status) === 'completed') {
    return jsonResponse({
      session: { id: sessionId, status: 'completed' },
      awarded: 0, balance: (await readWallet(db, uid)).balance, duplicate: true,
      message: 'This study session was already finished, so no extra points were added.',
    });
  }
  const goal = int(row.goal_minutes);
  const elapsed = minutesBetween(String(row.started_at), now);
  if (elapsed < goal) {
    return jsonResponse({
      error: `Keep going for ${goal - elapsed} more minute${goal - elapsed === 1 ? '' : 's'} to finish this focus block.`,
      code: 'NOT_FINISHED', elapsed, goal,
    }, 409);
  }
  await db.execute({
    sql: `UPDATE study_sessions SET status = 'completed', minutes = ?, completed_at = datetime('now')
          WHERE id = ? AND uid = ? AND status = 'active'`,
    args: [goal, sessionId, uid],
  });
  const day = singaporeDayKey(now);
  const award = await awardPoints(db, uid, 'study', `reward:${day}`, STUDY_SESSION_REWARD, 'Study circle focus time');
  return jsonResponse({
    session: { id: sessionId, status: 'completed', minutes: goal },
    awarded: award.amount,
    balance: award.balance,
    message: award.awarded
      ? `Focus time saved. ${award.amount} points added.`
      : 'Focus time saved. You already earned today\'s study reward.',
  });
}

export async function sendCheer(db: WorldDb, uid: string, body: Record<string, unknown>, now: Date = new Date()) {
  const message = findCheerMessage(String(body.messageId ?? ''));
  if (!message) return jsonResponse({ error: 'Choose one of the ready-made cheers.' }, 400);
  const circle = (await memberships(db, uid))[0];
  if (!circle) return jsonResponse({ error: 'Join a study circle before cheering.', code: 'NO_CIRCLE' }, 403);
  const day = singaporeDayKey(now);
  const inserted = await db.execute({
    sql: `INSERT OR IGNORE INTO study_circle_cheers (id, circle_id, from_uid, message_id, day) VALUES (?, ?, ?, ?, ?)`,
    args: [crypto.randomUUID(), circle.id, uid, message.id, day],
  });
  if (int(inserted.rowsAffected) === 0) {
    return jsonResponse({ sent: false, message: 'You already sent a cheer today. Send another tomorrow.' });
  }
  return jsonResponse({ sent: true, message: `Cheer sent: ${message.text}` });
}

const MAX_CIRCLES_PER_TEACHER = 10;

export async function createCircle(db: WorldDb, uid: string, body: Record<string, unknown>) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name.length < 2 || name.length > 60) return jsonResponse({ error: 'Give the class circle a name of 2 to 60 characters.' }, 400);
  const owned = await db.execute({
    sql: 'SELECT COUNT(*) AS total FROM study_circles WHERE created_by = ? AND closed_at IS NULL',
    args: [uid],
  });
  if (int(owned.rows[0]?.total) >= MAX_CIRCLES_PER_TEACHER) {
    return jsonResponse({ error: `You already have ${MAX_CIRCLES_PER_TEACHER} open circles. Close one first.`, code: 'CIRCLE_LIMIT' }, 409);
  }
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const joinCode = newJoinCode();
    const clash = await db.execute({ sql: 'SELECT 1 FROM study_circles WHERE join_code = ?', args: [joinCode] });
    if (clash.rows.length) continue;
    const id = crypto.randomUUID();
    await db.execute({
      sql: 'INSERT INTO study_circles (id, name, join_code, created_by) VALUES (?, ?, ?, ?)',
      args: [id, name, joinCode, uid],
    });
    return jsonResponse({ circle: { id, name, joinCode }, created: true });
  }
  return jsonResponse({ error: 'Could not create a join code. Please try again.' }, 503);
}

export async function listOwnedCircles(db: WorldDb, uid: string) {
  const result = await db.execute({
    sql: `SELECT c.id, c.name, c.join_code, c.created_at,
            (SELECT COUNT(*) FROM study_circle_members m WHERE m.circle_id = c.id AND m.left_at IS NULL) AS members
          FROM study_circles c WHERE c.created_by = ? AND c.closed_at IS NULL ORDER BY c.created_at DESC`,
    args: [uid],
  });
  return jsonResponse({
    circles: result.rows.map((row) => ({
      id: String(row.id), name: String(row.name), joinCode: String(row.join_code),
      createdAt: String(row.created_at), members: int(row.members),
    })),
  });
}
