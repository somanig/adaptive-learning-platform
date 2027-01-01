import type { Client } from '@libsql/client/web';
import { hasActiveConsent } from './guardian';

type Db = Client;

export const PRACTICE_METHODS = [
  'visual',
  'guided',
  'independent',
  'error-detective',
  'puzzle',
  'real-world',
  'two-ways',
  'mastery',
] as const;

export type PracticeMethodId = (typeof PRACTICE_METHODS)[number];

export const MAX_QUESTION_NUMBER = 50;
export const MAX_GUIDED_STEP = 20;
export const MAX_ANSWER_DRAFT = 200;

export type SavedPlace = {
  method: PracticeMethodId;
  questionNumber: number;
  attemptId: string;
  guidedStep: number;
  answerDraft: string;
  updatedAt: string;
};

export type StoredPlace = SavedPlace & { curriculumId: string };

export type PracticePlace = StoredPlace & { topic: string; question: unknown };

export type PlaceParse =
  | { ok: true; place: SavedPlace }
  | { ok: false; error: string };

function wholeNumber(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) return null;
  return value >= min && value <= max ? value : null;
}

/** Validates the place the page sends. The topic and question come from the database. */
export function parseSavedPlace(body: unknown): PlaceParse {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'A saved place is required.' };
  }
  const input = body as Record<string, unknown>;
  const attemptId = typeof input.attemptId === 'string' ? input.attemptId.trim() : '';
  if (attemptId.length === 0 || attemptId.length > 128) {
    return { ok: false, error: 'The task must be named to save a place.' };
  }
  const method = typeof input.method === 'string'
    ? PRACTICE_METHODS.find((entry) => entry === input.method)
    : undefined;
  if (!method) {
    return { ok: false, error: 'Choose a practice method before saving a place.' };
  }
  const questionNumber = wholeNumber(input.questionNumber, 1, MAX_QUESTION_NUMBER);
  if (questionNumber === null) {
    return { ok: false, error: 'The question number must be a whole number from 1.' };
  }
  const guidedStep = wholeNumber(input.guidedStep, 0, MAX_GUIDED_STEP);
  if (guidedStep === null) {
    return { ok: false, error: 'The hint position must be a whole number from 0.' };
  }
  if (input.answerDraft !== undefined && typeof input.answerDraft !== 'string') {
    return { ok: false, error: 'The answer draft must be text.' };
  }
  const draft = typeof input.answerDraft === 'string' ? input.answerDraft.trim() : '';
  return {
    ok: true,
    place: {
      method,
      questionNumber,
      attemptId,
      guidedStep,
      answerDraft: draft.length > MAX_ANSWER_DRAFT ? draft.slice(0, MAX_ANSWER_DRAFT) : draft,
      updatedAt: new Date().toISOString(),
    },
  };
}

export type OpenTask = { curriculumId: string; question: unknown };

/**
 * The stored question for an attempt that is still open. An attempt is open
 * while it has a stored question and no saved answer.
 */
export async function readOpenTask(db: Db, uid: string, attemptId: string): Promise<OpenTask | null> {
  const stored = await db.execute({
    sql: `SELECT q.curriculum_id AS curriculum_id, q.question_json AS question_json
          FROM practice_questions q
          WHERE q.attempt_id = ? AND q.uid = ?
            AND NOT EXISTS (SELECT 1 FROM practice_attempts a WHERE a.id = q.attempt_id AND a.uid = q.uid)`,
    args: [attemptId, uid],
  });
  const row = stored.rows[0];
  if (!row) return null;
  try {
    return { curriculumId: String(row.curriculum_id), question: JSON.parse(String(row.question_json)) };
  } catch {
    return null;
  }
}

async function readTopicTitle(db: Db, curriculumId: string): Promise<string> {
  try {
    const result = await db.execute({
      sql: 'SELECT topic FROM curriculum WHERE id = ?',
      args: [curriculumId],
    });
    return String(result.rows[0]?.topic ?? '');
  } catch {
    return '';
  }
}

export async function savePlace(db: Db, uid: string, place: StoredPlace): Promise<boolean> {
  try {
    await db.execute({
      sql: `INSERT INTO practice_resume
              (uid, curriculum_id, method, question_number, attempt_id, guided_step, answer_draft, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(uid) DO UPDATE SET
              curriculum_id = excluded.curriculum_id,
              method = excluded.method,
              question_number = excluded.question_number,
              attempt_id = excluded.attempt_id,
              guided_step = excluded.guided_step,
              answer_draft = excluded.answer_draft,
              updated_at = excluded.updated_at`,
      args: [
        uid,
        place.curriculumId,
        place.method,
        place.questionNumber,
        place.attemptId,
        place.guidedStep,
        place.answerDraft,
        place.updatedAt,
      ],
    });
    return true;
  } catch {
    return false;
  }
}

export async function readPlace(db: Db, uid: string): Promise<StoredPlace | null> {
  let rows;
  try {
    const result = await db.execute({
      sql: `SELECT curriculum_id, method, question_number, attempt_id, guided_step, answer_draft, updated_at
            FROM practice_resume WHERE uid = ?`,
      args: [uid],
    });
    rows = result.rows;
  } catch {
    return null;
  }
  const row = rows[0];
  if (!row) return null;
  const method = PRACTICE_METHODS.find((entry) => entry === String(row.method));
  if (!method) return null;
  return {
    curriculumId: String(row.curriculum_id),
    method,
    questionNumber: Number(row.question_number),
    attemptId: String(row.attempt_id),
    guidedStep: Number(row.guided_step),
    answerDraft: String(row.answer_draft ?? ''),
    updatedAt: String(row.updated_at ?? ''),
  };
}

export async function clearPlace(db: Db, uid: string): Promise<void> {
  try {
    await db.execute({ sql: 'DELETE FROM practice_resume WHERE uid = ?', args: [uid] });
  } catch {
    // Nothing saved yet, or the migration has not run.
  }
}

/** The place plus the topic title and the stored question, ready for the page. */
export async function readPlaceWithTask(db: Db, uid: string): Promise<PracticePlace | null> {
  const place = await readPlace(db, uid);
  if (!place) return null;
  const task = await readOpenTask(db, uid, place.attemptId);
  if (!task) {
    await clearPlace(db, uid);
    return null;
  }
  return {
    ...place,
    curriculumId: task.curriculumId,
    topic: await readTopicTitle(db, task.curriculumId),
    question: task.question,
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

async function studentGate(db: Db, uid: string): Promise<Response | null> {
  const profile = await db.execute({
    sql: 'SELECT persona FROM medhora_profiles WHERE uid = ?',
    args: [uid],
  });
  const row = profile.rows[0];
  if (!row || String(row.persona) !== 'student') {
    return json({ error: 'A student profile is required to save a practice place.' }, 403);
  }
  if (!(await hasActiveConsent(db, uid))) {
    return json({ error: 'Guardian consent is required before practice.', code: 'CONSENT_REQUIRED' }, 403);
  }
  return null;
}

async function handleSave(db: Db, uid: string, request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400);
  }
  const parsed = parseSavedPlace(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const task = await readOpenTask(db, uid, parsed.place.attemptId);
  if (!task) {
    return json({ error: 'That task is no longer open. Start the lesson again.' }, 404);
  }
  const saved = await savePlace(db, uid, { ...parsed.place, curriculumId: task.curriculumId });
  return json({ saved, updatedAt: parsed.place.updatedAt });
}

export async function handlePracticeResumeRoute(
  db: Db,
  uid: string,
  request: Request,
): Promise<Response | null> {
  const denied = await studentGate(db, uid);
  if (denied) return denied;
  if (request.method === 'GET') {
    const place = await readPlaceWithTask(db, uid);
    return json({ place });
  }
  if (request.method === 'PUT' || request.method === 'POST') {
    return handleSave(db, uid, request);
  }
  if (request.method === 'DELETE') {
    await clearPlace(db, uid);
    return json({ cleared: true });
  }
  return json({ error: 'Method not allowed.' }, 405);
}
