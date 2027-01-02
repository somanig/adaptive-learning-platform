// TASK-050. The tutor entry in the app.
//
// Two routes, both behind the tutor's own consent scope and the off-by-default
// `tutor.enabled` flag:
//
//   GET  /api/tutor/status  what the app may offer this child
//   POST /api/tutor/ask     one hint or one explanation for a question already tried
//
// The question is read from the database by the attempt id the child holds, so the
// browser cannot send its own question or its own answer. The child's name and
// email are never part of the request: the tutor module strips what it is given and
// writes one log line with no child data in it.

import type { Client } from '@libsql/client/web';
import { askTutor } from '../../api/tutor/service';
import type { HintLevel, TutorIntent } from '../../api/tutor/types';
import { readStepFeedback, type StepFeedbackQuestion } from '../shared/stepFeedback';
import { buildTutorDeps, hasTutorConsent, pseudonymousKey, readTutorFlag, redactOwnName } from './tutorWiring';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

/** Why the tutor cannot be offered, or `ready` when it can. */
export type TutorAvailability = 'ready' | 'off' | 'no_consent';

export type TutorStatusReply = {
  enabled: boolean;
  consent: boolean;
  available: boolean;
  reason: TutorAvailability;
};

export type TutorAskReply = {
  status: string;
  text: string;
  intent: TutorIntent;
  hintLevel: HintLevel;
  wasBlocked: boolean;
  wasFallback: boolean;
  distressDetected: boolean;
  piiRedacted: boolean;
  refusalReason?: string;
};

const MAX_MESSAGE_CHARS = 300;

function readIntent(value: unknown): TutorIntent {
  return value === 'explain' ? 'explain' : 'hint';
}

function readHintLevel(value: unknown): HintLevel {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 4) return 1;
  return value as HintLevel;
}

function readMessage(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, MAX_MESSAGE_CHARS);
}

type StudentProfile = { student: boolean; fullName: string | null };

async function readStudent(db: Client, uid: string): Promise<StudentProfile> {
  const profile = await db.execute({
    sql: 'SELECT persona, full_name FROM medhora_profiles WHERE uid = ?',
    args: [uid],
  });
  const row = profile.rows[0];
  if (!row || String(row.persona) !== 'student') return { student: false, fullName: null };
  const name = row.full_name === null || row.full_name === undefined ? '' : String(row.full_name).trim();
  return { student: true, fullName: name === '' ? null : name };
}

async function handleStatus(db: Client, uid: string): Promise<Response> {
  if (!(await readStudent(db, uid)).student) {
    return jsonResponse({ error: 'A student account is required to use the tutor.' }, 403);
  }
  const enabled = await readTutorFlag(db);
  const consent = await hasTutorConsent(db, uid);
  const reason: TutorAvailability = !enabled ? 'off' : !consent ? 'no_consent' : 'ready';
  const reply: TutorStatusReply = { enabled, consent, available: reason === 'ready', reason };
  return jsonResponse(reply);
}

async function handleAsk(db: Client, uid: string, request: Request): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }
  const attemptId = typeof body.attemptId === 'string' ? body.attemptId.trim() : '';
  if (!attemptId || attemptId.length > 128) return jsonResponse({ error: 'attemptId is required.' }, 400);
  const intent = readIntent(body.intent);
  const hintLevel = readHintLevel(body.hintLevel);
  const learnerMessage = readMessage(body.learnerMessage);

  const student = await readStudent(db, uid);
  if (!student.student) {
    return jsonResponse({ error: 'A student account is required to use the tutor.' }, 403);
  }
  // No consent means no tutor: the flag, the provider and the log are not reached.
  if (!(await hasTutorConsent(db, uid))) {
    return jsonResponse(
      {
        error: 'A parent needs to allow tutor hints before they can be used.',
        code: 'TUTOR_CONSENT_REQUIRED',
      },
      403,
    );
  }

  const stored = await db.execute({
    sql: 'SELECT uid, question_json FROM practice_questions WHERE attempt_id = ?',
    args: [attemptId],
  });
  if (!stored.rows.length || String(stored.rows[0]!.uid) !== uid) {
    return jsonResponse({ error: 'Practice question not found for this account.' }, 404);
  }

  let question: StepFeedbackQuestion;
  try {
    question = JSON.parse(String(stored.rows[0]!.question_json)) as StepFeedbackQuestion;
  } catch {
    return jsonResponse({ error: 'Stored practice question is invalid.' }, 500);
  }
  if (!question || typeof question.text !== 'string' || typeof question.answer !== 'string' || !question.text.trim()) {
    return jsonResponse({ error: 'Stored practice question is invalid.' }, 500);
  }

  // The L1 rung is the question's own small hint, so the tutor starts where the
  // step feedback left off. An empty answer reads the last safe step, never the answer.
  const ladderHint = readStepFeedback(question, '').hint;
  // The child's own name never reaches the tutor, whether it came from the question
  // or from what the child typed.
  const prompt = redactOwnName(question.text, student.fullName);
  const safeMessage = redactOwnName(learnerMessage, student.fullName);

  const response = await askTutor(buildTutorDeps(db), {
    requestId: crypto.randomUUID(),
    callerKey: await pseudonymousKey(uid),
    intent,
    hintLevel,
    question: {
      questionId: attemptId,
      prompt,
      canonicalAnswer: question.answer,
      hintLadder: { L1: redactOwnName(ladderHint, student.fullName) },
    },
    learnerMessage: safeMessage,
  });

  const reply: TutorAskReply = {
    status: response.status,
    text: response.text,
    intent: response.intent,
    hintLevel: response.hintLevel,
    wasBlocked: response.wasBlocked,
    wasFallback: response.wasFallback,
    distressDetected: response.distressDetected,
    piiRedacted: response.piiRedacted,
    ...(response.refusalReason ? { refusalReason: response.refusalReason } : {}),
  };
  return jsonResponse(reply);
}

export async function handleTutorRoute(
  db: Client,
  uid: string,
  url: URL,
  request: Request,
): Promise<Response | null> {
  if (url.pathname === '/api/tutor/status' && request.method === 'GET') return handleStatus(db, uid);
  if (url.pathname === '/api/tutor/ask' && request.method === 'POST') return handleAsk(db, uid, request);
  return null;
}
