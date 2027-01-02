import type { Client } from '@libsql/client/web';
import { generateQuestion, type CurriculumRow, type Question } from '../shared/questionGenerator';
import { hasActiveConsent } from './guardian';
import {
  MAX_STARTING_CHECK_TASKS,
  pickStartingCheckRows,
  planStartingCheck,
  readStartingCheckAims,
  readStartingCheckCandidates,
  saveStartingCheck,
  startingCheckNeeded,
  type StartingCheckAim,
  type StartingCheckAnswer,
  type StartingCheckCandidate,
} from './startingCheck';

// GET and POST /api/me/starting-check for the new-student starting check
// (TASK-057). Questions are delivered and stored the same way as practice, so
// the existing answer route grades them and keeps its duplicate guard.

type Db = Client;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS_HEADERS },
  });
}

export type StartingCheckTask = StartingCheckCandidate & {
  attemptId: string;
  question: Question;
};

export function practiceHref(aim: StartingCheckAim): string {
  return `/practice?topic=${encodeURIComponent(aim.topic)}&method=${aim.method}`;
}

function toCurriculumRow(candidate: StartingCheckCandidate, level: number, pathway: string): CurriculumRow {
  return {
    id: candidate.curriculumId,
    subject: candidate.subject,
    level,
    pathway,
    content_strand: candidate.strand,
    sub_strand: candidate.subStrand,
    topic: candidate.topic,
    objective_code: candidate.objectiveCode ?? '',
    objective_text: candidate.objectiveText,
    notes: null,
  };
}

async function deliverTasks(
  db: Db,
  uid: string,
  candidates: readonly StartingCheckCandidate[],
  level: number,
  pathway: string,
): Promise<StartingCheckTask[]> {
  const tasks: StartingCheckTask[] = [];
  for (const candidate of candidates) {
    const question = generateQuestion(toCurriculumRow(candidate, level, pathway));
    if (!question) continue;
    const attemptId = crypto.randomUUID();
    await db.execute({
      sql: `INSERT INTO practice_questions (attempt_id, uid, curriculum_id, question_json)
            VALUES (?, ?, ?, ?)`,
      args: [attemptId, uid, candidate.curriculumId, JSON.stringify(question)],
    });
    tasks.push({ ...candidate, attemptId, question });
  }
  return tasks;
}

type AttemptRow = {
  id: string;
  curriculum_id: string;
  topic: string;
  objective_text: string;
  outcome: string;
  difficulty: string;
};

const ANSWERS_SQL = `SELECT a.id, a.curriculum_id, a.outcome, a.difficulty, c.topic, c.objective_text
  FROM practice_attempts a
  LEFT JOIN curriculum c ON c.id = a.curriculum_id
  WHERE a.uid = ? AND a.id IN `;

function placeholders(count: number): string {
  return `(${Array.from({ length: count }, () => '?').join(', ')})`;
}

async function readAnswers(db: Db, uid: string, attemptIds: readonly string[]): Promise<AttemptRow[]> {
  const rows = await db.execute({
    sql: `${ANSWERS_SQL}${placeholders(attemptIds.length)}`,
    args: [uid, ...attemptIds],
  });
  return rows.rows.map((row) => ({
    id: String(row.id),
    curriculum_id: String(row.curriculum_id),
    topic: String(row.topic ?? ''),
    objective_text: String(row.objective_text ?? ''),
    outcome: String(row.outcome ?? ''),
    difficulty: String(row.difficulty ?? ''),
  }));
}

function validAttemptIds(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const ids = value.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0 && entry.length <= 128);
  if (ids.length !== value.length || ids.length === 0 || ids.length > MAX_STARTING_CHECK_TASKS) return null;
  return [...new Set(ids)];
}

// The child only ever sees a topic, one plain sentence and the way practice
// starts; engine vocabulary and objective ids stay on the server.
function resultBody(aims: StartingCheckAim[]) {
  const startHere = aims.find((aim) => aim.band === 'foundational') ?? aims[0] ?? null;
  return {
    needed: false,
    aims: aims.map((aim) => ({ topic: aim.topic, method: aim.method, sentence: aim.sentence })),
    startHere: startHere ? { topic: startHere.topic, sentence: startHere.sentence } : null,
    practiceHref: startHere ? practiceHref(startHere) : null,
  };
}

type StudentProfile = { level: number; pathway: string };

async function studentGate(db: Db, uid: string): Promise<Response | null> {
  const profile = await db.execute({
    sql: 'SELECT persona FROM medhora_profiles WHERE uid = ?',
    args: [uid],
  });
  const row = profile.rows[0];
  if (!row || String(row.persona) !== 'student') {
    return json({ error: 'A student profile is required to start the starting check.' }, 403);
  }
  if (!(await hasActiveConsent(db, uid))) {
    return json({ error: 'Guardian consent is required before the starting check.', code: 'CONSENT_REQUIRED' }, 403);
  }
  return null;
}

async function readProfile(db: Db, uid: string): Promise<StudentProfile | null> {
  const profile = await db.execute({
    sql: 'SELECT primary_level, maths_pathway FROM medhora_profiles WHERE uid = ?',
    args: [uid],
  });
  const row = profile.rows[0];
  if (!row) return null;
  const level = Number(row.primary_level);
  return { level, pathway: level >= 5 ? String(row.maths_pathway ?? 'standard') : 'common' };
}

async function handleRead(db: Db, uid: string): Promise<Response> {
  const denied = await studentGate(db, uid);
  if (denied) return denied;
  if (!(await startingCheckNeeded(db, uid))) {
    return json(resultBody(await readStartingCheckAims(db, uid)));
  }
  const profile = await readProfile(db, uid);
  if (!profile) return json({ error: 'A student profile is required to start the starting check.' }, 403);
  const candidates = await readStartingCheckCandidates(db, uid, profile.level, profile.pathway);
  const tasks = await deliverTasks(db, uid, pickStartingCheckRows(candidates), profile.level, profile.pathway);
  return json({ needed: true, tasks });
}

async function handleSubmit(db: Db, uid: string, request: Request): Promise<Response> {
  const denied = await studentGate(db, uid);
  if (denied) return denied;
  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400);
  }
  const attemptIds = validAttemptIds(body.attemptIds);
  if (!attemptIds) {
    return json({ error: `attemptIds must be one to ${MAX_STARTING_CHECK_TASKS} saved answers.` }, 400);
  }
  const rows = await readAnswers(db, uid, attemptIds);
  if (rows.length !== attemptIds.length) {
    return json({ error: 'Starting check answers were not found for this account.' }, 404);
  }
  const answers: StartingCheckAnswer[] = rows.map((row) => ({
    attemptId: row.id,
    curriculumId: row.curriculum_id,
    topic: row.topic,
    objectiveCode: null,
    objectiveText: row.objective_text,
    strand: '',
    subStrand: null,
    subject: '',
    correct: row.outcome === 'correct',
    difficulty: row.difficulty,
  }));
  const plan = planStartingCheck(uid, answers, new Date().toISOString());
  if (plan.aims.length === 0) return json({ error: 'Starting check answers were not usable.' }, 409);
  try {
    await saveStartingCheck(db, uid, answers, plan, new Date().toISOString());
  } catch {
    // The starting_levels table arrives with medhora/migrations/0014_starting_levels.sql.
    // Until that migration runs, the child still gets their starting level back.
    return json({ ...resultBody(plan.aims), saved: false });
  }
  return json({ ...resultBody(plan.aims), saved: true });
}

export async function handleStartingCheckRoute(
  db: Client,
  uid: string,
  request: Request,
): Promise<Response | null> {
  if (request.method === 'GET') return handleRead(db, uid);
  if (request.method === 'POST') return handleSubmit(db, uid, request);
  return null;
}
