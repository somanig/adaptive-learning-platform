import { decodeJwt, decodeProtectedHeader, importX509, jwtVerify } from 'jose';
import type { Client } from '@libsql/client/web';
import type { Env } from './env';
import { getDb } from './db';
import { handleGuardianRoute, hasActiveConsent } from './guardian';
import { awardCoins, handleLearningRoute, loadLearnerContext } from './features';
import { handleStudyRoute } from './social';
import { isAdminEmail } from './roles';
import { computePoints, computeDailyStreak } from './pointsStreak';
import { generateQuestion, checkAnswer } from '../shared/questionGenerator';
import type { Question, CurriculumRow } from '../shared/questionGenerator';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

type Verify = (token: string, project: string) => Promise<string>;
type Db = Pick<Client, 'execute' | 'close'>;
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
  try {
    return await verify(token, env.FIREBASE_PROJECT_ID);
  } catch {
    return null;
  }
}

type SignedInUser = { uid: string; email: string | null };

/**
 * The Google email is only read after the token itself has been verified, so an
 * unverified token can never claim an administrator address.
 */
async function authenticatedUser(
  request: Request,
  env: Env,
  verify: Verify,
): Promise<SignedInUser | null> {
  const match = request.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/);
  const token = match?.[1];
  const uid = await authenticatedUid(request, env, verify);
  if (!uid || !token) return null;
  try {
    const payload = decodeJwt(token);
    const email = typeof payload.email === 'string' ? payload.email : null;
    return { uid, email };
  } catch {
    return { uid, email: null };
  }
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
    if (value.projectId !== env.FIREBASE_PROJECT_ID ||
        typeof value.apiKey !== 'string' || typeof value.authDomain !== 'string' ||
        typeof value.appId !== 'string') return null;
    return {
      apiKey: value.apiKey,
      authDomain: value.authDomain,
      projectId: env.FIREBASE_PROJECT_ID,
      appId: value.appId,
    };
  } catch {
    return null;
  }
}

type MedhoraProfile = {
  persona: 'student' | 'parent' | 'teacher';
  fullName: string;
  age: number;
  primaryLevel: number;
  mathsPathway: 'standard' | 'foundation' | null;
  practiseAsStudent: boolean;
};

function profileFromRow(row: Record<string, unknown>): MedhoraProfile {
  return {
    persona: String(row.persona) as MedhoraProfile['persona'],
    fullName: String(row.full_name),
    age: Number(row.age),
    primaryLevel: Number(row.primary_level),
    mathsPathway: row.maths_pathway === null ? null : String(row.maths_pathway) as 'standard' | 'foundation',
    practiseAsStudent: Number(row.practise_as_student) === 1,
  };
}

async function handleProfile(uid: string, request: Request, env: Env): Promise<Response> {
  if (request.method === 'GET') {
    const db = getDb(env);
    if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
    try {
      const result = await db.execute({
        sql: 'SELECT persona, full_name, age, primary_level, maths_pathway, practise_as_student FROM medhora_profiles WHERE uid = ?',
        args: [uid],
      });
      return jsonResponse({ profile: result.rows.length ? profileFromRow(result.rows[0] as Record<string, unknown>) : null });
    } finally {
      db.close();
    }
  }
  if (request.method !== 'PUT') return jsonResponse({ error: 'Method not allowed.' }, 405);
  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }
  const persona = body.persona;
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const age = body.age;
  const primaryLevel = body.primaryLevel;
  const mathsPathway = body.mathsPathway;
  const practiseAsStudent = body.practiseAsStudent;
  if (!['student', 'parent', 'teacher'].includes(String(persona))) {
    return jsonResponse({ error: 'Choose student, parent or teacher.' }, 400);
  }
  if (!fullName || fullName.length > 100) return jsonResponse({ error: 'Enter a name of 1 to 100 characters.' }, 400);
  if (!Number.isInteger(age) || Number(age) < 5 || Number(age) > 120) {
    return jsonResponse({ error: 'Age must be a whole number from 5 to 120.' }, 400);
  }
  if (!Number.isInteger(primaryLevel) || Number(primaryLevel) < 1 || Number(primaryLevel) > 6) {
    return jsonResponse({ error: 'Choose a Primary level from 1 to 6.' }, 400);
  }
  const level = Number(primaryLevel);
  if (level >= 5 && mathsPathway !== 'standard' && mathsPathway !== 'foundation') {
    return jsonResponse({ error: 'Choose Standard or Foundation for Primary 5 and 6.' }, 400);
  }
  if (level < 5 && mathsPathway !== null) {
    return jsonResponse({ error: 'A pathway is only used for Primary 5 and 6.' }, 400);
  }
  if (typeof practiseAsStudent !== 'boolean') {
    return jsonResponse({ error: 'Choose whether to practise as a student.' }, 400);
  }
  const profile: MedhoraProfile = {
    persona: persona as MedhoraProfile['persona'],
    fullName,
    age: Number(age),
    primaryLevel: level,
    mathsPathway: level >= 5 ? mathsPathway as 'standard' | 'foundation' : null,
    practiseAsStudent: persona === 'student' || practiseAsStudent,
  };
  const db = getDb(env);
  if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
  try {
    await db.execute({
      sql: `INSERT INTO medhora_profiles
            (uid, persona, full_name, age, primary_level, maths_pathway, practise_as_student, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
            ON CONFLICT(uid) DO UPDATE SET
              persona = excluded.persona,
              full_name = excluded.full_name,
              age = excluded.age,
              primary_level = excluded.primary_level,
              maths_pathway = excluded.maths_pathway,
              practise_as_student = excluded.practise_as_student,
              updated_at = datetime('now')`,
      args: [uid, profile.persona, profile.fullName, profile.age, profile.primaryLevel, profile.mathsPathway, profile.practiseAsStudent ? 1 : 0],
    });
    return jsonResponse({ profile });
  } finally {
    db.close();
  }
}

async function handleNext(uid: string, env: Env, url: URL): Promise<Response> {
  const curriculumId = url.searchParams.get('curriculumId');
  if (!curriculumId) return jsonResponse({ error: 'curriculumId is required.' }, 400);
  const db = getDb(env);
  if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
  try {
    const profileResult = await db.execute({
      sql: 'SELECT persona, primary_level, maths_pathway, practise_as_student FROM medhora_profiles WHERE uid = ?',
      args: [uid],
    });
    if (!profileResult.rows.length) return jsonResponse({ error: 'Complete your MEDHORA profile before practising.' }, 409);
    const profile = profileResult.rows[0]!;
    if (String(profile.persona) !== 'student' && Number(profile.practise_as_student) !== 1) {
      return jsonResponse({ error: 'Choose student practice in your profile to continue.' }, 403);
    }
    if (String(profile.persona) === 'student' && !(await hasActiveConsent(db, uid))) {
      return jsonResponse({ error: 'Guardian consent is required before practising.', code: 'CONSENT_REQUIRED' }, 403);
    }
    const rowResult = await db.execute({
      sql: `SELECT id, subject, level, pathway, content_strand, sub_strand, topic, objective_code, objective_text, notes
            FROM curriculum WHERE id = ?`,
      args: [curriculumId],
    });
    if (rowResult.rows.length === 0) return jsonResponse({ error: 'Curriculum item not found.' }, 404);
    const r = rowResult.rows[0]!;
    const curriculumRow: CurriculumRow = {
      id: String(r.id),
      subject: String(r.subject),
      level: Number(r.level),
      pathway: String(r.pathway),
      content_strand: String(r.content_strand),
      sub_strand: r.sub_strand === null ? null : String(r.sub_strand),
      topic: String(r.topic),
      objective_code: String(r.objective_code),
      objective_text: String(r.objective_text),
      notes: r.notes === null ? null : String(r.notes),
    };
    if (curriculumRow.level !== Number(profile.primary_level) ||
        (curriculumRow.level >= 5 && curriculumRow.pathway !== String(profile.maths_pathway))) {
      return jsonResponse({ error: 'That topic is outside your saved level and pathway.' }, 403);
    }
    const question = generateQuestion(curriculumRow);
    if (!question) return jsonResponse({ error: 'No question template for this topic yet.' }, 404);
    return jsonResponse({
      attemptId: crypto.randomUUID(),
      curriculumTitle: curriculumRow.topic,
      curriculumId: curriculumRow.id,
      question,
    });
  } finally {
    db.close();
  }
}

async function handleAnswer(uid: string, request: Request, env: Env): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }
  const attemptId = body.attemptId;
  const curriculumId = body.curriculumId;
  const answer = body.answer;
  const question = body.question as Question | undefined;
  if (typeof attemptId !== 'string' || !attemptId) return jsonResponse({ error: 'attemptId is required.' }, 400);
  if (typeof curriculumId !== 'string' || !curriculumId) return jsonResponse({ error: 'curriculumId is required.' }, 400);
  if (typeof answer !== 'string') return jsonResponse({ error: 'answer is required.' }, 400);
  if (!question || typeof question.text !== 'string' || typeof question.answer !== 'string') {
    return jsonResponse({ error: 'question is required.' }, 400);
  }
  const db = getDb(env);
  if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
  try {
    const existing = await db.execute({
      sql: 'SELECT outcome, answer_text FROM practice_attempts WHERE id = ?',
      args: [attemptId],
    });
    if (existing.rows.length > 0) {
      const row = existing.rows[0]!;
      return jsonResponse({
        outcome: String(row.outcome),
        correctAnswer: question.answer,
        steps: question.steps,
        duplicate: true,
      });
    }
    const outcome = checkAnswer(question, answer) ? 'correct' : 'incorrect';
    await db.execute({
      sql: `INSERT INTO practice_attempts
            (id, uid, curriculum_id, question_json, difficulty, answer_text, outcome)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [attemptId, uid, curriculumId, JSON.stringify(question), question.difficulty, answer, outcome],
    });
    if (outcome === 'correct') await awardCoins(db, uid, 2, 'practice');
    return jsonResponse({ outcome, correctAnswer: question.answer, steps: question.steps, duplicate: false });
  } finally {
    db.close();
  }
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
  const [counts, recent, topics, activity, activityDates, allAttempts] = await Promise.all([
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
      MAX(created_at) AS lastActive FROM practice_attempts WHERE uid = ?`, args: [uid] }),
    db.execute({ sql: `SELECT DISTINCT date(created_at) AS day FROM practice_attempts
      WHERE uid = ? AND date(created_at) >= date('now','-6 days') ORDER BY day`, args: [uid] }),
    db.execute({ sql: `SELECT id, outcome, created_at FROM practice_attempts WHERE uid = ?`, args: [uid] }),
  ]);
  const attemptRows = allAttempts.rows.map((row) => ({
    id: String(row.id),
    outcome: String(row.outcome),
    created_at: String(row.created_at),
  }));
  const count = (counts.rows[0] ?? {}) as Record<string, unknown>;
  const active = (activity.rows[0] ?? {}) as Record<string, unknown>;
  return {
    attempts: numberValue(count.attempts),
    correct: numberValue(count.correct),
    incorrect: numberValue(count.incorrect),
    topicsPractised: numberValue(count.topics),
    activityDaysLast7: numberValue(active.activityDays),
    lastActive: nullableString(active.lastActive),
    points: computePoints(attemptRows),
    streakDays: computeDailyStreak(attemptRows),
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

async function requireAdmin(db: Db, uid: string, email: string | null): Promise<boolean> {
  if (isAdminEmail(email)) return true;
  return (await getEnabledRole(db, uid)) === 'admin';
}

export async function getAdminSummary(db: Db) {
  const [students, attempts, activity, coverage] = await Promise.all([
    db.execute({ sql: `SELECT COUNT(*) AS total FROM medhora_profiles p
      LEFT JOIN users u ON u.uid = p.uid
      WHERE p.persona = 'student' AND (u.uid IS NULL OR u.enabled = 1)`, args: [] }),
    db.execute({ sql: `SELECT COUNT(*) AS total,
      SUM(CASE WHEN outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
      SUM(CASE WHEN outcome = 'incorrect' THEN 1 ELSE 0 END) AS incorrect
      FROM practice_attempts`, args: [] }),
    db.execute({ sql: `SELECT COUNT(DISTINCT date(created_at)) AS total FROM practice_attempts
      WHERE date(created_at) >= date('now','-6 days')`, args: [] }),
    db.execute({ sql: `SELECT
      (SELECT COUNT(DISTINCT p.curriculum_id) FROM practice_attempts p INNER JOIN curriculum c ON c.id = p.curriculum_id) AS practised,
      (SELECT COUNT(*) FROM curriculum) AS total`, args: [] }),
  ]);
  const s = (students.rows[0] ?? {}) as Record<string, unknown>;
  const a = (attempts.rows[0] ?? {}) as Record<string, unknown>;
  const d = (activity.rows[0] ?? {}) as Record<string, unknown>;
  const c = (coverage.rows[0] ?? {}) as Record<string, unknown>;
  return {
    students: numberValue(s.total), attempts: numberValue(a.total),
    correct: numberValue(a.correct), incorrect: numberValue(a.incorrect),
    activeDaysLast7: numberValue(d.total), objectivesPractised: numberValue(c.practised),
    curriculumObjectives: numberValue(c.total),
  };
}

async function listStudents(db: Db, search: string) {
  const term = `%${search.slice(0, 100)}%`;
  const result = await db.execute({ sql: `SELECT p.uid, p.full_name AS displayName,
    p.primary_level AS level, p.maths_pathway AS pathway,
    COUNT(a.id) AS attempts, MAX(a.created_at) AS lastActive
    FROM medhora_profiles p
    LEFT JOIN users u ON u.uid = p.uid
    LEFT JOIN practice_attempts a ON a.uid = p.uid
    WHERE p.persona = 'student' AND (u.uid IS NULL OR u.enabled = 1)
      AND (? = '' OR p.full_name LIKE ? OR p.uid LIKE ?)
    GROUP BY p.uid, p.full_name, p.primary_level, p.maths_pathway
    ORDER BY p.full_name COLLATE NOCASE LIMIT 200`, args: [search, term, term] });
  return result.rows.map((row) => ({
    uid: String(row.uid), displayName: String(row.displayName),
    level: row.level === null ? null : numberValue(row.level),
    pathway: nullableString(row.pathway), attempts: numberValue(row.attempts),
    lastActive: nullableString(row.lastActive),
  }));
}

async function studentDetail(db: Db, uid: string) {
  const result = await db.execute({ sql: `SELECT p.uid, p.full_name AS displayName,
    p.primary_level AS level, p.maths_pathway AS pathway
    FROM medhora_profiles p LEFT JOIN users u ON u.uid = p.uid
    WHERE p.uid = ? AND p.persona = 'student' AND (u.uid IS NULL OR u.enabled = 1)`, args: [uid] });
  if (!result.rows.length) return null;
  const row = result.rows[0]!;
  const summary = await getStudentSummary(db, uid);
  return {
    student: {
      uid: String(row.uid), displayName: String(row.displayName),
      level: row.level === null ? null : numberValue(row.level),
      pathway: nullableString(row.pathway),
    },
    ...summary,
  };
}

async function updateStudentProfile(db: Db, uid: string, body: Record<string, unknown>) {
  const level = body.level;
  const pathway = body.pathway;
  if (!Number.isInteger(level) || Number(level) < 1 || Number(level) > 6) return { error: 'Level must be a whole number from 1 to 6.' };
  if (Number(level) <= 4 && pathway !== null) return { error: 'Primary 1–4 students must have no pathway.' };
  if (Number(level) >= 5 && pathway !== 'standard' && pathway !== 'foundation') return { error: 'Primary 5–6 students must use Standard or Foundation.' };
  const normalizedPathway = pathway === 'standard' || pathway === 'foundation' ? pathway : null;
  const student = await db.execute({ sql: "SELECT uid FROM medhora_profiles WHERE uid = ? AND persona = 'student'", args: [uid] });
  if (!student.rows.length) return { error: 'Student not found.' };
  await db.execute({ sql: `UPDATE medhora_profiles SET primary_level = ?, maths_pathway = ?, updated_at = datetime('now')
    WHERE uid = ? AND persona = 'student'`, args: [Number(level), normalizedPathway, uid] });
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

      const isProfile = url.pathname === '/api/me/profile' && (request.method === 'GET' || request.method === 'PUT');
      if (isProfile) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        return handleProfile(uid, request, env);
      }

      const isSummary = url.pathname === '/api/me/summary' && request.method === 'GET';
      const isAdmin = url.pathname.startsWith('/api/admin/');
      if (isSummary || isAdmin) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const signedIn = await authenticatedUser(request, env, verify);
        if (!signedIn) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const { uid } = signedIn;
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          if (isSummary) {
            const profile = await db.execute({ sql: 'SELECT persona, practise_as_student FROM medhora_profiles WHERE uid = ?', args: [uid] });
            const row = profile.rows[0];
            if (!row || (String(row.persona) !== 'student' && numberValue(row.practise_as_student) !== 1)) {
              return jsonResponse({ error: 'A student practice profile is required to view this summary.' }, 403);
            }
            return jsonResponse(await getStudentSummary(db, uid));
          }
          if (!(await requireAdmin(db, uid, signedIn.email))) {
            return jsonResponse({ error: 'Administrator access required.' }, 403);
          }
          if (url.pathname === '/api/admin/summary' && request.method === 'GET') {
            return jsonResponse(await getAdminSummary(db));
          }
          if (url.pathname === '/api/admin/students' && request.method === 'GET') {
            return jsonResponse({ students: await listStudents(db, url.searchParams.get('search') ?? '') });
          }
          const detail = url.pathname.match(/^\/api\/admin\/students\/([^/]+)$/);
          if (detail && request.method === 'GET') {
            let studentUid: string;
            try { studentUid = decodeURIComponent(detail[1]!); } catch { return jsonResponse({ error: 'Invalid student ID.' }, 400); }
            const data = await studentDetail(db, studentUid);
            return data ? jsonResponse(data) : jsonResponse({ error: 'Student not found.' }, 404);
          }
          const update = url.pathname.match(/^\/api\/admin\/students\/([^/]+)\/profile$/);
          if (update && request.method === 'PATCH') {
            let studentUid: string;
            try { studentUid = decodeURIComponent(update[1]!); } catch { return jsonResponse({ error: 'Invalid student ID.' }, 400); }
            let body: Record<string, unknown>;
            try { body = await request.json() as Record<string, unknown>; } catch { return jsonResponse({ error: 'Invalid JSON body.' }, 400); }
            const result = await updateStudentProfile(db, studentUid, body);
            return 'error' in result ? jsonResponse(result, 400) : jsonResponse(result);
          }
          return jsonResponse({ error: 'Not found.' }, 404);
        } finally {
          db.close();
        }
      }

      const isGuardian = url.pathname === '/api/me/consent-status' || url.pathname.startsWith('/api/guardian/');
      if (isGuardian) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          const res = await handleGuardianRoute(db, uid, url, request);
          if (res) return res;
        } finally {
          db.close();
        }
      }

      const isPractice = (url.pathname === '/api/practice/next' && request.method === 'GET') ||
        (url.pathname === '/api/practice/answer' && request.method === 'POST');
      if (isPractice) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        if (url.pathname === '/api/practice/next') return handleNext(uid, env, url);
        return handleAnswer(uid, request, env);
      }

      const isLearningFeature =
        url.pathname.startsWith('/api/learning/') ||
        url.pathname.startsWith('/api/study') ||
        url.pathname.startsWith('/api/stories') ||
        url.pathname.startsWith('/api/calm/') ||
        url.pathname.startsWith('/api/rewards') ||
        url.pathname.startsWith('/api/updates') ||
        url.pathname.startsWith('/api/donations') ||
        url.pathname.startsWith('/api/tutor/') ||
        url.pathname.startsWith('/api/teacher/') ||
        url.pathname === '/api/me/access' ||
        url.pathname === '/api/me/persona';
      if (isLearningFeature) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const signedIn = await authenticatedUser(request, env, verify);
        if (!signedIn) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          const learner = await loadLearnerContext(db, signedIn.uid, signedIn.email);
          const study = await handleStudyRoute(db, learner, url, request);
          if (study) return study;
          const learning = await handleLearningRoute(db, learner, url, request);
          if (learning) return learning;
          return jsonResponse({ error: 'Not found.' }, 404);
        } finally {
          db.close();
        }
      }
      return jsonResponse({ error: 'Not found.' }, 404);
    },
  };
}

export default createWorker();
