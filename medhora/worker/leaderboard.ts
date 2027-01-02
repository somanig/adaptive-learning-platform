import type { Client } from '@libsql/client/web';
import { computeDailyStreak, type AttemptRow } from './pointsStreak';

// TASK-119. A class streak leaderboard a child cannot appear on by accident: a
// student needs a nickname of their own, and a linked guardian with consented
// access has to switch sharing on. Both are off until someone chooses them, and
// the board never leaves the child's own class.

type Db = Pick<Client, 'execute'>;

export type LeaderboardRow = { rank: number; nickname: string; streak: number; isYou: boolean };

export type LeaderboardView = {
  scope: 'class' | 'none';
  nickname: string | null;
  optedIn: boolean;
  rows: LeaderboardRow[];
  message: string;
};

export const NICKNAME_MIN = 3;
export const NICKNAME_MAX = 20;
const TOP_ROWS = 20;

export type NicknameResult = { nickname: string } | { error: string };

// A nickname is a public label inside one class, so it may not carry a contact
// detail, a link, or a pure number that reads like a roll number.
export function cleanNickname(raw: unknown): NicknameResult {
  if (typeof raw !== 'string') return { error: 'Pick a nickname with letters in it.' };
  const nickname = raw.trim().replace(/\s+/g, ' ');
  if (nickname.length < NICKNAME_MIN) return { error: `A nickname needs at least ${NICKNAME_MIN} letters.` };
  if (nickname.length > NICKNAME_MAX) return { error: `A nickname can be at most ${NICKNAME_MAX} letters.` };
  if (/[@/\\<>]|https?:/i.test(nickname)) return { error: 'A nickname cannot hold an address or a link.' };
  if (!/\p{L}/u.test(nickname)) return { error: 'Pick a nickname with letters in it.' };
  if (!/^[\p{L}\p{N} '_-]+$/u.test(nickname)) return { error: 'Use letters, numbers, spaces, apostrophes or dashes only.' };
  if (/(\b(fuck|shit|bitch|dick|sex|porn|kill|hate you)\b)/i.test(nickname)) return { error: 'Pick a friendlier nickname.' };
  return { nickname };
}

export async function activeClassId(db: Db, uid: string): Promise<string | null> {
  const result = await db.execute({
    sql: 'SELECT class_id FROM class_members WHERE uid = ? AND left_at IS NULL ORDER BY joined_at DESC LIMIT 1',
    args: [uid],
  });
  const row = result.rows[0];
  return row ? String(row.class_id) : null;
}

export async function nicknameOf(db: Db, uid: string): Promise<string | null> {
  const result = await db.execute({ sql: 'SELECT nickname FROM leaderboard_nicknames WHERE uid = ?', args: [uid] });
  const row = result.rows[0];
  return row ? String(row.nickname) : null;
}

// Withdrawing consent only stamps consents.withdrawn_at; it does not touch the
// opt-in row. Every board read therefore has to check consent as well, or a child
// whose grown-up changed their mind stays visible to their class.
export async function hasPracticeConsent(db: Db, uid: string): Promise<boolean> {
  const result = await db.execute({
    sql: `SELECT 1 FROM consents
          WHERE learner_id = ? AND withdrawn_at IS NULL AND scope IN ('practice', 'all') LIMIT 1`,
    args: [uid],
  });
  return result.rows.length > 0;
}

export async function hasActiveOptIn(db: Db, uid: string): Promise<boolean> {
  const result = await db.execute({
    sql: 'SELECT uid FROM leaderboard_opt_ins WHERE uid = ? AND revoked_at IS NULL',
    args: [uid],
  });
  return result.rows.length > 0;
}

export async function setNickname(db: Db, uid: string, raw: unknown): Promise<NicknameResult> {
  const cleaned = cleanNickname(raw);
  if ('error' in cleaned) return cleaned;
  const taken = await db.execute({
    sql: 'SELECT uid FROM leaderboard_nicknames WHERE lower(nickname) = lower(?) AND uid <> ?',
    args: [cleaned.nickname, uid],
  });
  if (taken.rows.length > 0) return { error: 'That nickname is already taken. Try another one.' };
  await db.execute({
    sql: `INSERT INTO leaderboard_nicknames (uid, nickname, updated_at) VALUES (?, ?, datetime('now'))
          ON CONFLICT(uid) DO UPDATE SET nickname = excluded.nickname, updated_at = excluded.updated_at`,
    args: [uid, cleaned.nickname],
  });
  return { nickname: cleaned.nickname };
}

export async function setGuardianShare(
  db: Db,
  guardianUid: string,
  learnerUid: string,
  share: boolean,
): Promise<{ ok: true } | { error: string }> {
  const link = await db.execute({
    sql: `SELECT c.scope FROM consents c
          JOIN guardian_links gl ON gl.learner_id = c.learner_id AND gl.guardian_user_id = c.guardian_user_id
          WHERE c.learner_id = ? AND c.guardian_user_id = ? AND gl.status = 'active'
            AND c.withdrawn_at IS NULL AND c.scope IN ('practice', 'all')
          LIMIT 1`,
    args: [learnerUid, guardianUid],
  });
  if (link.rows.length === 0) return { error: 'A linked learner with consented access is needed for this.' };
  if (share) {
    await db.execute({
      sql: `INSERT INTO leaderboard_opt_ins (uid, guardian_user_id, granted_at, revoked_at)
            VALUES (?, ?, datetime('now'), NULL)
            ON CONFLICT(uid) DO UPDATE SET guardian_user_id = excluded.guardian_user_id,
              granted_at = excluded.granted_at, revoked_at = NULL`,
      args: [learnerUid, guardianUid],
    });
  } else {
    await db.execute({
      sql: `UPDATE leaderboard_opt_ins SET revoked_at = datetime('now')
            WHERE uid = ? AND revoked_at IS NULL`,
      args: [learnerUid],
    });
  }
  return { ok: true };
}

async function streaksFor(db: Db, uids: readonly string[], now: Date): Promise<Map<string, number>> {
  const streaks = new Map<string, number>();
  if (uids.length === 0) return streaks;
  const placeholders = uids.map(() => '?').join(', ');
  const result = await db.execute({
    sql: `SELECT uid, outcome, created_at FROM practice_attempts WHERE uid IN (${placeholders})`,
    args: [...uids],
  });
  const byUid = new Map<string, AttemptRow[]>();
  for (const row of result.rows) {
    const uid = String(row.uid);
    const list = byUid.get(uid) ?? [];
    list.push({ outcome: String(row.outcome), created_at: String(row.created_at) });
    byUid.set(uid, list);
  }
  for (const uid of uids) streaks.set(uid, computeDailyStreak(byUid.get(uid) ?? [], now));
  return streaks;
}

export async function buildLeaderboard(db: Db, uid: string, now: Date = new Date()): Promise<LeaderboardView> {
  const [classId, nickname, optedIn, consentActive] = await Promise.all([
    activeClassId(db, uid),
    nicknameOf(db, uid),
    hasActiveOptIn(db, uid),
    hasPracticeConsent(db, uid),
  ]);
  const base = { nickname, optedIn };
  if (!classId) {
    return { ...base, scope: 'none', rows: [], message: 'Your class leaderboard opens once you join a class.' };
  }

  const members = await db.execute({
    sql: `SELECT cm.uid, n.nickname
          FROM class_members cm
          JOIN leaderboard_nicknames n ON n.uid = cm.uid
          JOIN leaderboard_opt_ins o ON o.uid = cm.uid AND o.revoked_at IS NULL
          WHERE cm.class_id = ? AND cm.left_at IS NULL
            AND EXISTS (SELECT 1 FROM consents c
                        WHERE c.learner_id = cm.uid AND c.withdrawn_at IS NULL
                          AND c.scope IN ('practice', 'all'))`,
    args: [classId],
  });
  const entries = members.rows.map((row) => ({ uid: String(row.uid), nickname: String(row.nickname) }));
  const streaks = await streaksFor(db, entries.map((entry) => entry.uid), now);
  const ordered = entries
    .map((entry) => ({ nickname: entry.nickname, streak: streaks.get(entry.uid) ?? 0, isYou: entry.uid === uid }))
    .sort((a, b) => b.streak - a.streak || a.nickname.localeCompare(b.nickname) || Number(b.isYou) - Number(a.isYou))
    .slice(0, TOP_ROWS);

  // Equal streaks share a place: the board ranks by streak alone, so a nickname
  // must not decide who is second. The next place then skips, as in a race.
  const rows: LeaderboardRow[] = [];
  let previousStreak = Number.NaN;
  let previousRank = 0;
  ordered.forEach((entry, index) => {
    const rank = entry.streak === previousStreak ? previousRank : index + 1;
    rows.push({ rank, ...entry });
    previousStreak = entry.streak;
    previousRank = rank;
  });

  if (!nickname) {
    return { ...base, scope: 'class', rows, message: 'Pick a nickname before you can join the board.' };
  }
  if (!optedIn) {
    return { ...base, scope: 'class', rows, message: 'Your grown-up has to switch class sharing on before your streak shows.' };
  }
  if (!consentActive) {
    return { ...base, scope: 'class', rows, message: 'Practice is paused, so your streak stays off the board until a grown-up turns practice back on.' };
  }
  return { ...base, scope: 'class', rows, message: rows.length === 0 ? 'Nobody in your class is sharing a streak yet.' : 'Streaks in your class. A streak grows on each day you practise, and the same streak earns the same place.' };
}
