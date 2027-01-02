import {
  CHILL_ACTIVITIES, CHILL_GAME_DAILY_REWARD_CAP, findChillActivity,
} from '../shared/world';
import {
  awardPoints, ensureWallet, jsonResponse, readWallet, rewardedCountToday, singaporeDayKey, spendPoints,
  type WorldDb,
} from './points';

const idPattern = /^[A-Za-z0-9_-]{8,64}$/;

function int(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
}

export async function readChill(db: WorldDb, uid: string, now: Date = new Date()) {
  const day = singaporeDayKey(now);
  const [sessions, calm, wallet] = await Promise.all([
    db.execute({
      sql: `SELECT id, activity_id, status, moves, score, started_at, completed_at
            FROM chill_sessions WHERE uid = ? ORDER BY started_at DESC LIMIT 10`,
      args: [uid],
    }),
    db.execute({
      sql: 'SELECT activity_id FROM chill_completions WHERE uid = ? AND day = ?',
      args: [uid, day],
    }),
    ensureWallet(db, uid),
  ]);
  const rewardedToday = await rewardedCountToday(db, uid, 'chill', day, 'reward:');
  return {
    activities: CHILL_ACTIVITIES,
    day,
    dailyRewardCap: CHILL_GAME_DAILY_REWARD_CAP,
    rewardedToday,
    calmCompletedToday: calm.rows.map((row) => String(row.activity_id)),
    sessions: sessions.rows.map((row) => ({
      id: String(row.id),
      activityId: String(row.activity_id),
      status: String(row.status),
      moves: int(row.moves),
      score: int(row.score),
      startedAt: String(row.started_at),
      completedAt: row.completed_at === null ? null : String(row.completed_at),
    })),
    wallet,
  };
}

/** Opens a paid game session. The cost is taken once, keyed by the request id. */
export async function startChillGame(db: WorldDb, uid: string, body: Record<string, unknown>) {
  const activity = findChillActivity(String(body.activityId ?? ''));
  if (!activity) return jsonResponse({ error: 'Choose a Chill corner activity.' }, 400);
  if (activity.kind !== 'game') return jsonResponse({ error: 'That activity is free to start.' }, 400);
  const requestId = typeof body.requestId === 'string' && idPattern.test(body.requestId)
    ? body.requestId
    : crypto.randomUUID();

  const existing = await db.execute({
    sql: 'SELECT id, uid, status FROM chill_sessions WHERE id = ?',
    args: [requestId],
  });
  const existingRow = existing.rows[0];
  if (existingRow) {
    if (String(existingRow.uid) !== uid) return jsonResponse({ error: 'That session belongs to another account.' }, 403);
    return jsonResponse({
      session: { id: requestId, activityId: activity.id, status: String(existingRow.status) },
      charged: 0,
      balance: (await readWallet(db, uid)).balance,
      duplicate: true,
    });
  }

  const spend = await spendPoints(db, uid, 'chill', `session:${requestId}`, activity.cost, `${activity.name} session`);
  if (!spend.ok) {
    if (spend.reason === 'duplicate') {
      return jsonResponse({
        session: { id: requestId, activityId: activity.id, status: 'active' },
        charged: 0, balance: spend.balance, duplicate: true,
      });
    }
    return jsonResponse({
      error: `This game costs ${activity.cost} points and your balance is ${spend.balance}.`,
      code: 'INSUFFICIENT_POINTS',
      balance: spend.balance,
      cost: activity.cost,
    }, 402);
  }

  try {
    await db.execute({
      sql: `INSERT INTO chill_sessions (id, uid, activity_id, status) VALUES (?, ?, ?, 'active')`,
      args: [requestId, uid, activity.id],
    });
  } catch (cause) {
    await awardPoints(db, uid, 'chill', `refund:${requestId}`, activity.cost, `${activity.name} refund`);
    throw cause;
  }
  return jsonResponse({
    session: { id: requestId, activityId: activity.id, status: 'active' },
    charged: activity.cost,
    balance: spend.balance,
    duplicate: false,
  });
}

/**
 * Completes a game session. The reward is paid only when the server sees the
 * evidence it expects, and only for the first completion of that session.
 */
export async function completeChillGame(
  db: WorldDb, uid: string, sessionId: string, body: Record<string, unknown>, now: Date = new Date(),
) {
  if (!idPattern.test(sessionId)) return jsonResponse({ error: 'Unknown session.' }, 400);
  const result = await db.execute({
    sql: 'SELECT id, uid, activity_id, status FROM chill_sessions WHERE id = ?',
    args: [sessionId],
  });
  const row = result.rows[0];
  if (!row || String(row.uid) !== uid) return jsonResponse({ error: 'Session not found for this account.' }, 404);
  const activity = findChillActivity(String(row.activity_id));
  if (!activity) return jsonResponse({ error: 'Unknown activity.' }, 400);
  if (String(row.status) === 'completed') {
    const wallet = await readWallet(db, uid);
    return jsonResponse({
      session: { id: sessionId, activityId: activity.id, status: 'completed' },
      awarded: 0, balance: wallet.balance, duplicate: true,
      message: 'This session was already finished, so no extra points were added.',
    });
  }

  const moves = int(body.moves);
  const score = int(body.score);
  if (moves < 0 || moves > 500 || score < 0 || score > 500) {
    return jsonResponse({ error: 'That result does not look right. Please play again.' }, 400);
  }
  if ((activity.minMoves ?? 0) > 0 && moves < (activity.minMoves ?? 0)) {
    return jsonResponse({ error: 'Finish the whole board before claiming the calm reward.', code: 'NOT_FINISHED' }, 409);
  }
  if ((activity.minScore ?? 0) > 0 && score < (activity.minScore ?? 0)) {
    return jsonResponse({ error: 'Catch a few more stars to finish this game.', code: 'NOT_FINISHED' }, 409);
  }

  await db.execute({
    sql: `UPDATE chill_sessions SET status = 'completed', moves = ?, score = ?, completed_at = datetime('now')
          WHERE id = ? AND uid = ? AND status = 'active'`,
    args: [moves, score, sessionId, uid],
  });

  const day = singaporeDayKey(now);
  const rewardedToday = await rewardedCountToday(db, uid, 'chill', day, 'reward:');
  if (rewardedToday >= CHILL_GAME_DAILY_REWARD_CAP) {
    const wallet = await readWallet(db, uid);
    return jsonResponse({
      session: { id: sessionId, activityId: activity.id, status: 'completed' },
      awarded: 0, balance: wallet.balance, capped: true,
      message: `You have collected ${CHILL_GAME_DAILY_REWARD_CAP} calm rewards today. Play again tomorrow for more.`,
    });
  }
  const award = await awardPoints(db, uid, 'chill', `reward:${sessionId}`, activity.reward, `${activity.name} finished`);
  return jsonResponse({
    session: { id: sessionId, activityId: activity.id, status: 'completed' },
    awarded: award.amount, balance: award.balance, capped: false,
    message: award.awarded ? `Calm reward: ${award.amount} points.` : 'This session was already rewarded.',
  });
}

/** Free calm activities pay once per activity per day. */
export async function completeCalmActivity(
  db: WorldDb, uid: string, activityId: string, now: Date = new Date(),
) {
  const activity = findChillActivity(activityId);
  if (!activity) return jsonResponse({ error: 'Choose a Chill corner activity.' }, 400);
  if (activity.kind !== 'calm') return jsonResponse({ error: 'That activity is a paid game.' }, 400);
  const day = singaporeDayKey(now);
  const insert = await db.execute({
    sql: `INSERT OR IGNORE INTO chill_completions (id, uid, activity_id, day) VALUES (?, ?, ?, ?)`,
    args: [crypto.randomUUID(), uid, activity.id, day],
  });
  if (int(insert.rowsAffected) === 0) {
    const wallet = await readWallet(db, uid);
    return jsonResponse({
      awarded: 0, balance: wallet.balance, alreadyToday: true,
      message: 'You already did this one today. It will be ready again tomorrow.',
    });
  }
  const award = await awardPoints(db, uid, 'chill', `calm:${activity.id}:${day}`, activity.reward, activity.name);
  await db.execute({
    sql: 'UPDATE chill_completions SET points_awarded = ? WHERE uid = ? AND activity_id = ? AND day = ?',
    args: [award.amount, uid, activity.id, day],
  });
  return jsonResponse({
    awarded: award.amount, balance: award.balance, alreadyToday: false,
    message: `Nice and calm. ${award.amount} points added.`,
  });
}
