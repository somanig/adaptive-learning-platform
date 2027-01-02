import type { Client } from '@libsql/client/web';
import {
  BOARD_SIZE, normalizeDisplayName, rankCandidates, visibleBoard, type BoardRow,
} from '../shared/streakBoard';
import { computeDailyStreak, type AttemptRow } from './pointsStreak';

export type BoardDb = Pick<Client, 'execute'>;

/**
 * A streak is counted from saved practice answers, so the window only has to be
 * longer than any realistic streak. It also keeps the board query bounded.
 */
const STREAK_WINDOW_DAYS = 400;
const MAX_PARTICIPANTS = 500;

export type OptInState = {
  optedIn: boolean;
  displayName: string | null;
};

export type StreakBoardPayload = {
  you: OptInState & { streakDays: number; rank: number | null; onBoard: boolean };
  rows: BoardRow[];
  participants: number;
  windowDays: number;
};

export async function leaderboardState(db: BoardDb, learnerId: string): Promise<OptInState> {
  try {
    const result = await db.execute({
      sql: `SELECT display_name FROM leaderboard_opt_ins
            WHERE learner_id = ? AND revoked_at IS NULL LIMIT 1`,
      args: [learnerId],
    });
    const row = result.rows[0];
    return row
      ? { optedIn: true, displayName: String(row.display_name) }
      : { optedIn: false, displayName: null };
  } catch {
    // A deployment that has not run 0024 yet must still list children, so a
    // missing table reads as "not on the board" rather than an error.
    return { optedIn: false, displayName: null };
  }
}

export async function saveOptIn(
  db: BoardDb,
  guardianUid: string,
  learnerId: string,
  displayName: string,
): Promise<void> {
  await db.execute({
    sql: `INSERT INTO leaderboard_opt_ins (learner_id, guardian_user_id, display_name)
          VALUES (?, ?, ?)
          ON CONFLICT (learner_id) DO UPDATE SET
            guardian_user_id = excluded.guardian_user_id,
            display_name = excluded.display_name,
            updated_at = datetime('now'),
            revoked_at = NULL`,
    args: [learnerId, guardianUid, normalizeDisplayName(displayName)],
  });
}

export async function revokeOptIn(db: BoardDb, learnerId: string): Promise<void> {
  await db.execute({
    sql: `UPDATE leaderboard_opt_ins SET revoked_at = datetime('now'), updated_at = datetime('now')
          WHERE learner_id = ? AND revoked_at IS NULL`,
    args: [learnerId],
  });
}

/**
 * The learners who may appear: their parent opted in, the opt-in is not
 * revoked, and their practice consent is still active. Consent is checked again
 * here, so withdrawing consent hides the child without touching the opt-in row.
 */
async function listedLearners(db: BoardDb): Promise<Map<string, string>> {
  const result = await db.execute({
    sql: `SELECT o.learner_id, o.display_name FROM leaderboard_opt_ins o
          WHERE o.revoked_at IS NULL
            AND EXISTS (
              SELECT 1 FROM guardian_links gl
              JOIN consents c ON c.learner_id = gl.learner_id AND c.guardian_user_id = gl.guardian_user_id
              WHERE gl.learner_id = o.learner_id AND gl.status = 'active'
                AND c.withdrawn_at IS NULL AND c.scope IN ('practice', 'all'))
          ORDER BY o.opted_in_at ASC
          LIMIT ?`,
    args: [MAX_PARTICIPANTS],
  });
  const listed = new Map<string, string>();
  for (const row of result.rows) listed.set(String(row.learner_id), String(row.display_name));
  return listed;
}

async function streaksFor(db: BoardDb, learnerIds: string[], now: Date): Promise<Map<string, number>> {
  const streaks = new Map<string, number>();
  const wanted = [...new Set(learnerIds.filter((id) => id.length > 0))];
  if (wanted.length === 0) return streaks;

  const placeholders = wanted.map(() => '?').join(', ');
  const result = await db.execute({
    sql: `SELECT uid, outcome, created_at FROM practice_attempts
          WHERE outcome IN ('correct', 'incorrect')
            AND created_at >= datetime('now', '-${STREAK_WINDOW_DAYS} days')
            AND uid IN (${placeholders})`,
    args: wanted,
  });

  const rows = new Map<string, AttemptRow[]>();
  for (const row of result.rows) {
    const learnerId = String(row.uid);
    const list = rows.get(learnerId) ?? [];
    list.push({ outcome: String(row.outcome), created_at: String(row.created_at) });
    rows.set(learnerId, list);
  }

  for (const learnerId of wanted) {
    streaks.set(learnerId, computeDailyStreak(rows.get(learnerId) ?? [], now));
  }
  return streaks;
}

export async function readStreakBoard(
  db: BoardDb,
  viewerId: string,
  now: Date = new Date(),
): Promise<StreakBoardPayload> {
  const listed = await listedLearners(db);
  const streaks = await streaksFor(db, [...listed.keys(), viewerId], now);

  const ranked = rankCandidates(
    [...listed.entries()].map(([learnerId, displayName]) => ({
      learnerId,
      displayName,
      streakDays: streaks.get(learnerId) ?? 0,
    })),
    viewerId,
  );
  const own = ranked.find((row) => row.isYou) ?? null;

  return {
    you: {
      optedIn: listed.has(viewerId),
      displayName: listed.get(viewerId) ?? null,
      streakDays: streaks.get(viewerId) ?? 0,
      rank: own ? own.rank : null,
      onBoard: own !== null,
    },
    rows: visibleBoard(ranked, BOARD_SIZE),
    participants: ranked.length,
    windowDays: STREAK_WINDOW_DAYS,
  };
}
