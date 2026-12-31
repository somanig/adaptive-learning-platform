import { decodeProtectedHeader, importX509, jwtVerify } from 'jose';
import type { Client } from '@libsql/client/web';
import type { Env } from './env';
import { getDb } from './db';
import { generateQuestion, checkAnswer } from '../shared/questionGenerator';
import type { Question, CurriculumRow } from '../shared/questionGenerator';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

type Verify = (token: string, project: string) => Promise<string>;
type Db = Pick<Client, 'execute'> & { close?: () => void };
let certificates: { keys: Record<string, string>; expires: number } | undefined;
let certificateRequest: Promise<void> | undefined;
let lastKeyRefresh = 0;
const importedKeys = new Map<string, Awaited<ReturnType<typeof importX509>>>();

async function refreshCertificates(): Promise<void> {
  const response = await fetch('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com');
  if (!response.ok) throw new Error('Firebase signing keys unavailable');
  const keys = await response.json() as Record<string, string>;
  const maxAge = Number(response.headers.get('Cache-Control')?.match(/max-age=(\d+)/)?.[1] ?? 300);
  certificates = { keys, expires: Date.now() + Math.max(30, Math.min(maxAge, 86400)) * 1000 };
  lastKeyRefresh = Date.now();
  importedKeys.clear();
}

export async function verifyFirebaseToken(token: string, project: string): Promise<string> {
  const header = decodeProtectedHeader(token);
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw new Error('Invalid token header');
  if (!certificates || certificates.expires <= Date.now() ||
      (!certificates.keys[header.kid] && Date.now() - lastKeyRefresh > 60000)) {
    certificateRequest ??= refreshCertificates().finally(() => { certificateRequest = undefined; });
    await certificateRequest;
  }
  const certificate = certificates?.keys[header.kid];
  if (!certificate) throw new Error('Unknown Firebase signing key');
  let key = importedKeys.get(header.kid);
  if (!key) {
    key = await importX509(certificate, 'RS256');
    importedKeys.set(header.kid, key);
  }
  const { payload } = await jwtVerify(token, key, {
    algorithms: ['RS256'],
    issuer: `https://securetoken.google.com/${project}`,
    audience: project,
    requiredClaims: ['exp', 'iat', 'sub', 'auth_time', 'email_verified'],
  });
  const now = Math.floor(Date.now() / 1000);
  if (payload.aud !== project || payload.email_verified !== true ||
      typeof payload.sub !== 'string' || !payload.sub.length || payload.sub.length > 128 ||
      typeof payload.iat !== 'number' || payload.iat > now ||
      typeof payload.auth_time !== 'number' || payload.auth_time > now) {
    throw new Error('Invalid Firebase token claims');
  }
  return payload.sub;
}

async function authenticatedUid(request: Request, env: Env, verify: Verify): Promise<string | null> {
  if (!env.FIREBASE_PROJECT_ID) return null;
  const match = request.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/);
  const token = match?.[1];
  if (!token) return null;
  try { return await verify(token, env.FIREBASE_PROJECT_ID); } catch { return null; }
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS_HEADERS },
  });
}

function firebaseWebConfig(env: Env): Record<string, string> | null {
  if (!env.FIREBASE_PROJECT_ID || !env.FIREBASE_WEB_CONFIG) return null;
  try {
    const value = JSON.parse(env.FIREBASE_WEB_CONFIG) as Record<string, unknown>;
    if (value.projectId !== env.FIREBASE_PROJECT_ID || typeof value.apiKey !== 'string' ||
        typeof value.authDomain !== 'string' || typeof value.appId !== 'string') return null;
    return { apiKey: value.apiKey, authDomain: value.authDomain, projectId: env.FIREBASE_PROJECT_ID, appId: value.appId };
  } catch { return null; }
}

function numberValue(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function nullableString(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

export async function getEnabledRole(db: Db, uid: string): Promise<string | null> {
  const result = await db.execute({ sql: 'SELECT role, enabled FROM users WHERE uid = ?', args: [uid] });
  const row = result.rows[0];
  if (!row || numberValue(row.enabled) !== 1) return null;
  return String(row.role);
}

export async function getStudentSummary(db: Db, uid: string) {
  const [counts, recent, topics, activity, activityDates] = await Promise.all([
    db.execute({ sql: `SELECT COUNT(*) AS attempts,
      SUM(CASE WHEN outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
      SUM(CASE WHEN outcome = 'incorrect' THEN 1 ELSE 0 END) AS incorrect,
      COUNT(DISTINCT COALESCE(c.topic, p.curriculum_id)) AS topics
      FROM practice_attempts p LEFT JOIN curriculum c ON c.id = p.curriculum_id WHERE p.uid = ?`, args: [uid] }),
    db.execute({ sql: `SELECT p.id AS attemptId, p.curriculum_id AS curriculumId, COALESCE(c.topic, p.curriculum_id) AS topic,
      p.outcome AS outcome, p.created_at AS createdAt
      FROM practice_attempts p LEFT JOIN curriculum c ON c.id = p.curriculum_id
      WHERE p.uid = ? ORDER BY p.created_at DESC, p.id DESC LIMIT 10`, args: [uid] }),
    db.execute({ sql: `SELECT COALESCE(c.topic, p.curriculum_id) AS topic,
      SUM(CASE WHEN p.outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
      SUM(CASE WHEN p.outcome = 'incorrect' THEN 1 ELSE 0 END) AS incorrect
      FROM practice_attempts p LEFT JOIN curriculum c ON c.id = p.curriculum_id
      WHERE p.uid = ? AND p.outcome IN ('correct','incorrect')
      GROUP BY COALESCE(c.topic, p.curriculum_id) ORDER BY topic`, args: [uid] }),
    db.execute({ sql: `SELECT COUNT(DISTINCT CASE WHEN date(created_at) >= date('now','-6 days') THEN date(created_at) END) AS activityDays,
      MAX(created_at) AS lastActive
      FROM practice_attempts WHERE uid = ?`, args: [uid] }),
    db.execute({ sql: `SELECT DISTINCT date(created_at) AS day FROM practice_attempts\n      WHERE uid = ? AND date(created_at) >= date('now','-6 days') ORDER BY day`, args: [uid] }),
  ]);
  const count = (counts.rows[0] ?? {}) as Record<string, unknown>;
  const active = (activity.rows[0] ?? {}) as Record<string, unknown>;
  return {
    attempts: numberValue(count.attempts),
    correct: numberValue(count.correct),
    incorrect: numberValue(count.incorrect),
    topicsPractised: numberValue(count.topics),
    activityDaysLast7: numberValue(active.activityDays),
    lastActive: nullableString(active.lastActive),
    activityDatesLast7: activityDates.rows.map((row) => String(row.day)),
    recentAttempts: recent.rows.map((row) => ({
      attemptId: String(row.attemptId),
      curriculumId: String(row.curriculumId),
      topic: String(row.topic),
      outcome: String(row.outcome),
      createdAt: String(row.createdAt),
    })),
    accuracyByTopic: topics.rows.map((row) => {
      const correct = numberValue(row.correct);
      const incorrect = numberValue(row.incorrect);
      const total = correct + incorrect;
      return { topic: String(row.topic), correct, incorrect, accuracy: total ? Math.round(correct / total * 100) : null };
    }),
  };
}

async function handleNext(env: Env, url: URL): Promise<Response> {
  const curriculumId = url.searchParams.get('curriculumId');
  if (!curriculumId) return jsonResponse({ error: 'curriculumId is required.' }, 400);
  const db = getDb(env);
  if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
  try {
    const rowResult = await db.execute({ sql: `SELECT id, subject, level, pathway, content_strand, sub_strand, topic, objective_code, objective_text, notes FROM curriculum WHERE id = ?`, args: [curriculumId] });
    if (!rowResult.rows.length) return jsonResponse({ error: 'Curriculum item not found.' }, 404);
    const r = rowResult.rows[0]!;
    const row: CurriculumRow = { id: String(r.id), subject: String(r.subject), level: Number(r.level), pathway: String(r.pathway), content_strand: String(r.content_strand), sub_strand: r.sub_strand === null ? null : String(r.sub_strand), topic: String(r.topic), objective_code: String(r.objective_code), objective_text: String(r.objective_text), notes: r.notes === null ? null : String(r.notes) };
    const question = generateQuestion(row);
    if (!question) return jsonResponse({ error: 'No question template for this topic yet.' }, 404);
    return jsonResponse({ attemptId: crypto.randomUUID(), curriculumTitle: row.topic, curriculumId: row.id, question });
  } finally { db.close(); }
}

async function handleAnswer(uid: string, request: Request, env: Env): Promise<Response> {
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; } catch { return jsonResponse({ error: 'Invalid JSON body.' }, 400); }
  const { attemptId, curriculumId, answer } = body;
  const question = body.question as Question | undefined;
  if (typeof attemptId !== 'string' || !attemptId) return jsonResponse({ error: 'attemptId is required.' }, 400);
  if (typeof curriculumId !== 'string' || !curriculumId) return jsonResponse({ error: 'curriculumId is required.' }, 400);
  if (typeof answer !== 'string') return jsonResponse({ error: 'answer is required.' }, 400);
  if (!question || typeof question.text !== 'string' || typeof question.answer !== 'string') return jsonResponse({ error: 'question is required.' }, 400);
  const db = getDb(env);
  if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
  try {
    const existing = await db.execute({ sql: 'SELECT outcome, answer_text FROM practice_attempts WHERE id = ? AND uid = ?', args: [attemptId, uid] });
    if (existing.rows.length) {
      const row = existing.rows[0]!;
      return jsonResponse({ outcome: String(row.outcome), correctAnswer: question.answer, steps: question.steps, duplicate: true });
    }
    const outcome = checkAnswer(question, answer) ? 'correct' : 'incorrect';
    await db.execute({ sql: `INSERT INTO practice_attempts (id, uid, curriculum_id, question_json, difficulty, answer_text, outcome) VALUES (?, ?, ?, ?, ?, ?, ?)`, args: [attemptId, uid, curriculumId, JSON.stringify(question), question.difficulty, answer, outcome] });
    return jsonResponse({ outcome, correctAnswer: question.answer, steps: question.steps, duplicate: false });
  } finally { db.close(); }
}

async function requireAdmin(db: Db, uid: string): Promise<boolean> {
  return (await getEnabledRole(db, uid)) === 'admin';
}

export async function getAdminSummary(db: Db) {
  const [students, attempts, activity, coverage] = await Promise.all([
    db.execute({ sql: "SELECT COUNT(*) AS total FROM users WHERE role = 'student' AND enabled = 1", args: [] }),
    db.execute({ sql: `SELECT COUNT(*) AS total,
      SUM(CASE WHEN outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
      SUM(CASE WHEN outcome = 'incorrect' THEN 1 ELSE 0 END) AS incorrect
      FROM practice_attempts`, args: [] }),
    db.execute({ sql: "SELECT COUNT(DISTINCT date(created_at)) AS total FROM practice_attempts WHERE date(created_at) >= date('now','-6 days')", args: [] }),
    db.execute({ sql: `SELECT COUNT(DISTINCT p.curriculum_id) AS practised,
      (SELECT COUNT(*) FROM curriculum) AS total FROM practice_attempts p INNER JOIN curriculum c ON c.id = p.curriculum_id`, args: [] }),
  ]);
  const s = (students.rows[0] ?? {}) as Record<string, unknown>;
  const a = (attempts.rows[0] ?? {}) as Record<string, unknown>;
  const d = (activity.rows[0] ?? {}) as Record<string, unknown>;
  const c = (coverage.rows[0] ?? {}) as Record<string, unknown>;
  return { students: numberValue(s.total), attempts: numberValue(a.total), correct: numberValue(a.correct), incorrect: numberValue(a.incorrect), activeDaysLast7: numberValue(d.total), objectivesPractised: numberValue(c.practised), curriculumObjectives: numberValue(c.total) };
}

async function listStudents(db: Db, search: string) {
  const term = `%${search.slice(0, 100)}%`;
  const result = await db.execute({ sql: `SELECT u.uid, COALESCE(NULLIF(a.display_name,''), u.uid) AS displayName,
    sp.primary_level AS level, sp.maths_pathway AS pathway,
    COUNT(p.id) AS attempts, MAX(p.created_at) AS lastActive
    FROM users u LEFT JOIN account_profiles a ON a.uid = u.uid
    LEFT JOIN student_profiles sp ON sp.uid = u.uid
    LEFT JOIN practice_attempts p ON p.uid = u.uid
    WHERE u.role = 'student' AND u.enabled = 1
      AND (? = '' OR COALESCE(a.display_name,'') LIKE ? OR u.uid LIKE ?)
    GROUP BY u.uid, a.display_name, sp.primary_level, sp.maths_pathway
    ORDER BY displayName COLLATE NOCASE LIMIT 200`, args: [search, term, term] });
  return result.rows.map((row) => ({ uid: String(row.uid), displayName: String(row.displayName), level: row.level === null ? null : numberValue(row.level), pathway: nullableString(row.pathway), attempts: numberValue(row.attempts), lastActive: nullableString(row.lastActive) }));
}

async function studentDetail(db: Db, uid: string) {
  const result = await db.execute({ sql: `SELECT u.uid, COALESCE(NULLIF(a.display_name,''), u.uid) AS displayName,
    sp.primary_level AS level, sp.maths_pathway AS pathway
    FROM users u LEFT JOIN account_profiles a ON a.uid = u.uid
    LEFT JOIN student_profiles sp ON sp.uid = u.uid
    WHERE u.uid = ? AND u.role = 'student' AND u.enabled = 1`, args: [uid] });
  if (!result.rows.length) return null;
  const row = result.rows[0]!;
  const summary = await getStudentSummary(db, uid);
  return { student: { uid: String(row.uid), displayName: String(row.displayName), level: row.level === null ? null : numberValue(row.level), pathway: nullableString(row.pathway) }, ...summary };
}

async function updateStudentProfile(db: Db, uid: string, body: Record<string, unknown>) {
  const level = body.level;
  const pathway = body.pathway;
  if (!Number.isInteger(level) || Number(level) < 1 || Number(level) > 6) return { error: 'Level must be a whole number from 1 to 6.' };
  if (Number(level) <= 4 && pathway !== null) return { error: 'Primary 1–4 students must have no pathway.' };
  if (Number(level) >= 5 && pathway !== 'standard' && pathway !== 'foundation') return { error: 'Primary 5–6 students must use Standard or Foundation.' };
  const normalizedPathway = pathway === 'standard' || pathway === 'foundation' ? pathway : null;
  const student = await db.execute({ sql: "SELECT uid FROM users WHERE uid = ? AND role = 'student' AND enabled = 1", args: [uid] });
  if (!student.rows.length) return { error: 'Student not found.' };
  await db.execute({ sql: `INSERT INTO student_profiles (uid, primary_level, maths_pathway, created_at, updated_at)
    VALUES (?, ?, ?, datetime('now'), datetime('now'))
    ON CONFLICT(uid) DO UPDATE SET primary_level = excluded.primary_level,
      maths_pathway = excluded.maths_pathway, updated_at = datetime('now')`, args: [uid, Number(level), normalizedPathway] });
  return { updated: true };
}

export function createWorker(verify: Verify = verifyFirebaseToken) {
  return {
    async fetch(request: Request, env: Env): Promise<Response> {
      const url = new URL(request.url);
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
      if (url.pathname === '/api/health') return jsonResponse({ ok: true, service: 'medhora-worker' });
      if (url.pathname === '/api/config' && request.method === 'GET') {
        const firebase = firebaseWebConfig(env);
        return jsonResponse(firebase ? { configured: true, firebase } : { configured: false });
      }
      if (url.pathname === '/api/subjects') return jsonResponse({ subjects: [] });
      const protectedRoute = url.pathname.startsWith('/api/practice/') || url.pathname === '/api/me/summary' || url.pathname.startsWith('/api/admin/');
      if (!protectedRoute) return jsonResponse({ error: 'Not found.' }, 404);
      if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
      const uid = await authenticatedUid(request, env, verify);
      if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);

      if (url.pathname === '/api/practice/next' && request.method === 'GET') return handleNext(env, url);
      if (url.pathname === '/api/practice/answer' && request.method === 'POST') return handleAnswer(uid, request, env);

      const db = getDb(env);
      if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
      try {
        if (url.pathname === '/api/me/summary' && request.method === 'GET') {
          const role = await getEnabledRole(db, uid);
          if (!role || role !== 'student') return jsonResponse({ error: 'Student account is not enabled.' }, 403);
          return jsonResponse(await getStudentSummary(db, uid));
        }
        if (url.pathname.startsWith('/api/admin/')) {
          if (!(await requireAdmin(db, uid))) return jsonResponse({ error: 'Administrator access required.' }, 403);
          if (url.pathname === '/api/admin/summary' && request.method === 'GET') return jsonResponse(await getAdminSummary(db));
          if (url.pathname === '/api/admin/students' && request.method === 'GET') return jsonResponse({ students: await listStudents(db, url.searchParams.get('search') ?? '') });
          const detail = url.pathname.match(/^\/api\/admin\/students\/([^/]+)$/);
          if (detail && request.method === 'GET') {
            const data = await studentDetail(db, decodeURIComponent(detail[1]!));
            return data ? jsonResponse(data) : jsonResponse({ error: 'Student not found.' }, 404);
          }
          const update = url.pathname.match(/^\/api\/admin\/students\/([^/]+)\/profile$/);
          if (update && request.method === 'PATCH') {
            let body: Record<string, unknown>;
            try { body = await request.json() as Record<string, unknown>; } catch { return jsonResponse({ error: 'Invalid JSON body.' }, 400); }
            const result = await updateStudentProfile(db, decodeURIComponent(update[1]!), body);
            return 'error' in result ? jsonResponse(result, 400) : jsonResponse(result);
          }
        }
        return jsonResponse({ error: 'Not found.' }, 404);
      } finally { db.close?.(); }
    },
  };
}

export default createWorker();
