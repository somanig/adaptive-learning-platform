import type { Client } from '@libsql/client/web';
import { handleChildPicks } from './guardianPicks';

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

function generateLinkCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += CODE_ALPHABET[bytes[i]! % CODE_ALPHABET.length]!;
  }
  return code;
}

export async function isGuardianUser(db: Client, uid: string): Promise<boolean> {
  const userRes = await db.execute({ sql: 'SELECT role FROM users WHERE uid = ?', args: [uid] });
  const role = userRes.rows[0] ? String(userRes.rows[0].role) : '';
  if (role === 'guardian' || role === 'parent') return true;
  const profileRes = await db.execute({
    sql: 'SELECT persona FROM medhora_profiles WHERE uid = ?',
    args: [uid],
  });
  return profileRes.rows[0] ? String(profileRes.rows[0].persona) === 'parent' : false;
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
          WHERE link_code = ? AND status = 'pending' LIMIT 1`,
    args: [rawCode],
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
  });
}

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
  await db.execute({ sql: 'DELETE FROM practice_attempts WHERE uid = ?', args: [learnerId] });
  await db.execute({ sql: 'DELETE FROM learner_login_activity WHERE learner_id = ?', args: [learnerId] });
  await db.execute({ sql: 'DELETE FROM medhora_profiles WHERE uid = ?', args: [learnerId] });
  await db.execute({ sql: 'DELETE FROM student_profiles WHERE uid = ?', args: [learnerId] });
  await db.execute({ sql: 'DELETE FROM account_profiles WHERE uid = ?', args: [learnerId] });
  await db.execute({ sql: 'DELETE FROM consents WHERE learner_id = ?', args: [learnerId] });
  await db.execute({ sql: 'DELETE FROM guardian_links WHERE learner_id = ?', args: [learnerId] });
  await db.execute({ sql: 'DELETE FROM users WHERE uid = ?', args: [learnerId] });
  await db.execute({
    sql: `UPDATE data_requests SET status = 'done', completed_at = datetime('now') WHERE id = ?`,
    args: [requestId],
  });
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
  if (url.pathname === '/api/guardian/export' && request.method === 'POST') {
    return handleExportData(db, uid, request);
  }
  if (url.pathname === '/api/guardian/delete' && request.method === 'POST') {
    return handleDeleteData(db, uid, request);
  }
  return jsonResponse({ error: 'Not found.' }, 404);
}
