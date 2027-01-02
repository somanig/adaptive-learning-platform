// TASK-076. The student doubt box.
//
// A child asks about the question in front of them. The worker reads the question
// from Turso (never from the browser), asks the tutor for one safe hint, keeps the
// answer away from the hint, and stores the doubt so a reviewer can see it.
//
// Child safety rules held here:
//   - the message is screened before it is stored or sent: personal data is removed
//     and a distress message is never sent to a model;
//   - a distress message gets the calm message and a trusted-adult pointer, the doubt
//     is flagged, and it goes to the top of the reviewer queue;
//   - the reviewer list never shows an account id, name or email, only a stable
//     pseudonymous reference per child;
//   - a duplicate submit is one doubt, guarded by UNIQUE (uid, request_id).

import type { Client } from '@libsql/client/web';
import { askTutor } from '../../api/tutor/service';
import { DeterministicTutorProvider } from '../../api/tutor/providers';
import { fallbackHintFor } from '../../api/tutor/hints';
import { DISTRESS_MESSAGE, runSafetyPreScreen } from '../../api/tutor/safety';
import type { FlagReader, TutorRateLimiter, TutorStore } from '../../api/tutor/ports';
import type { Env } from './env';
import { getDb } from './db';
import { hasActiveConsent } from './guardian';
import { jsonResponse } from './points';
import {
  hintLeaksAnswer, readTutorFlag, tursoTutorLimiter, tursoTutorStore,
} from './hintSource';

export const MAX_DOUBTS_PER_DAY = 10;
export const DOUBT_MESSAGE_MIN = 4;
export const DOUBT_MESSAGE_MAX = 500;
export const DOUBT_QUESTION_MAX = 400;
export const DOUBT_TOPIC_MAX = 120;
export const STUDENT_LIST_LIMIT = 20;
export const REVIEW_QUEUE_LIMIT = 50;

export type DoubtHintSource = 'tutor' | 'fallback' | 'safety';
export type DoubtStatus = 'open' | 'answered' | 'closed';

export type DoubtRow = {
  id: string;
  topic: string;
  attemptId: string | null;
  questionText: string;
  message: string;
  hint: string;
  hintSource: DoubtHintSource;
  safetyFlag: boolean;
  status: DoubtStatus;
  reply: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ReviewerDoubt = DoubtRow & {
  /** Stable pseudonymous reference for this child. Never the account id. */
  actorRef: string;
};

const SAFE_DOUBT_HINT = fallbackHintFor(0);

const SELECT_COLUMNS = `id, uid, attempt_id, topic, question_text, learner_message,
  hint_text, hint_source, safety_flag, status, reply_text, created_at, updated_at`;

function toDoubt(row: Record<string, unknown>): DoubtRow {
  const source = String(row.hint_source);
  const status = String(row.status);
  return {
    id: String(row.id),
    topic: String(row.topic),
    attemptId: row.attempt_id === null || row.attempt_id === undefined ? null : String(row.attempt_id),
    questionText: String(row.question_text),
    message: String(row.learner_message),
    hint: String(row.hint_text),
    hintSource: source === 'tutor' || source === 'safety' ? source : 'fallback',
    safetyFlag: Number(row.safety_flag) === 1,
    status: status === 'answered' || status === 'closed' ? status : 'open',
    reply: row.reply_text === null || row.reply_text === undefined ? null : String(row.reply_text),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

/** A stable reference per child, so a reviewer can group doubts without knowing who. */
export async function doubtActorRef(uid: string): Promise<string> {
  const bytes = new TextEncoder().encode(`medhora-doubt:${uid}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest).slice(0, 4))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed === '' || trimmed.length > max) return null;
  return trimmed;
}

type StoredQuestion = { text: string; answer: string };

/** The question is read from Turso and must belong to this child. */
export async function readOwnedQuestion(
  db: Client,
  uid: string,
  attemptId: string,
): Promise<StoredQuestion | null> {
  try {
    const result = await db.execute({
      sql: 'SELECT uid, question_json FROM practice_questions WHERE attempt_id = ?',
      args: [attemptId],
    });
    const row = result.rows[0];
    if (!row || String(row.uid) !== uid) return null;
    const parsed = JSON.parse(String(row.question_json)) as { text?: unknown; answer?: unknown };
    if (typeof parsed.text !== 'string' || typeof parsed.answer !== 'string') return null;
    return { text: parsed.text, answer: parsed.answer };
  } catch {
    return null;
  }
}

type HintResult = { hint: string; source: DoubtHintSource; safetyFlag: boolean };

function safetyHint(): HintResult {
  return { hint: DISTRESS_MESSAGE, source: 'safety', safetyFlag: true };
}

/**
 * The hint is the tutor's when the flag is on and the call is delivered, and the
 * static safe nudge otherwise. Distress never reaches a model.
 */
export async function readDoubtHint(
  db: Client,
  options: { uid: string; message: string; attemptId: string | null; question: StoredQuestion | null },
): Promise<HintResult> {
  const screen = runSafetyPreScreen(options.message);
  if (screen.distressDetected) return safetyHint();

  const question = options.question;
  if (!question) return { hint: SAFE_DOUBT_HINT, source: 'fallback', safetyFlag: false };
  if (!(await readTutorFlag(db))) return { hint: SAFE_DOUBT_HINT, source: 'fallback', safetyFlag: false };

  try {
    const flags: FlagReader = { isEnabled: () => readTutorFlag(db) };
    const store: TutorStore = tursoTutorStore(db);
    const limiter: TutorRateLimiter = tursoTutorLimiter(db, () => new Date());
    const response = await askTutor(
      { provider: new DeterministicTutorProvider(), store, flags, limiter, clock: () => new Date() },
      {
        requestId: String(options.attemptId ?? crypto.randomUUID()),
        callerKey: `doubt-${await doubtActorRef(options.uid)}`,
        intent: 'hint',
        hintLevel: 1,
        question: {
          questionId: String(options.attemptId ?? 'doubt'),
          prompt: question.text,
          canonicalAnswer: question.answer,
        },
        learnerMessage: screen.sanitizedText,
      },
    );
    if (response.distressDetected) return safetyHint();
    const text = response.text.trim();
    if (response.status !== 'delivered' && response.status !== 'fallback') {
      return { hint: SAFE_DOUBT_HINT, source: 'fallback', safetyFlag: false };
    }
    if (!text || hintLeaksAnswer(text, question.answer)) {
      return { hint: SAFE_DOUBT_HINT, source: 'fallback', safetyFlag: false };
    }
    return {
      hint: text.slice(0, 240),
      source: response.status === 'delivered' ? 'tutor' : 'fallback',
      safetyFlag: false,
    };
  } catch {
    return { hint: SAFE_DOUBT_HINT, source: 'fallback', safetyFlag: false };
  }
}

export async function countDoubtsToday(db: Client, uid: string): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const result = await db.execute({
    sql: 'SELECT COUNT(*) AS total FROM student_doubts WHERE uid = ? AND created_at >= ?',
    args: [uid, since],
  });
  return Number(result.rows[0]?.total ?? 0);
}

export async function findDoubtByRequest(db: Client, uid: string, requestId: string): Promise<DoubtRow | null> {
  const result = await db.execute({
    sql: `SELECT ${SELECT_COLUMNS} FROM student_doubts WHERE uid = ? AND request_id = ?`,
    args: [uid, requestId],
  });
  const row = result.rows[0];
  return row ? toDoubt(row) : null;
}

export type CreateDoubtInput = {
  requestId: string;
  topic: string;
  message: string;
  attemptId: string | null;
  clientQuestionText: string | null;
};

export type CreateDoubtResult =
  | { ok: true; doubt: DoubtRow; duplicate: boolean }
  | { ok: false; status: number; error: string; code?: string };

/** One doubt, one row. A repeat of the same request returns the row already stored. */
export async function createDoubt(db: Client, uid: string, input: CreateDoubtInput): Promise<CreateDoubtResult> {
  const existing = await findDoubtByRequest(db, uid, input.requestId);
  if (existing) return { ok: true, doubt: existing, duplicate: true };

  const today = await countDoubtsToday(db, uid);
  if (today >= MAX_DOUBTS_PER_DAY) {
    return {
      ok: false,
      status: 429,
      error: 'You have asked a lot of questions today. Your teacher can see them. Please try again tomorrow.',
      code: 'DOUBT_LIMIT_REACHED',
    };
  }

  const question = input.attemptId ? await readOwnedQuestion(db, uid, input.attemptId) : null;
  if (input.attemptId && !question) {
    return { ok: false, status: 404, error: 'That practice question was not found for this account.' };
  }

  const screen = runSafetyPreScreen(input.message);
  const storedMessage = screen.distressDetected ? input.message.trim() : screen.sanitizedText.trim();
  const hint = await readDoubtHint(db, { uid, message: storedMessage, attemptId: input.attemptId, question });
  const questionText = (question?.text ?? input.clientQuestionText ?? '').slice(0, DOUBT_QUESTION_MAX);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await db.execute({
    sql: `INSERT INTO student_doubts
            (id, uid, request_id, attempt_id, topic, question_text, learner_message,
             hint_text, hint_source, safety_flag, status, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)
          ON CONFLICT (uid, request_id) DO NOTHING`,
    args: [
      id, uid, input.requestId, input.attemptId, input.topic.slice(0, DOUBT_TOPIC_MAX),
      questionText, storedMessage, hint.hint, hint.source, hint.safetyFlag ? 1 : 0, now, now,
    ],
  });

  const stored = await findDoubtByRequest(db, uid, input.requestId);
  if (!stored) return { ok: false, status: 500, error: 'The question could not be saved.' };
  return { ok: true, doubt: stored, duplicate: stored.id !== id };
}

export async function listStudentDoubts(db: Client, uid: string, limit = STUDENT_LIST_LIMIT): Promise<DoubtRow[]> {
  try {
    const result = await db.execute({
      sql: `SELECT ${SELECT_COLUMNS} FROM student_doubts WHERE uid = ?
            ORDER BY created_at DESC LIMIT ?`,
      args: [uid, limit],
    });
    return result.rows.map(toDoubt);
  } catch {
    return [];
  }
}

/** Safety doubts first, then the child who has waited longest. */
export async function listOpenDoubts(db: Client, limit = REVIEW_QUEUE_LIMIT): Promise<ReviewerDoubt[]> {
  const result = await db.execute({
    sql: `SELECT ${SELECT_COLUMNS}, uid FROM student_doubts WHERE status = 'open'
          ORDER BY safety_flag DESC, created_at ASC LIMIT ?`,
    args: [limit],
  });
  const items: ReviewerDoubt[] = [];
  for (const row of result.rows) {
    items.push({ ...toDoubt(row), actorRef: await doubtActorRef(String(row.uid)) });
  }
  return items;
}

export type ReviewDoubtResult =
  | { ok: true; doubt: DoubtRow }
  | { ok: false; status: number; error: string };

export async function answerDoubt(
  db: Client,
  actorRef: string,
  doubtId: string,
  decision: { reply: string | null; close: boolean },
): Promise<ReviewDoubtResult> {
  const existing = await db.execute({
    sql: `SELECT ${SELECT_COLUMNS} FROM student_doubts WHERE id = ?`,
    args: [doubtId],
  });
  const row = existing.rows[0];
  if (!row) return { ok: false, status: 404, error: 'Doubt not found.' };

  const status: DoubtStatus = decision.close ? 'closed' : 'answered';
  const now = new Date().toISOString();
  const updated = await db.execute({
    sql: `UPDATE student_doubts
          SET status = ?, reply_text = ?, reviewed_by_ref = ?, reviewed_at = ?, updated_at = ?
          WHERE id = ? AND status = 'open'`,
    args: [status, decision.reply, actorRef, now, now, doubtId],
  });
  // A settled question is never rewritten: two reviewers can hold the same list.
  if (Number(updated.rowsAffected ?? 0) === 0) {
    return { ok: false, status: 409, error: 'This question has already been answered.' };
  }
  return { ok: true, doubt: toDoubt({ ...row, status, reply_text: decision.reply, updated_at: now }) };
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json();
    return body && typeof body === 'object' ? body as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

/** POST /api/me/doubts and GET /api/me/doubts for the signed-in child. */
export async function handleDoubtRoute(db: Client, uid: string, request: Request): Promise<Response> {
  if (request.method === 'GET') {
    return jsonResponse({ doubts: await listStudentDoubts(db, uid) });
  }

  const body = await readJsonBody(request);
  if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);

  const requestId = cleanText(body.requestId, 128);
  if (!requestId) return jsonResponse({ error: 'requestId is required.' }, 400);
  const message = cleanText(body.message, DOUBT_MESSAGE_MAX);
  if (!message || message.length < DOUBT_MESSAGE_MIN) {
    return jsonResponse({ error: `Write between ${DOUBT_MESSAGE_MIN} and ${DOUBT_MESSAGE_MAX} characters.` }, 400);
  }
  const topic = cleanText(body.topic, DOUBT_TOPIC_MAX);
  if (!topic) return jsonResponse({ error: 'Choose the topic you are working on.' }, 400);
  const attemptId = body.attemptId === undefined || body.attemptId === null || body.attemptId === ''
    ? null
    : cleanText(body.attemptId, 128);
  if (body.attemptId !== undefined && body.attemptId !== null && body.attemptId !== '' && !attemptId) {
    return jsonResponse({ error: 'attemptId is not valid.' }, 400);
  }
  const clientQuestionText = body.questionText === undefined ? null : cleanText(body.questionText, DOUBT_QUESTION_MAX);

  const result = await createDoubt(db, uid, { requestId, topic, message, attemptId, clientQuestionText });
  if (!result.ok) {
    return jsonResponse({ error: result.error, ...(result.code ? { code: result.code } : {}) }, result.status);
  }
  return jsonResponse({ doubt: result.doubt, duplicate: result.duplicate });
}

/** GET /api/review-doubts and POST /api/review-doubts/:id, reviewer or admin only. */
export async function handleReviewDoubtRoute(
  db: Client,
  uid: string,
  role: string,
  url: URL,
  request: Request,
): Promise<Response> {
  if (role !== 'reviewer' && role !== 'admin') {
    return jsonResponse({ error: 'Reviewer access required.' }, 403);
  }

  if (url.pathname === '/api/review-doubts') {
    if (request.method !== 'GET') return jsonResponse({ error: 'Method not allowed.' }, 405);
    return jsonResponse({ doubts: await listOpenDoubts(db) });
  }

  const match = /^\/api\/review-doubts\/([A-Za-z0-9-]{8,64})$/.exec(url.pathname);
  if (match && request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405);
  if (match && request.method === 'POST') {
    const body = await readJsonBody(request);
    if (!body) return jsonResponse({ error: 'Invalid JSON body.' }, 400);
    const close = body.close === true || body.status === 'closed';
    const rawReply = body.reply === undefined || body.reply === null ? '' : body.reply;
    const reply = cleanText(rawReply, DOUBT_MESSAGE_MAX);
    if (!reply && !close) return jsonResponse({ error: 'Write a reply or close the question.' }, 400);
    if (typeof rawReply === 'string' && rawReply.trim() !== '' && !reply) {
      return jsonResponse({ error: `Keep the reply under ${DOUBT_MESSAGE_MAX} characters.` }, 400);
    }
    const result = await answerDoubt(db, await doubtActorRef(uid), match[1]!, { reply, close });
    if (!result.ok) return jsonResponse({ error: result.error }, result.status);
    return jsonResponse({ doubt: result.doubt });
  }

  return jsonResponse({ error: 'Not found.' }, 404);
}

/** The student routes need an enrolled student with active guardian consent. */
export async function handleStudentDoubtRequest(
  uid: string,
  request: Request,
  env: Env,
): Promise<Response> {
  const db = getDb(env);
  if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
  try {
    const profile = await db.execute({
      sql: 'SELECT persona FROM medhora_profiles WHERE uid = ?',
      args: [uid],
    });
    if (!profile.rows.length || String(profile.rows[0]!.persona) !== 'student') {
      return jsonResponse({ error: 'A student account is required to ask a question.' }, 403);
    }
    if (!(await hasActiveConsent(db, uid))) {
      return jsonResponse({
        error: 'A parent or guardian needs to give consent before asking a question.',
        code: 'CONSENT_REQUIRED',
      }, 403);
    }
    return await handleDoubtRoute(db, uid, request);
  } finally {
    db.close();
  }
}
