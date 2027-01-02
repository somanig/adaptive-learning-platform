import type { Client } from '@libsql/client/web';
import { displayNameProblem, normalizeDisplayName } from '../shared/streakBoard';
import { handleChildPicks } from './guardianPicks';
import { leaderboardState, revokeOptIn, saveOptIn } from './streakBoard';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** 8 characters from a 32-symbol alphabet, so a code cannot be guessed by search. */
const LINK_CODE_LENGTH = 8;

/** A pending link code stops working after this many days. */
const LINK_CODE_WINDOW = '-7 days';

function generateLinkCode(): string {
  const bytes = new Uint8Array(LINK_CODE_LENGTH);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < LINK_CODE_LENGTH; i += 1) {
    code += CODE_ALPHABET[bytes[i]! % CODE_ALPHABET.length]!;
  }
  return code;
}

/**
 * A guardian is an enabled account whose stored role says so. The role comes from
 * the server-side users row that an administrator approved, never from the profile
 * persona a signed-in user can set for themselves.
 */
export async function isGuardianUser(db: Client, uid: string): Promise<boolean> {
  const res = await db.execute({
    sql: `SELECT 1 FROM users
          WHERE uid = ? AND enabled = 1 AND role IN ('guardian', 'parent')
          LIMIT 1`,
    args: [uid],
  });
  return res.rows.length > 0;
}

export async function hasActiveConsent(db: Client, learnerUid: string): Promise<boolean> {
  const res = await db.execute({
    sql: `SELECT 1 FROM guardian_links gl
          JOIN consents c ON c.learner_id = gl.learner_id AND c.guardian_user_id = gl.guardian_user_id
          WHERE gl.learner_id = ? AND gl.status = 'active' AND c.withdrawn_at IS NULL
            AND c.scope IN ('practice', 'all')
          LIMIT 1`,
    args: [learnerUid],
  });
  return res.rows.length > 0;
}

async function ensurePendingLinkCode(db: Client, learnerUid: string): Promise<string> {
  // A code the child never used is cleared once its window has passed, so an old
  // code cannot be typed in months later.
  await db.execute({
    sql: `UPDATE guardian_links SET link_code = NULL
          WHERE learner_id = ? AND status = 'pending' AND link_code IS NOT NULL
            AND created_at < datetime('now', ?)`,
    args: [learnerUid, LINK_CODE_WINDOW],
  });
  const existing = await db.execute({
    sql: `SELECT link_code FROM guardian_links
          WHERE learner_id = ? AND status = 'pending' AND link_code IS NOT NULL
          ORDER BY created_at DESC LIMIT 1`,
    args: [learnerUid],
  });
  if (existing.rows[0]?.link_code) {
    return String(existing.rows[0].link_code);
  }
  const linkCode = generateLinkCode();
  await db.execute({
    sql: `INSERT INTO guardian_links (id, guardian_user_id, learner_id, link_code, status)
          VALUES (?, NULL, ?, ?, 'pending')`,
    args: [crypto.randomUUID(), learnerUid, linkCode],
  });
  return linkCode;
}

export async function handleConsentStatus(db: Client, uid: string): Promise<Response> {
  const linkRes = await db.execute({
    sql: `SELECT id FROM guardian_links WHERE learner_id = ? AND status = 'active' LIMIT 1`,
    args: [uid],
  });
  const linked = linkRes.rows.length > 0;
  const consentRes = await db.execute({
    sql: `SELECT c.scope FROM consents c
          JOIN guardian_links gl ON gl.learner_id = c.learner_id AND gl.guardian_user_id = c.guardian_user_id
          WHERE c.learner_id = ? AND gl.status = 'active' AND c.withdrawn_at IS NULL
            AND c.scope IN ('practice', 'all')`,
    args: [uid],
  });
  const scopes = consentRes.rows.map((r) => String(r.scope));
  const active = linked && scopes.length > 0;
  const linkCode = linked ? null : await ensurePendingLinkCode(db, uid);
  return jsonResponse({ active, linked, linkCode, scopes });
}

async function handleLinkChild(db: Client, guardianUid: string, request: Request): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }
  const rawCode = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
  if (!rawCode) {
    return jsonResponse({ error: 'Link code is required.' }, 400);
  }
  const pending = await db.execute({
    sql: `SELECT id, learner_id FROM guardian_links
          WHERE link_code = ? AND status = 'pending' AND created_at >= datetime('now', ?)
          LIMIT 1`,
    args: [rawCode, LINK_CODE_WINDOW],
  });
  const row = pending.rows[0];
  if (!row) {
    return jsonResponse({ error: 'Invalid or expired link code.' }, 404);
  }
  const learnerId = String(row.learner_id);
  if (learnerId === guardianUid) {
    return jsonResponse({ error: 'You cannot link your own account as a child.' }, 400);
  }
  await db.execute({
    sql: `UPDATE guardian_links
          SET guardian_user_id = ?, status = 'active', link_code = NULL, updated_at = datetime('now')
          WHERE id = ?`,
    args: [guardianUid, String(row.id)],
  });
  return jsonResponse({ linked: true, learnerId });
}

async function handleListChildren(db: Client, guardianUid: string): Promise<Response> {
  const linksRes = await db.execute({
    sql: `SELECT gl.learner_id, gl.created_at,
                 mp.full_name, mp.primary_level, mp.maths_pathway
          FROM guardian_links gl
          LEFT JOIN medhora_profiles mp ON mp.uid = gl.learner_id
          WHERE gl.guardian_user_id = ? AND gl.status = 'active'
          ORDER BY gl.created_at DESC`,
    args: [guardianUid],
  });
  const children = [];
  for (const row of linksRes.rows) {
    const learnerId = String(row.learner_id);
    const consentsRes = await db.execute({
      sql: `SELECT scope FROM consents
            WHERE learner_id = ? AND guardian_user_id = ? AND withdrawn_at IS NULL`,
      args: [learnerId, guardianUid],
    });
    const scopes = consentsRes.rows.map((c) => String(c.scope));
    children.push({
      learnerId,
      fullName: row.full_name ? String(row.full_name) : null,
      primaryLevel: row.primary_level !== null && row.primary_level !== undefined ? Number(row.primary_level) : null,
      mathsPathway: row.maths_pathway ? String(row.maths_pathway) : null,
      consentActive: scopes.includes('practice') || scopes.includes('all'),
      scopes,
      leaderboard: await leaderboardState(db, learnerId),
      linkedAt: String(row.created_at),
    });
  }
  return jsonResponse({ children });
}

const VALID_SCOPES = new Set(['practice', 'analytics', 'all']);

export async function verifyActiveLink(db: Client, guardianUid: string, learnerId: string): Promise<boolean> {
  const res = await db.execute({
    sql: `SELECT 1 FROM guardian_links
          WHERE guardian_user_id = ? AND learner_id = ? AND status = 'active' LIMIT 1`,
    args: [guardianUid, learnerId],
  });
  return res.rows.length > 0;
}

async function handleConsentUpdate(db: Client, guardianUid: string, request: Request): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }
  const learnerId = typeof body.learnerId === 'string' ? body.learnerId.trim() : '';
  const scope = typeof body.scope === 'string' ? body.scope.trim() : '';
  const granted = body.granted;
  if (!learnerId || !VALID_SCOPES.has(scope) || typeof granted !== 'boolean') {
    return jsonResponse({ error: 'learnerId, valid scope, and boolean granted are required.' }, 400);
  }
  if (!(await verifyActiveLink(db, guardianUid, learnerId))) {
    return jsonResponse({ error: 'No active guardian link for this child.' }, 403);
  }
  if (granted) {
    const existing = await db.execute({
      sql: `SELECT id FROM consents
            WHERE learner_id = ? AND guardian_user_id = ? AND scope = ? AND withdrawn_at IS NULL
            LIMIT 1`,
      args: [learnerId, guardianUid, scope],
    });
    if (existing.rows.length === 0) {
      await db.execute({
        sql: `INSERT INTO consents (id, learner_id, guardian_user_id, scope, version)
              VALUES (?, ?, ?, ?, 'v1')`,
        args: [crypto.randomUUID(), learnerId, guardianUid, scope],
      });
    }
  } else {
    const scopesToWithdraw = scope === 'all' ? ['all', 'practice', 'analytics'] : [scope];
    for (const one of scopesToWithdraw) {
      await db.execute({
        sql: `UPDATE consents SET withdrawn_at = datetime('now')
              WHERE learner_id = ? AND guardian_user_id = ? AND scope = ? AND withdrawn_at IS NULL`,
        args: [learnerId, guardianUid, one],
      });
    }
  }
  return jsonResponse({ ok: true, learnerId, scope, granted });
}

/**
 * Only a parent can put a child on the streak board, and only with a display
 * name they typed. The board shows that name and a number of days, so the
 * child's full name is never published, and there is nothing to opt into
 * before practice consent is on.
 */
async function handleLeaderboardOptIn(db: Client, guardianUid: string, request: Request): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }
  const learnerId = typeof body.learnerId === 'string' ? body.learnerId.trim() : '';
  const optedIn = body.optedIn;
  if (!learnerId || typeof optedIn !== 'boolean') {
    return jsonResponse({ error: 'learnerId and a boolean optedIn are required.' }, 400);
  }
  if (!(await verifyActiveLink(db, guardianUid, learnerId))) {
    return jsonResponse({ error: 'No active guardian link for this child.' }, 403);
  }

  if (!optedIn) {
    await revokeOptIn(db, learnerId);
    return jsonResponse({ ok: true, learnerId, optedIn: false, displayName: null });
  }

  const problem = displayNameProblem(body.displayName);
  if (problem) return jsonResponse({ error: problem, code: 'DISPLAY_NAME_INVALID' }, 400);
  if (!(await hasActiveConsent(db, learnerId))) {
    return jsonResponse({
      error: 'Turn on practice consent before showing this child on the streak board.',
      code: 'CONSENT_REQUIRED',
    }, 403);
  }

  const displayName = normalizeDisplayName(body.displayName);
  await saveOptIn(db, guardianUid, learnerId, displayName);
  return jsonResponse({ ok: true, learnerId, optedIn: true, displayName });
}

async function handleExportData(db: Client, guardianUid: string, request: Request): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }
  const learnerId = typeof body.learnerId === 'string' ? body.learnerId.trim() : '';
  if (!learnerId) return jsonResponse({ error: 'learnerId is required.' }, 400);
  if (!(await verifyActiveLink(db, guardianUid, learnerId))) {
    return jsonResponse({ error: 'No active guardian link for this child.' }, 403);
  }
  const requestId = crypto.randomUUID();
  await db.execute({
    sql: `INSERT INTO data_requests (id, type, requested_by, learner_id, status)
          VALUES (?, 'export', ?, ?, 'pending')`,
    args: [requestId, guardianUid, learnerId],
  });
  const profileRes = await db.execute({
    sql: 'SELECT uid, persona, full_name, age, primary_level, maths_pathway, created_at, updated_at FROM medhora_profiles WHERE uid = ?',
    args: [learnerId],
  });
  const attemptsRes = await db.execute({
    sql: 'SELECT id, curriculum_id, difficulty, answer_text, outcome, created_at FROM practice_attempts WHERE uid = ? ORDER BY created_at DESC',
    args: [learnerId],
  });
  const linksRes = await db.execute({
    sql: 'SELECT id, guardian_user_id, learner_id, status, created_at, updated_at FROM guardian_links WHERE learner_id = ?',
    args: [learnerId],
  });
  const consentsRes = await db.execute({
    sql: 'SELECT id, scope, version, granted_at, withdrawn_at FROM consents WHERE learner_id = ? AND guardian_user_id = ?',
    args: [learnerId, guardianUid],
  });
  const loginHistoryRes = await db.execute({
    sql: 'SELECT signed_in_at FROM learner_login_activity WHERE learner_id = ? ORDER BY signed_in_at DESC',
    args: [learnerId],
  });
  // The copy must hold every kind of record the platform keeps about the child, not
  // only the profile and the answers.
  const masteryRes = await db.execute({
    sql: `SELECT objective_id, state, evidence_count, last_seen, next_review_at, strength, progress_json
          FROM mastery WHERE learner_id = ? ORDER BY objective_id`,
    args: [learnerId],
  });
  const startingLevelsRes = await db.execute({
    sql: 'SELECT curriculum_id, difficulty_band, practice_method, correct, source, created_at FROM starting_levels WHERE uid = ? ORDER BY curriculum_id',
    args: [learnerId],
  });
  const pointsRes = await db.execute({
    sql: 'SELECT balance, lifetime_earned, updated_at FROM points_wallet WHERE uid = ?',
    args: [learnerId],
  });
  await db.execute({
    sql: `UPDATE data_requests SET status = 'done', completed_at = datetime('now') WHERE id = ?`,
    args: [requestId],
  });
  return jsonResponse({
    requestId,
    status: 'done',
    exportedAt: new Date().toISOString(),
    profile: profileRes.rows[0] ?? null,
    attempts: attemptsRes.rows,
    links: linksRes.rows,
    consents: consentsRes.rows,
    loginHistory: loginHistoryRes.rows,
    mastery: masteryRes.rows,
    startingLevels: startingLevelsRes.rows,
    points: pointsRes.rows[0] ?? null,
  });
}

/**
 * Every table that can hold a row about one learner, in the order that keeps
 * references valid: child rows first, the users row last.
 */
const LEARNER_DATA_TABLES: ReadonlyArray<{ table: string; column: string }> = [
  { table: 'practice_attempts', column: 'uid' },
  { table: 'practice_answer_tries', column: 'uid' },
  { table: 'practice_questions', column: 'uid' },
  { table: 'practice_picks', column: 'uid' },
  { table: 'practice_resume', column: 'uid' },
  { table: 'starting_levels', column: 'uid' },
  { table: 'mastery', column: 'learner_id' },
  { table: 'points_ledger', column: 'uid' },
  { table: 'points_wallet', column: 'uid' },
  { table: 'chill_sessions', column: 'uid' },
  { table: 'chill_completions', column: 'uid' },
  { table: 'story_progress', column: 'uid' },
  { table: 'pet_care_log', column: 'uid' },
  { table: 'pet_inventory', column: 'uid' },
  { table: 'pet_ownership', column: 'uid' },
  { table: 'study_sessions', column: 'uid' },
  { table: 'study_circle_members', column: 'uid' },
  { table: 'study_circle_cheers', column: 'from_uid' },
  { table: 'study_circles', column: 'created_by' },
  { table: 'class_members', column: 'uid' },
  { table: 'learner_login_activity', column: 'learner_id' },
  { table: 'medhora_profiles', column: 'uid' },
  { table: 'student_profiles', column: 'uid' },
  { table: 'account_profiles', column: 'uid' },
  { table: 'consents', column: 'learner_id' },
  { table: 'guardian_links', column: 'learner_id' },
  { table: 'enrollment_requests', column: 'uid' },
  { table: 'teacher_accounts', column: 'uid' },
  { table: 'users', column: 'uid' },
];

async function handleDeleteData(db: Client, guardianUid: string, request: Request): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }
  const learnerId = typeof body.learnerId === 'string' ? body.learnerId.trim() : '';
  if (!learnerId) return jsonResponse({ error: 'learnerId is required.' }, 400);
  if (!(await verifyActiveLink(db, guardianUid, learnerId))) {
    return jsonResponse({ error: 'No active guardian link for this child.' }, 403);
  }
  const requestId = crypto.randomUUID();
  // Keep audit line in data_requests with learner_id = NULL so no child data remains.
  await db.execute({
    sql: `INSERT INTO data_requests (id, type, requested_by, learner_id, status)
          VALUES (?, 'delete', ?, NULL, 'pending')`,
    args: [requestId, guardianUid],
  });
  try {
    // One transaction: either every store is cleared or nothing changes.
    await db.batch([
      ...LEARNER_DATA_TABLES.map(({ table, column }) => ({
        sql: `DELETE FROM ${table} WHERE ${column} = ?`,
        args: [learnerId],
      })),
      {
        sql: `UPDATE data_requests SET status = 'done', completed_at = datetime('now') WHERE id = ?`,
        args: [requestId],
      },
    ], 'write');
  } catch {
    await db.execute({
      sql: `UPDATE data_requests SET status = 'failed', completed_at = datetime('now') WHERE id = ?`,
      args: [requestId],
    }).catch(() => undefined);
    return jsonResponse({ error: 'The delete did not finish, so nothing was removed. Try again or contact the team.' }, 500);
  }
  return jsonResponse({ requestId, status: 'done', deleted: true });
}


function summaryNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

async function handleChildLearningSummary(
  db: Client,
  guardianUid: string,
  learnerId: string,
): Promise<Response> {
  if (!(await verifyActiveLink(db, guardianUid, learnerId))) {
    return jsonResponse({ error: 'No active guardian link for this child.' }, 403);
  }

  const analyticsConsent = await db.execute({
    sql: `SELECT 1 FROM consents
          WHERE learner_id = ? AND guardian_user_id = ?
            AND withdrawn_at IS NULL AND scope IN ('analytics', 'all')
          LIMIT 1`,
    args: [learnerId, guardianUid],
  });
  if (!analyticsConsent.rows.length) {
    return jsonResponse({
      error: 'Learning insights require active analytics consent from the guardian.',
      code: 'ANALYTICS_CONSENT_REQUIRED',
    }, 403);
  }

  const [counts, topics, recent, activity, logins] = await Promise.all([
    db.execute({
      sql: `SELECT COUNT(*) AS attempts,
        SUM(CASE WHEN p.outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
        SUM(CASE WHEN p.outcome = 'incorrect' THEN 1 ELSE 0 END) AS incorrect,
        COUNT(DISTINCT COALESCE(c.topic, p.curriculum_id)) AS topics_practised,
        MAX(p.created_at) AS last_active
        FROM practice_attempts p
        LEFT JOIN curriculum c ON c.id = p.curriculum_id
        WHERE p.uid = ?`,
      args: [learnerId],
    }),
    db.execute({
      sql: `SELECT COALESCE(c.topic, p.curriculum_id) AS topic,
        COUNT(*) AS attempts,
        SUM(CASE WHEN p.outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
        SUM(CASE WHEN p.outcome = 'incorrect' THEN 1 ELSE 0 END) AS incorrect,
        MAX(p.created_at) AS last_attempt_at
        FROM practice_attempts p
        LEFT JOIN curriculum c ON c.id = p.curriculum_id
        WHERE p.uid = ? AND p.outcome IN ('correct', 'incorrect')
          AND date(p.created_at) >= date('now', '-29 days')
        GROUP BY COALESCE(c.topic, p.curriculum_id)
        ORDER BY last_attempt_at DESC, topic
        LIMIT 50`,
      args: [learnerId],
    }),
    db.execute({
      sql: `SELECT p.id AS attempt_id,
        COALESCE(c.topic, p.curriculum_id) AS topic,
        p.outcome, p.created_at
        FROM practice_attempts p
        LEFT JOIN curriculum c ON c.id = p.curriculum_id
        WHERE p.uid = ?
        ORDER BY p.created_at DESC, p.id DESC LIMIT 8`,
      args: [learnerId],
    }),
    db.execute({
      sql: `SELECT date(created_at) AS day, COUNT(*) AS attempts
        FROM practice_attempts
        WHERE uid = ? AND date(created_at) >= date('now', '-6 days')
        GROUP BY date(created_at) ORDER BY day`,
      args: [learnerId],
    }),
    db.execute({
      sql: `SELECT signed_in_at FROM learner_login_activity
        WHERE learner_id = ? ORDER BY signed_in_at DESC LIMIT 10`,
      args: [learnerId],
    }),
  ]);

  const count = (counts.rows[0] ?? {}) as Record<string, unknown>;
  const topicBreakdown = topics.rows.map((row) => {
    const correct = summaryNumber(row.correct);
    const incorrect = summaryNumber(row.incorrect);
    const scored = correct + incorrect;
    return {
      topic: String(row.topic),
      attempts: summaryNumber(row.attempts),
      correct,
      incorrect,
      accuracy: scored ? Math.round((correct / scored) * 100) : null,
      lastAttemptAt: String(row.last_attempt_at),
    };
  });

  return jsonResponse({
    attempts: summaryNumber(count.attempts),
    correct: summaryNumber(count.correct),
    incorrect: summaryNumber(count.incorrect),
    topicsPractised: summaryNumber(count.topics_practised),
    lastActive: count.last_active === null || count.last_active === undefined ? null : String(count.last_active),
    activityDaysLast7: activity.rows.length,
    activityByDay: activity.rows.map((row) => ({
      day: String(row.day),
      attempts: summaryNumber(row.attempts),
    })),
    topicBreakdown,
    recentActivity: recent.rows.map((row) => ({
      attemptId: String(row.attempt_id),
      topic: String(row.topic),
      outcome: String(row.outcome),
      createdAt: String(row.created_at),
    })),
    loginHistory: logins.rows.map((row) => String(row.signed_in_at)),
    topicWindowDays: 30,
  });
}

export async function handleGuardianRoute(
  db: Client,
  uid: string,
  url: URL,
  request: Request,
): Promise<Response | null> {
  if (url.pathname === '/api/me/consent-status' && request.method === 'GET') {
    return handleConsentStatus(db, uid);
  }
  if (!url.pathname.startsWith('/api/guardian/')) {
    return null;
  }
  if (!(await isGuardianUser(db, uid))) {
    return jsonResponse({ error: 'Guardian access required.' }, 403);
  }
  if (url.pathname === '/api/guardian/link' && request.method === 'POST') {
    return handleLinkChild(db, uid, request);
  }
  if (url.pathname === '/api/guardian/children' && request.method === 'GET') {
    return handleListChildren(db, uid);
  }
  const childSummaryMatch = url.pathname.match(/^\/api\/guardian\/children\/([^/]+)\/summary$/);
  if (childSummaryMatch && request.method === 'GET') {
    let learnerId: string;
    try {
      learnerId = decodeURIComponent(childSummaryMatch[1]!);
    } catch {
      return jsonResponse({ error: 'Invalid child ID.' }, 400);
    }
    if (!learnerId || learnerId.length > 128) return jsonResponse({ error: 'Invalid child ID.' }, 400);
    return handleChildLearningSummary(db, uid, learnerId);
  }
  const childPicksMatch = url.pathname.match(/^\/api\/guardian\/children\/([^/]+)\/picks$/);
  if (childPicksMatch && request.method === 'GET') {
    let learnerId: string;
    try {
      learnerId = decodeURIComponent(childPicksMatch[1]!);
    } catch {
      return jsonResponse({ error: 'Invalid child ID.' }, 400);
    }
    if (!learnerId || learnerId.length > 128) return jsonResponse({ error: 'Invalid child ID.' }, 400);
    return handleChildPicks(db, uid, learnerId);
  }

  if (url.pathname === '/api/guardian/consent' && request.method === 'POST') {
    return handleConsentUpdate(db, uid, request);
  }
  if (url.pathname === '/api/guardian/leaderboard' && request.method === 'POST') {
    return handleLeaderboardOptIn(db, uid, request);
  }
  if (url.pathname === '/api/guardian/export' && request.method === 'POST') {
    return handleExportData(db, uid, request);
  }
  if (url.pathname === '/api/guardian/delete' && request.method === 'POST') {
    return handleDeleteData(db, uid, request);
  }
  return jsonResponse({ error: 'Not found.' }, 404);
}
