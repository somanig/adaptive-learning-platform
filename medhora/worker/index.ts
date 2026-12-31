import { decodeProtectedHeader, importX509, jwtVerify } from 'jose';
import type { Env } from './env';
import { getDb } from './db';
import { generateQuestion, checkAnswer } from '../shared/questionGenerator';
import type { Question, CurriculumRow } from '../shared/questionGenerator';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

type Verify = (token: string, project: string) => Promise<string>;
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
    return jsonResponse({ outcome, correctAnswer: question.answer, steps: question.steps, duplicate: false });
  } finally {
    db.close();
  }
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

      const isPractice = (url.pathname === '/api/practice/next' && request.method === 'GET') ||
        (url.pathname === '/api/practice/answer' && request.method === 'POST');
      if (isPractice) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        if (url.pathname === '/api/practice/next') return handleNext(uid, env, url);
        return handleAnswer(uid, request, env);
      }
      return jsonResponse({ error: 'Not found.' }, 404);
    },
  };
}

export default createWorker();
