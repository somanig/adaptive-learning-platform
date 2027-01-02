import { decodeProtectedHeader, importX509, jwtVerify } from 'jose';
import type { Client } from '@libsql/client/web';
import type { Env } from './env';
import { getDb } from './db';
import { chooseAdaptiveNext } from './adaptivePractice';
import type { AdaptivePick } from './adaptiveNext';
import { savePick } from './practicePicks';
import { handleGuardianRoute, hasActiveConsent } from './guardian';
import {
  decideEnrollment, handleEnrollment, listEnrollmentRequests, validId,
} from './enrollment';
import { listAccounts, updateAccount } from './accounts';
import { listAudit } from './audit';
import {
  editQuestion, evaluateTopicReleaseGate, getReviewPage, getReviewQueue, getReviewerQueueStatus,
  listTopicReleaseGates, releaseSingleTopic, releaseTopics, REVIEW_DIMENSIONS,
  saveQuestionSignoff, saveReviewDecision, signOffPassingQuestions, withdrawSingleTopic,
  withdrawTopics, type ReviewDimension,
} from './reviewRelease';
import {
  listReportedGeneratedItems, listServedGeneratedItems, parseReviewLimit,
} from './generatedReview';
import { computeDailyStreak } from './pointsStreak';
import { ensureWallet } from './points';
import { handleWorldRoute } from './world';
import { canTeach, isStudent } from './access';
import { handleClassRoute } from './classes';
import { handleReferralRoute, promoteReferrals } from './referrals';
import { claimRosterEntry, importClassList, readRoster } from './classImport';
import { handleSchoolRoute } from './schools';
import { getStudentProgress } from './progress';
import { getStudentNextSteps } from './nextSteps';
import { handlePracticeResumeRoute } from './resume';
import { handleStartingCheckRoute } from './startingCheckRoute';
import { readDonationConfig, handleDonationAdminRoute, handleDonationRoute, isDonationPath } from './donationRoutes';
import { handlePracticeAnswer } from './practiceAnswer';
import { handleHelpRoute } from './helpRoute';
import { handleReviewDoubtRoute, handleStudentDoubtRequest } from './doubts';
import { weeklyUsageReport } from './usage';
import { buildLeaderboard, setGuardianShare, setNickname } from './leaderboard';
import { cancelFriendRequest, listFriends, respondToFriendRequest, sendFriendRequest } from './friends';
import { buildStudyPlan, PLAN_LENGTHS, planOffer, savePlan, type FocusKind } from './studyPlan';
import { handleTutorRoute } from './tutorRoute';
import { readStartingMethod } from './startingCheck';
import { readWorkedExample, validTopic } from './workedExamples';
import { generateQuestion } from '../shared/questionGenerator';
import { readQuestionDiagram } from '../shared/questionDiagram';
import type { Question, CurriculumRow } from '../shared/questionGenerator';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

type Verify = (token: string, project: string) => Promise<string>;
type Db = Pick<Client, 'execute' | 'batch' | 'close'>;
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

async function authenticatedToken(request: Request, env: Env, verify: Verify): Promise<{ uid: string; token: string } | null> {
  if (!env.FIREBASE_PROJECT_ID) return null;
  const match = request.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/);
  const token = match?.[1];
  if (!token) return null;
  try {
    const uid = await verify(token, env.FIREBASE_PROJECT_ID);
    return { uid, token };
  } catch {
    return null;
  }
}

async function authenticatedUid(request: Request, env: Env, verify: Verify): Promise<string | null> {
  return (await authenticatedToken(request, env, verify))?.uid ?? null;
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
      if (result.rows.length) {
        await db.execute({
          sql: 'INSERT INTO learner_login_activity (id, learner_id) VALUES (?, ?)',
          args: [crypto.randomUUID(), uid],
        });
      }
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
    await db.execute({
      sql: 'INSERT INTO learner_login_activity (id, learner_id) VALUES (?, ?)',
      args: [crypto.randomUUID(), uid],
    });
    return jsonResponse({ profile });
  } finally {
    db.close();
  }
}

async function handleNext(uid: string, env: Env, url: URL): Promise<Response> {
  // adaptive=1 asks the engine to choose the objective from the saved profile, so
  // the client sends no curriculum id and cannot steer the choice.
  const adaptive = url.searchParams.get('adaptive') === '1';
  const requestedCurriculumId = url.searchParams.get('curriculumId');
  if (!adaptive && !requestedCurriculumId) return jsonResponse({ error: 'curriculumId is required.' }, 400);
  const requestedMethod = url.searchParams.get('method');
  const allowedMethods = new Set(['visual', 'guided', 'independent', 'error-detective', 'puzzle', 'real-world', 'two-ways', 'mastery']);
  if (requestedMethod !== null && !allowedMethods.has(requestedMethod)) {
    return jsonResponse({ error: 'Unknown practice method.' }, 400);
  }
  const db = getDb(env);
  if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
  try {
    const profileResult = await db.execute({
      sql: 'SELECT persona, primary_level, maths_pathway FROM medhora_profiles WHERE uid = ?',
      args: [uid],
    });
    if (!profileResult.rows.length) return jsonResponse({ error: 'Complete your MEDHORA profile before practising.' }, 409);
    const profile = profileResult.rows[0]!;
    if (String(profile.persona) !== 'student') {
      return jsonResponse({ error: 'A student profile is required to start practice.' }, 403);
    }
    if (String(profile.persona) === 'student' && !(await hasActiveConsent(db, uid))) {
      return jsonResponse({ error: 'Guardian consent is required before practising.', code: 'CONSENT_REQUIRED' }, 403);
    }
    let curriculumId = requestedCurriculumId;
    let adaptivePick: AdaptivePick | null = null;
    if (adaptive) {
      const level = Number(profile.primary_level);
      const pathway = level >= 5 ? String(profile.maths_pathway ?? 'standard') : 'common';
      const outcome = await chooseAdaptiveNext(db, uid, level, pathway, new Date().toISOString());
      if (outcome.kind === 'no-curriculum') {
        return jsonResponse({ error: 'No curriculum is loaded for your level yet.' }, 404);
      }
      adaptivePick = outcome.pick;
      curriculumId = outcome.pick.curriculumId;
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
    const generated = generateQuestion(curriculumRow);
    if (!generated) return jsonResponse({ error: 'No question template for this topic yet.' }, 404);
    const question: Question = { ...generated, diagram: readQuestionDiagram(generated.diagram) ?? undefined };
    // A new student starts at the method their starting check placed (TASK-057);
    // an explicit choice from the child always wins.
    const method = requestedMethod ?? await readStartingMethod(db, uid, String(curriculumRow.id)) ?? 'independent';
    const attemptId = crypto.randomUUID();
    const questionWithMethod = { ...question, practiceMethod: method };
    await db.execute({
      sql: `INSERT INTO practice_questions (attempt_id, uid, curriculum_id, question_json)
            VALUES (?, ?, ?, ?)`,
      args: [attemptId, uid, String(curriculumRow.id), JSON.stringify(questionWithMethod)],
    });
    if (adaptivePick) await savePick(db, uid, adaptivePick);
    return jsonResponse({
      attemptId,
      curriculumTitle: curriculumRow.topic,
      curriculumId: curriculumRow.id,
      practiceMethod: method,
      question,
      ...(adaptivePick
        ? {
            adaptive: {
              ruleId: adaptivePick.ruleId,
              reason: adaptivePick.reason,
              objective: {
                curriculumId: adaptivePick.curriculumId,
                code: adaptivePick.code,
                title: adaptivePick.title,
                topic: adaptivePick.topic,
                masteryLabel: adaptivePick.masteryLabel,
              },
            },
          }
        : {}),
    });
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

/** A study circle is created by an approved teacher or an administrator. */
export async function canCreateStudyCircle(db: Db, uid: string): Promise<boolean> {
  return canTeach(db, uid);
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
      json_extract(p.question_json, '$.practiceMethod') AS practiceMethod,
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
  const wallet = await ensureWallet(db, uid);
  const count = (counts.rows[0] ?? {}) as Record<string, unknown>;
  const active = (activity.rows[0] ?? {}) as Record<string, unknown>;
  return {
    attempts: numberValue(count.attempts),
    correct: numberValue(count.correct),
    incorrect: numberValue(count.incorrect),
    topicsPractised: numberValue(count.topics),
    activityDaysLast7: numberValue(active.activityDays),
    lastActive: nullableString(active.lastActive),
    points: wallet.balance,
    streakDays: computeDailyStreak(attemptRows),
    activityDatesLast7: activityDates.rows.map((row) => String(row.day)),
    recentAttempts: recent.rows.map((row) => ({
      attemptId: String(row.attemptId),
      curriculumId: String(row.curriculumId),
      topic: String(row.topic),
      outcome: String(row.outcome),
      practiceMethod: row.practiceMethod === null || row.practiceMethod === undefined ? null : String(row.practiceMethod),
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

async function requireAdmin(db: Db, uid: string): Promise<boolean> {
  return (await getEnabledRole(db, uid)) === 'admin';
}

const contentIdPattern = /^[A-Za-z0-9_-]{1,128}$/;
const isReviewerRole = (role: string | null): boolean => role === 'reviewer' || role === 'admin';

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

      const helpResponse = handleHelpRoute(request, url, env);
      if (helpResponse) return helpResponse;

      const isProfile = url.pathname === '/api/me/profile' && (request.method === 'GET' || request.method === 'PUT');
      if (isProfile) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        return handleProfile(uid, request, env);
      }

      const isWorkedExample = url.pathname === '/api/me/worked-example' && request.method === 'GET';
      if (isWorkedExample) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const topic = validTopic(url.searchParams.get('topic'));
        if (!topic) return jsonResponse({ error: 'Choose a topic to see its worked example.' }, 400);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          const profile = await db.execute({
            sql: 'SELECT persona, primary_level, maths_pathway FROM medhora_profiles WHERE uid = ?',
            args: [uid],
          });
          const row = profile.rows[0];
          if (!row || String(row.persona) !== 'student') {
            return jsonResponse({ error: 'A student profile is required to see a worked example.' }, 403);
          }
          // Level and pathway come from the saved profile, never from the client.
          const level = Number(row.primary_level);
          const pathway = level >= 5 ? String(row.maths_pathway ?? 'standard') : 'common';
          const result = await readWorkedExample(db, topic, level, pathway);
          if (result.kind === 'unknown-topic') return jsonResponse({ error: 'That topic is outside your saved level and pathway.' }, 403);
          if (result.kind === 'missing') return jsonResponse({ error: 'No worked example for this topic yet.' }, 404);
          return jsonResponse(result.example);
        } finally {
          db.close();
        }
      }

      const isCurriculum = url.pathname === '/api/me/curriculum' && request.method === 'GET';
      if (isCurriculum) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          const profile = await db.execute({
            sql: 'SELECT persona, primary_level, maths_pathway FROM medhora_profiles WHERE uid = ?',
            args: [uid],
          });
          const row = profile.rows[0];
          if (!row || String(row.persona) !== 'student') {
            return jsonResponse({ error: 'A student profile is required to view this curriculum.' }, 403);
          }
          const level = Number(row.primary_level);
          const pathway = level >= 5 ? String(row.maths_pathway ?? 'standard') : 'common';
          const result = await db.execute({
            sql: `SELECT id, subject, level, pathway, content_strand, sub_strand, topic,
                    objective_code, objective_text, notes
             FROM curriculum
             WHERE level = ? AND pathway = ? AND is_active = 1
             ORDER BY content_strand, topic, objective_code`,
            args: [level, pathway],
          });
          const rows = result.rows.map((item) => ({
            id: String(item.id),
            subject: String(item.subject),
            level: Number(item.level),
            pathway: String(item.pathway),
            content_strand: String(item.content_strand),
            sub_strand: item.sub_strand === null ? null : String(item.sub_strand),
            topic: String(item.topic),
            objective_code: item.objective_code === null ? null : String(item.objective_code),
            objective_text: String(item.objective_text),
            notes: item.notes === null ? null : String(item.notes),
          }));
          return jsonResponse({ rows });
        } finally {
          db.close();
        }
      }

      const isProgressRead = url.pathname === '/api/me/progress' && request.method === 'GET';
      if (isProgressRead) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          const profile = await db.execute({
            sql: 'SELECT persona FROM medhora_profiles WHERE uid = ?',
            args: [uid],
          });
          const row = profile.rows[0];
          if (!row || String(row.persona) !== 'student') {
            return jsonResponse({ error: 'A student profile is required to view progress.' }, 403);
          }
          return jsonResponse(await getStudentProgress(db, uid, new Date().toISOString()));
        } finally {
          db.close();
        }
      }

      const isSummary = url.pathname === '/api/me/summary' && request.method === 'GET';
      const isAdmin = url.pathname.startsWith('/api/admin/');
      if (isSummary || isAdmin) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          if (isSummary) {
            const profile = await db.execute({ sql: 'SELECT persona FROM medhora_profiles WHERE uid = ?', args: [uid] });
            const row = profile.rows[0];
            if (!row || String(row.persona) !== 'student') {
              return jsonResponse({ error: 'A student profile is required to view this summary.' }, 403);
            }
            return jsonResponse(await getStudentSummary(db, uid));
          }
          if (!(await requireAdmin(db, uid))) return jsonResponse({ error: 'Administrator access required.' }, 403);
          const donationAdmin = await handleDonationAdminRoute(db, uid, url, request, readDonationConfig(env));
          if (donationAdmin) return donationAdmin;
          if (url.pathname === '/api/admin/usage' && request.method === 'GET') {
            return jsonResponse(await weeklyUsageReport(db, new Date()));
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
          const questionEdit = url.pathname.match(/^\/api\/admin\/questions\/([^/]+)$/);
          if (questionEdit && request.method === 'PATCH') {
            let questionId: string;
            try { questionId = decodeURIComponent(questionEdit[1]!); } catch { return jsonResponse({ error: 'Invalid question ID.' }, 400); }
            const body = await readJsonObject(request);
            if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
            const result = await editQuestion(db, {
              questionId,
              actorUid: uid,
              stem: body.stem ?? body.prompt ?? body.stemText ?? body.questionText,
              options: body.options ?? body.optionLabels ?? body.labels ?? body.optionsPublic,
              correctAnswer: body.correctAnswer ?? body.correctOption ?? body.answer ?? body.canonicalAnswer,
              hint: body.hint ?? body.hintText ?? body.hints ?? body.hintLadder,
            });
            if (!result.ok) return jsonResponse({ error: result.error ?? 'Question could not be saved.' }, result.status);
            return jsonResponse({ updated: true, questionId: result.questionId, topicId: result.topicId, reviewPass: result.reviewPass, released: result.released });
          }
          if (questionEdit && request.method === 'GET') {
            let questionId: string;
            try { questionId = decodeURIComponent(questionEdit[1]!); } catch { return jsonResponse({ error: 'Invalid question ID.' }, 400); }
            const row = await db.execute({ sql: 'SELECT id,topic_id,public_json,private_json,review_json,content_review_pass FROM questions WHERE id=?', args: [questionId] });
            const r = row.rows[0] as Record<string, unknown> | undefined;
            if (!r) return jsonResponse({ error: 'Question not found.' }, 404);
            return jsonResponse({
              id: r.id,
              topicId: r.topic_id,
              public: JSON.parse(String(r.public_json)),
              private: JSON.parse(String(r.private_json)),
              review: JSON.parse(String(r.review_json)),
              reviewPass: r.content_review_pass,
            });
          }
          const accountsList = url.pathname === '/api/admin/accounts' || url.pathname === '/api/admin/users';
          if (accountsList && request.method === 'GET') {
            return jsonResponse({ accounts: await listAccounts(db) });
          }
          if (url.pathname === '/api/admin/audit' && request.method === 'GET') {
            const kind = url.searchParams.get('kind') ?? undefined;
            const actor = url.searchParams.get('actor') ?? undefined;
            const target = url.searchParams.get('target') ?? undefined;
            const from = url.searchParams.get('from') ?? undefined;
            const to = url.searchParams.get('to') ?? undefined;
            const limitRaw = url.searchParams.get('limit');
            if (kind && !['account', 'review', 'enrollment'].includes(kind)) {
              return jsonResponse({ error: 'kind must be account, review or enrollment.' }, 400);
            }
            let limit: number | undefined;
            if (limitRaw !== null && limitRaw !== '') {
              if (!/^-?\d+$/.test(limitRaw)) return jsonResponse({ error: 'limit must be a whole number.' }, 400);
              limit = Number(limitRaw);
              if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
                return jsonResponse({ error: 'limit must be between 1 and 200.' }, 400);
              }
            }
            const isValidDate = (value: string | undefined) => {
              if (!value) return true;
              const time = Date.parse(value.length === 10 ? value + 'T00:00:00.000Z' : value);
              return Number.isFinite(time);
            };
            if (!isValidDate(from) || !isValidDate(to)) {
              return jsonResponse({ error: 'from and to must be valid dates.' }, 400);
            }
            const entries = await listAudit(db, { kind, actor, target, from, to, limit });
            return jsonResponse({ entries, rows: entries, audit: entries, items: entries });
          }

          const accountUpdate = url.pathname.match(/^\/api\/admin\/(accounts|users)\/([^/]+)$/);
          if (accountUpdate && request.method === 'PATCH') {
            let targetUid: string;
            try { targetUid = decodeURIComponent(accountUpdate[2]!); } catch { return jsonResponse({ error: 'Invalid account ID.' }, 400); }
            const body = await readJsonObject(request);
            if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
            const role = body.role;
            const enabled = body.enabled;
            if (role !== undefined && (typeof role !== 'string' || !['student', 'guardian', 'teacher', 'admin'].includes(role))) {
              return jsonResponse({ error: 'Role must be student, guardian, teacher or admin.' }, 400);
            }
            if (enabled !== undefined && typeof enabled !== 'boolean' && enabled !== 0 && enabled !== 1) {
              return jsonResponse({ error: 'Enabled must be true or false.' }, 400);
            }
            const result = await updateAccount(db, {
              targetUid,
              actorUid: uid,
              ...(typeof role === 'string' ? { role } : {}),
              ...(enabled !== undefined ? { enabled: enabled === true || enabled === 1 } : {}),
            });
            if (!result.ok) return jsonResponse({ error: result.error ?? 'Account could not be updated.' }, result.status);
            return jsonResponse({ updated: result.updated, account: { uid: result.uid, role: result.role, enabled: result.enabled } });
          }
          if (url.pathname === '/api/admin/referrals/promote' && request.method === 'POST') {
            return promoteReferrals(db);
          }
          const schoolAdmin = await handleSchoolRoute(db, uid, url, request);
          if (schoolAdmin) return schoolAdmin;
          return jsonResponse({ error: 'Not found.' }, 404);
        } finally {
          db.close();
        }
      }

      if (url.pathname === '/api/enrollment' && (request.method === 'GET' || request.method === 'POST')) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const identity = await authenticatedToken(request, env, verify);
        if (!identity) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          const result = await handleEnrollment(db, identity.uid, identity.token, request.method);
          return jsonResponse(result.body, result.status);
        } finally {
          db.close();
        }
      }

      if (url.pathname === '/api/me' && request.method === 'GET') {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          const account = await db.execute({
            sql: `SELECT CASE WHEN t.uid IS NOT NULL AND u.role <> 'admin' THEN 'teacher' ELSE u.role END AS role,
              u.enabled AS enabled
              FROM users u
              LEFT JOIN teacher_accounts t ON t.uid = u.uid AND t.revoked_at IS NULL
              WHERE u.uid = ?`,
            args: [uid],
          });
          const row = account.rows[0] as { role?: unknown; enabled?: unknown } | undefined;
          if (!row) return jsonResponse({ error: 'This account has not been enrolled.' }, 403);
          if (Number(row.enabled) !== 1) return jsonResponse({ error: 'This account is disabled.' }, 403);
          return jsonResponse({ uid, role: String(row.role) });
        } finally {
          db.close();
        }
      }

      const enrollmentDecision = url.pathname.match(/^\/api\/enrollments\/([A-Za-z0-9_-]+)$/);
      if ((url.pathname === '/api/enrollments' && request.method === 'GET') ||
          (enrollmentDecision && request.method === 'POST')) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          if (!(await requireAdmin(db, uid))) return jsonResponse({ error: 'Administrator access required.' }, 403);
          if (url.pathname === '/api/enrollments') {
            const result = await listEnrollmentRequests(db);
            return jsonResponse(result.body, result.status);
          }
          const targetUid = validId(enrollmentDecision?.[1]);
          if (!targetUid) return jsonResponse({ error: 'Invalid identifier.' }, 400);
          const body = await readJsonObject(request);
          if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
          const result = await decideEnrollment(db, targetUid, body, uid);
          return jsonResponse(result.body, result.status);
        } finally {
          db.close();
        }
      }

      const isContentReviewRoute = url.pathname === '/api/release-gates' ||
        url.pathname === '/api/release-batch' || url.pathname === '/api/withdraw-batch' ||
        url.pathname === '/api/review-reports' || url.pathname === '/api/review-samples' ||
        url.pathname === '/api/review-doubts' || url.pathname.startsWith('/api/review-doubts/') ||
        /^\/api\/(review-queue|review|signoff-queue|signoff|signoff-batch|release-gate|release|withdraw)\//.test(url.pathname);
      if (isContentReviewRoute) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          const role = await getEnabledRole(db, uid);
          if (!role) return jsonResponse({ error: 'This account has not been enrolled.' }, 403);
          const reviewerOnly = url.pathname === '/api/release-gates' ||
            url.pathname === '/api/review-reports' || url.pathname === '/api/review-samples' ||
            url.pathname === '/api/review-doubts' || url.pathname.startsWith('/api/review-doubts/') ||
            /^\/api\/(review-queue|review|signoff-queue|signoff|signoff-batch|release-gate)\//.test(url.pathname);
          if (reviewerOnly && !isReviewerRole(role)) {
            return jsonResponse({ error: 'Reviewer access required.' }, 403);
          }
          if (!reviewerOnly && role !== 'admin') {
            return jsonResponse({ error: 'Administrator access required.' }, 403);
          }

          if (url.pathname === '/api/review-doubts' || url.pathname.startsWith('/api/review-doubts/')) {
            return await handleReviewDoubtRoute(db, uid, role, url, request);
          }

          if (url.pathname === '/api/review-reports' && request.method === 'GET') {
            const limit = parseReviewLimit(url.searchParams.get('limit'));
            if (limit === null) return jsonResponse({ error: 'Invalid limit.' }, 400);
            return jsonResponse({ reports: await listReportedGeneratedItems(db, limit) });
          }

          if (url.pathname === '/api/review-samples' && request.method === 'GET') {
            const limit = parseReviewLimit(url.searchParams.get('limit'));
            if (limit === null) return jsonResponse({ error: 'Invalid limit.' }, 400);
            return jsonResponse({ samples: await listServedGeneratedItems(db, limit) });
          }

          const reviewQueue = url.pathname.match(/^\/api\/review-queue\/([A-Za-z0-9_-]+)$/);
          if (reviewQueue && request.method === 'GET') {
            const topic = validId(reviewQueue[1]);
            if (!topic) return jsonResponse({ error: 'Invalid identifier.' }, 400);
            const dimension = url.searchParams.get('dimension') ?? '';
            if (!REVIEW_DIMENSIONS.includes(dimension as ReviewDimension)) {
              return jsonResponse({ error: 'Invalid review area.' }, 400);
            }
            return jsonResponse(await getReviewerQueueStatus(db, topic, dimension as ReviewDimension, uid));
          }

          const reviewPage = url.pathname.match(/^\/api\/review\/([A-Za-z0-9_-]+)$/);
          if (reviewPage && request.method === 'GET') {
            const topic = validId(reviewPage[1]);
            if (!topic) return jsonResponse({ error: 'Invalid identifier.' }, 400);
            const ordinal = Number(url.searchParams.get('ordinal') ?? 0);
            if (!Number.isSafeInteger(ordinal) || ordinal < 0) return jsonResponse({ error: 'Invalid ordinal.' }, 400);
            const page = await getReviewPage(db, topic, ordinal);
            return page ? jsonResponse(page) : jsonResponse({ error: 'Question not found.' }, 404);
          }

          const reviewSave = url.pathname.match(/^\/api\/review\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)$/);
          if (reviewSave && request.method === 'POST') {
            const topic = validId(reviewSave[1]);
            const questionId = validId(reviewSave[2]);
            if (!topic || !questionId) return jsonResponse({ error: 'Invalid identifier.' }, 400);
            const body = await readJsonObject(request);
            if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
            if (!REVIEW_DIMENSIONS.includes(String(body.dimension) as ReviewDimension) ||
                !['approve', 'changes_requested'].includes(String(body.decision)) ||
                typeof body.note !== 'string' || body.note.length > 1000 ||
                (body.decision === 'changes_requested' && !body.note.trim()) ||
                typeof body.digest !== 'string') {
              return jsonResponse({ error: 'Invalid review.' }, 400);
            }
            const result = await saveReviewDecision(db, {
              topicId: topic, questionId, dimension: String(body.dimension), decision: String(body.decision),
              note: body.note, digest: body.digest, reviewerUid: uid,
            });
            if (!result.ok) return jsonResponse({ error: result.error ?? 'Review failed.' }, result.status);
            return jsonResponse({ saved: true });
          }

          const signoffQueue = url.pathname.match(/^\/api\/signoff-queue\/([A-Za-z0-9_-]+)$/);
          if (signoffQueue && request.method === 'GET') {
            const topic = validId(signoffQueue[1]);
            if (!topic) return jsonResponse({ error: 'Invalid identifier.' }, 400);
            const queue = await getReviewQueue(db, topic);
            return queue ? jsonResponse(queue) : jsonResponse({ error: 'Topic not found.' }, 404);
          }

          const signoffSave = url.pathname.match(/^\/api\/signoff\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)$/);
          if (signoffSave && request.method === 'POST') {
            const topic = validId(signoffSave[1]);
            const questionId = validId(signoffSave[2]);
            if (!topic || !questionId) return jsonResponse({ error: 'Invalid identifier.' }, 400);
            const body = await readJsonObject(request);
            if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
            if (typeof body.decision !== 'string' || typeof body.comment !== 'string') {
              return jsonResponse({ error: 'A decision and a short comment are required.' }, 400);
            }
            if (body.expectedContentHash !== undefined &&
                (typeof body.expectedContentHash !== 'string' || body.expectedContentHash.length > 128)) {
              return jsonResponse({ error: 'Invalid content hash.' }, 400);
            }
            const result = await saveQuestionSignoff(db, {
              topicId: topic, questionId, reviewerUid: uid, decision: body.decision, comment: body.comment,
              ...(typeof body.expectedContentHash === 'string' ? { expectedContentHash: body.expectedContentHash } : {}),
            });
            if (!result.ok) return jsonResponse({ error: result.error ?? 'Sign-off failed.' }, result.status);
            return jsonResponse({ saved: true, signoff: result.signoff, contentHash: result.contentHash, reviewPass: result.reviewPass });
          }

          const signoffBatch = url.pathname.match(/^\/api\/signoff-batch\/([A-Za-z0-9_-]+)$/);
          if (signoffBatch && request.method === 'POST') {
            const topic = validId(signoffBatch[1]);
            if (!topic) return jsonResponse({ error: 'Invalid identifier.' }, 400);
            const body = await readJsonObject(request);
            if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
            if (typeof body.comment !== 'string') return jsonResponse({ error: 'A short comment is required.' }, 400);
            const result = await signOffPassingQuestions(db, { topicId: topic, reviewerUid: uid, comment: body.comment });
            if (!result.ok) return jsonResponse({ error: result.error ?? 'Batch sign-off failed.' }, result.status);
            return jsonResponse({ approved: result.approved, skipped: result.skipped });
          }

          const releaseGate = url.pathname.match(/^\/api\/release-gate\/([A-Za-z0-9_-]+)$/);
          if (releaseGate && request.method === 'GET') {
            const topic = validId(releaseGate[1]);
            if (!topic) return jsonResponse({ error: 'Invalid identifier.' }, 400);
            const gate = await evaluateTopicReleaseGate(db, topic);
            return gate.topicExists ? jsonResponse(gate) : jsonResponse({ error: 'Topic not found.' }, 404);
          }

          if (url.pathname === '/api/release-gates' && request.method === 'GET') {
            return jsonResponse({ topics: await listTopicReleaseGates(db) });
          }

          if (url.pathname === '/api/release-batch' && request.method === 'POST') {
            const body = await readJsonObject(request);
            if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
            const raw = Array.isArray(body.topicIds) ? body.topicIds : typeof body.topicId === 'string' ? [body.topicId] : [];
            if (!raw.length || raw.length > 50 || !raw.every((id) => typeof id === 'string' && contentIdPattern.test(id))) {
              return jsonResponse({ error: 'Invalid topic list.' }, 400);
            }
            const result = await releaseTopics(db, raw as string[], uid);
            if (!result.ok) {
              return jsonResponse({ released: false, refused: result.refused,
                error: result.error ?? 'One or more topics failed the release gate.' }, 409);
            }
            return jsonResponse({ released: true, batchId: result.batchId, releasedTopics: result.released });
          }

          if (url.pathname === '/api/withdraw-batch' && request.method === 'POST') {
            const body = await readJsonObject(request);
            if (!body) return jsonResponse({ error: 'Invalid request body.' }, 400);
            const raw = Array.isArray(body.topicIds) ? body.topicIds : typeof body.topicId === 'string' ? [body.topicId] : [];
            if (!raw.length || raw.length > 50 || !raw.every((id) => typeof id === 'string' && contentIdPattern.test(id))) {
              return jsonResponse({ error: 'Invalid topic list.' }, 400);
            }
            if (typeof body.note !== 'string') return jsonResponse({ error: 'A reason is required.' }, 400);
            const result = await withdrawTopics(db, raw as string[], uid, body.note);
            if (!result.ok) {
              return jsonResponse({ withdrawn: false, refused: result.refused,
                error: result.error ?? 'One or more topics could not be withdrawn.' }, 409);
            }
            return jsonResponse({ withdrawn: true, batchId: result.batchId, withdrawnTopics: result.withdrawn });
          }

          const publish = url.pathname.match(/^\/api\/(release|withdraw)\/([A-Za-z0-9_-]+)$/);
          if (publish && request.method === 'POST') {
            const topic = validId(publish[2]);
            if (!topic) return jsonResponse({ error: 'Invalid identifier.' }, 400);
            const body = await readJsonObject(request);
            if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
            if (publish[1] === 'withdraw') {
              if (typeof body.note !== 'string' || !body.note.trim() || body.note.length > 1000) {
                return jsonResponse({ error: 'A reason is required.' }, 400);
              }
              const result = await withdrawSingleTopic(db, topic, body.note, uid);
              return jsonResponse({ withdrawn: true }, result.status);
            }
            if (typeof body.digest !== 'string') return jsonResponse({ error: 'A digest is required.' }, 400);
            const result = await releaseSingleTopic(db, topic, body.digest, uid);
            if (!result.ok) return jsonResponse({ error: result.error ?? 'Release failed.' }, result.status);
            return jsonResponse({ released: true });
          }

          return jsonResponse({ error: 'Not found.' }, 404);
        } finally {
          db.close();
        }
      }

      const isPracticeResume = url.pathname === '/api/me/practice-resume' &&
        (request.method === 'GET' || request.method === 'PUT' || request.method === 'POST' || request.method === 'DELETE');
      const isStartingCheck = url.pathname === '/api/me/starting-check' &&
        (request.method === 'GET' || request.method === 'POST');
      if (isPracticeResume || isStartingCheck) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          const res = isPracticeResume
            ? await handlePracticeResumeRoute(db, uid, request)
            : await handleStartingCheckRoute(db, uid, request);
          if (res) return res;
        } finally {
          db.close();
        }
      }

      const isDoubtRoute = url.pathname === '/api/me/doubts' &&
        (request.method === 'GET' || request.method === 'POST');
      if (isDoubtRoute) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        return await handleStudentDoubtRequest(uid, request, env);
      }

      const isNextStepsRead = url.pathname === '/api/me/next-steps' && request.method === 'GET';
      if (isNextStepsRead) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          const profile = await db.execute({
            sql: 'SELECT persona, primary_level, maths_pathway FROM medhora_profiles WHERE uid = ?',
            args: [uid],
          });
          const row = profile.rows[0];
          if (!row || String(row.persona) !== 'student') {
            return jsonResponse({ error: 'A student profile is required to see what to do next.' }, 403);
          }
          const level = Number(row.primary_level);
          const pathway = level >= 5 ? String(row.maths_pathway ?? 'standard') : 'common';
          return jsonResponse(await getStudentNextSteps(db, uid, level, pathway));
        } finally {
          db.close();
        }
      }

      const isStudyPlan = url.pathname === '/api/study-plan';
      if (isStudyPlan) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          const profile = await db.execute({ sql: 'SELECT persona FROM medhora_profiles WHERE uid = ?', args: [uid] });
          const row = profile.rows[0];
          if (!row || String(row.persona) !== 'student') {
            return jsonResponse({ error: 'A student profile is required to build a study plan.' }, 403);
          }
          if (request.method === 'GET') {
            const offer = await planOffer(db, uid);
            return 'error' in offer ? jsonResponse({ error: offer.error }, 400) : jsonResponse(offer);
          }
          if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405);
          let body: Record<string, unknown>;
          try { body = await request.json() as Record<string, unknown>; } catch { return jsonResponse({ error: 'Invalid JSON body.' }, 400); }
          const kind = body.kind;
          if (kind !== 'subject' && kind !== 'topic') return jsonResponse({ error: 'Pick a subject or a topic.' }, 400);
          const focusId = typeof body.id === 'string' ? body.id.trim() : '';
          if (!focusId) return jsonResponse({ error: 'Pick a subject or a topic.' }, 400);
          const offer = await planOffer(db, uid);
          if ('error' in offer) return jsonResponse({ error: offer.error }, 400);
          const known = offer.focuses.some((entry) => entry.kind === kind && entry.id === focusId);
          if (!known) return jsonResponse({ error: 'That focus is not available at this level.' }, 400);
          const requested = body.length === undefined ? undefined : Number(body.length);
          if (requested !== undefined && !PLAN_LENGTHS.includes(requested as 3 | 5)) {
            return jsonResponse({ error: 'A plan is 3 or 5 steps.' }, 400);
          }
          const built = await buildStudyPlan(db, uid, { kind: kind as FocusKind, id: focusId }, new Date(), requested);
          if ('error' in built) return jsonResponse({ error: built.error }, 400);
          await savePlan(db, uid, built);
          return jsonResponse({ plan: built });
        } finally {
          db.close();
        }
      }

      const isLeaderboard = url.pathname === '/api/leaderboard' || url.pathname === '/api/leaderboard/nickname';
      if (isLeaderboard) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          const profile = await db.execute({ sql: 'SELECT persona FROM medhora_profiles WHERE uid = ?', args: [uid] });
          const row = profile.rows[0];
          if (!row || String(row.persona) !== 'student') {
            return jsonResponse({ error: 'A student profile is required for the class leaderboard.' }, 403);
          }
          // The board shows other children's nicknames, so it follows the same rule as
          // practice and doubts: no active consent, no reading it either.
          if (!(await hasActiveConsent(db, uid))) {
            return jsonResponse({
              error: 'Practice is paused, so the class board is hidden until a grown-up turns practice back on.',
              code: 'CONSENT_REQUIRED',
            }, 403);
          }
          if (url.pathname === '/api/leaderboard') {
            if (request.method !== 'GET') return jsonResponse({ error: 'Method not allowed.' }, 405);
            return jsonResponse(await buildLeaderboard(db, uid));
          }
          if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405);
          let body: Record<string, unknown>;
          try { body = await request.json() as Record<string, unknown>; } catch { return jsonResponse({ error: 'Invalid JSON body.' }, 400); }
          const saved = await setNickname(db, uid, body.nickname);
          if ('error' in saved) return jsonResponse({ error: saved.error }, 400);
          return jsonResponse({ ...await buildLeaderboard(db, uid), nickname: saved.nickname });
        } finally {
          db.close();
        }
      }

      const isFriends = url.pathname === '/api/friends' || url.pathname.startsWith('/api/friends/');
      if (isFriends) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          const profile = await db.execute({ sql: 'SELECT persona FROM medhora_profiles WHERE uid = ?', args: [uid] });
          const row = profile.rows[0];
          if (!row || String(row.persona) !== 'student') {
            return jsonResponse({ error: 'A student profile is required for class friends.' }, 403);
          }
          if (url.pathname === '/api/friends') {
            if (request.method !== 'GET') return jsonResponse({ error: 'Method not allowed.' }, 405);
            return jsonResponse(await listFriends(db, uid));
          }
          if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405);
          let body: Record<string, unknown>;
          try { body = await request.json() as Record<string, unknown>; } catch { return jsonResponse({ error: 'Invalid JSON body.' }, 400); }
          if (url.pathname === '/api/friends/request') {
            const toUid = typeof body.toUid === 'string' ? body.toUid.trim() : '';
            const sent = await sendFriendRequest(db, uid, toUid);
            if ('error' in sent) return jsonResponse({ error: sent.error }, 400);
            return jsonResponse({ ...sent, view: await listFriends(db, uid) });
          }
          if (url.pathname === '/api/friends/respond') {
            const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';
            if (!requestId) return jsonResponse({ error: 'A request is required.' }, 400);
            const answered = await respondToFriendRequest(db, uid, requestId, body.accept === true);
            if ('error' in answered) return jsonResponse({ error: answered.error }, 400);
            return jsonResponse({ ok: true, view: await listFriends(db, uid) });
          }
          if (url.pathname === '/api/friends/cancel') {
            const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';
            if (!requestId) return jsonResponse({ error: 'A request is required.' }, 400);
            const cancelled = await cancelFriendRequest(db, uid, requestId);
            if ('error' in cancelled) return jsonResponse({ error: cancelled.error }, 400);
            return jsonResponse({ ok: true, view: await listFriends(db, uid) });
          }
          return jsonResponse({ error: 'Not found.' }, 404);
        } finally {
          db.close();
        }
      }

      const isDonation = isDonationPath(url.pathname);
      if (isDonation) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          return await handleDonationRoute(db, uid, url, request, readDonationConfig(env));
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
          if (url.pathname === '/api/guardian/leaderboard') {
            if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405);
            let body: Record<string, unknown>;
            try { body = await request.json() as Record<string, unknown>; } catch { return jsonResponse({ error: 'Invalid JSON body.' }, 400); }
            const learnerId = typeof body.learnerId === 'string' ? body.learnerId.trim() : '';
            if (!learnerId) return jsonResponse({ error: 'A learner is required.' }, 400);
            const outcome = await setGuardianShare(db, uid, learnerId, body.share === true);
            return 'error' in outcome ? jsonResponse({ error: outcome.error }, 403) : jsonResponse({ ok: true });
          }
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
        return handlePracticeAnswer(uid, request, env);
      }

      const isTutor = url.pathname === '/api/tutor/status' || url.pathname === '/api/tutor/ask';
      if (isTutor) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          return await handleTutorRoute(db, uid, url, request) ?? jsonResponse({ error: 'Not found.' }, 404);
        } finally {
          db.close();
        }
      }

      if (url.pathname === '/api/classes' || url.pathname.startsWith('/api/classes/')) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          return await handleClassRoute(db, uid, url, request) ?? jsonResponse({ error: 'Not found.' }, 404);
        } finally {
          db.close();
        }
      }

      const isRoster = url.pathname === '/api/roster' || url.pathname.startsWith('/api/roster/');
      if (isRoster) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          if (url.pathname === '/api/roster/claim') {
            if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405);
            if (!(await isStudent(db, uid))) return jsonResponse({ error: 'A student profile is required to join a class.' }, 403);
            let body: Record<string, unknown>;
            try { body = await request.json() as Record<string, unknown>; } catch { return jsonResponse({ error: 'Invalid JSON body.' }, 400); }
            const claimed = await claimRosterEntry(db, uid, body.code);
            return 'error' in claimed ? jsonResponse({ error: claimed.error }, 400) : jsonResponse(claimed);
          }
          if (!(await canTeach(db, uid))) return jsonResponse({ error: 'A teacher account is required.' }, 403);
          if (url.pathname === '/api/roster' && request.method === 'GET') {
            const classId = url.searchParams.get('classId') ?? '';
            if (!classId) return jsonResponse({ error: 'Choose a class first.' }, 400);
            const view = await readRoster(db, uid, classId);
            return 'error' in view ? jsonResponse({ error: view.error }, 404) : jsonResponse(view);
          }
          if (url.pathname === '/api/roster/import') {
            if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405);
            let body: Record<string, unknown>;
            try { body = await request.json() as Record<string, unknown>; } catch { return jsonResponse({ error: 'Invalid JSON body.' }, 400); }
            const classId = typeof body.classId === 'string' ? body.classId : '';
            const imported = await importClassList(db, uid, classId, body.csv);
            if ('error' in imported) return jsonResponse({ error: imported.error }, 400);
            const view = await readRoster(db, uid, classId);
            return jsonResponse({ ...imported, view: 'error' in view ? null : view });
          }
          return jsonResponse({ error: 'Not found.' }, 404);
        } finally {
          db.close();
        }
      }

      if (url.pathname === '/api/referrals' || url.pathname.startsWith('/api/referrals/')) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          return await handleReferralRoute(db, uid, url, request) ?? jsonResponse({ error: 'Not found.' }, 404);
        } finally {
          db.close();
        }
      }

      if (url.pathname.startsWith('/api/world/')) {
        if (!env.FIREBASE_PROJECT_ID) return jsonResponse({ error: 'Sign-in is not configured.' }, 503);
        const uid = await authenticatedUid(request, env, verify);
        if (!uid) return jsonResponse({ error: 'Sign in with a valid Google account.' }, 401);
        const db = getDb(env);
        if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
        try {
          return await handleWorldRoute(db, uid, url, request, {
            canCreateCircle: await canCreateStudyCircle(db, uid),
          }) ?? jsonResponse({ error: 'Not found.' }, 404);
        } finally {
          db.close();
        }
      }
      return jsonResponse({ error: 'Not found.' }, 404);
    },
  };
}

export default createWorker();
