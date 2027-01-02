// TASK-076. A student writes a doubt and gets one safe hint; the doubt then shows
// in the reviewer list. The hint comes from the tutor module behind its own flag and
// falls back to the static safe hint when the tutor is off or refuses, so a child is
// never left without one. The message is redacted before it is stored, and a
// distress phrase stops the maths help and returns the calm message instead.

import type { Client } from '@libsql/client/web';
import { fallbackHintFor } from '../../api/tutor/hints';
import type { FlagReader } from '../../api/tutor/ports';
import { DeterministicTutorProvider } from '../../api/tutor/providers';
import { DISTRESS_MESSAGE, runSafetyPreScreen } from '../../api/tutor/safety';
import { askTutor } from '../../api/tutor/service';
import { hasActiveConsent } from './guardian';
import { pseudonymousKey, readTutorFlag, tursoTutorLimiter, tursoTutorStore } from './hintSource';
import { jsonResponse } from './points';

export const MAX_DOUBT_CHARS = 400;
export const MAX_DOUBTS_PER_DAY = 10;
export const REVIEW_LIMIT = 50;

export type DoubtRow = {
  id: string;
  uid: string;
  message: string;
  hint: string;
  hintSource: 'tutor' | 'stored';
  status: string;
  distress: boolean;
  piiRedacted: boolean;
  createdAt: string;
};

export type DoubtDeps = {
  role: string | null;
  now?: () => Date;
  newId?: () => string;
};

export function isDoubtRole(role: string | null): boolean {
  return role === 'reviewer' || role === 'admin';
}

function rowToDoubt(row: Record<string, unknown>): DoubtRow {
  return {
    id: String(row.id),
    uid: String(row.uid),
    message: String(row.message),
    hint: String(row.hint),
    hintSource: String(row.hint_source) === 'tutor' ? 'tutor' : 'stored',
    status: String(row.status),
    distress: Number(row.distress) === 1,
    piiRedacted: Number(row.pii_redacted) === 1,
    createdAt: String(row.created_at),
  };
}

type Hint = { hint: string; source: 'tutor' | 'stored' };

type AskedQuestion = { questionId: string; prompt: string; canonicalAnswer: string };

// The tutor refuses a context with no canonical answer, so it is asked only when the
// doubt is about a stored question this learner actually holds. Otherwise the static
// safe hint is used and no provider is consulted at all.
async function safeHint(db: Client, uid: string, message: string, doubtId: string, now: Date, question: AskedQuestion | null): Promise<Hint> {
  const stored: Hint = { hint: fallbackHintFor(1), source: 'stored' };
  if (!question) return stored;
  if (!(await readTutorFlag(db))) return stored;
  try {
    const flags: FlagReader = { isEnabled: () => readTutorFlag(db) };
    const response = await askTutor(
      {
        provider: new DeterministicTutorProvider(),
        store: tursoTutorStore(db),
        flags,
        limiter: tursoTutorLimiter(db, () => now),
        clock: () => now,
      },
      {
        requestId: doubtId,
        callerKey: await pseudonymousKey(uid),
        intent: 'hint',
        hintLevel: 1,
        question,
        learnerMessage: message,
      },
    );
    const text = response.text.trim();
    if (text === '' || response.wasBlocked || response.status !== 'delivered') return stored;
    return { hint: text, source: 'tutor' };
  } catch {
    return stored;
  }
}

async function readAskedQuestion(db: Client, uid: string, attemptId: unknown): Promise<AskedQuestion | null> {
  if (typeof attemptId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(attemptId)) return null;
  try {
    const stored = await db.execute({
      sql: 'SELECT uid, question_json FROM practice_questions WHERE attempt_id = ?',
      args: [attemptId],
    });
    const row = stored.rows[0];
    if (!row || String(row.uid) !== uid) return null;
    const question = JSON.parse(String(row.question_json)) as { text?: unknown; answer?: unknown };
    if (typeof question.text !== 'string' || typeof question.answer !== 'string') return null;
    if (question.text.trim() === '' || question.answer.trim() === '') return null;
    return { questionId: attemptId, prompt: question.text, canonicalAnswer: question.answer };
  } catch {
    return null;
  }
}

async function doubtsSince(db: Client, uid: string, since: string): Promise<number> {
  const result = await db.execute({
    sql: 'SELECT COUNT(*) AS total FROM student_doubts WHERE uid = ? AND created_at >= ?',
    args: [uid, since],
  });
  return Number(result.rows[0]?.total ?? 0);
}

export async function submitDoubt(
  db: Client,
  uid: string,
  rawMessage: unknown,
  deps: DoubtDeps = { role: 'student' },
  attemptId?: unknown,
): Promise<{ status: number; body: Record<string, unknown> }> {
  if (typeof rawMessage !== 'string') return { status: 400, body: { error: 'Write your doubt in the box.' } };
  const message = rawMessage.trim();
  if (message === '') return { status: 400, body: { error: 'Write your doubt in the box.' } };
  if (message.length > MAX_DOUBT_CHARS) {
    return { status: 400, body: { error: `Keep your doubt under ${MAX_DOUBT_CHARS} characters.` } };
  }
  if (!(await hasActiveConsent(db, uid))) {
    return { status: 403, body: { error: 'A parent or guardian needs to turn on practice first.' } };
  }

  const now = (deps.now ?? (() => new Date()))();
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  if ((await doubtsSince(db, uid, since)) >= MAX_DOUBTS_PER_DAY) {
    return { status: 429, body: { error: 'You have asked a lot of doubts today. Try again tomorrow.' } };
  }

  const safety = runSafetyPreScreen(message);
  const stored = safety.sanitizedText === '' ? message : safety.sanitizedText;
  const id = (deps.newId ?? (() => crypto.randomUUID()))();
  const createdAt = now.toISOString();
  const question = safety.distressDetected ? null : await readAskedQuestion(db, uid, attemptId);
  const { hint, source } = safety.distressDetected
    ? { hint: DISTRESS_MESSAGE, source: 'stored' as const }
    : await safeHint(db, uid, stored, id, now, question);

  await db.execute({
    sql: `INSERT INTO student_doubts (id, uid, message, hint, hint_source, status, distress, pii_redacted, created_at)
          VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?)`,
    args: [id, uid, stored, hint, source, safety.distressDetected ? 1 : 0, safety.piiRedacted ? 1 : 0, createdAt],
  });

  return {
    status: 201,
    body: {
      doubt: { id, message: stored, hint, status: 'open', createdAt },
      hint,
      distress: safety.distressDetected,
      piiRedacted: safety.piiRedacted,
    },
  };
}

export async function listDoubts(db: Client, limit = REVIEW_LIMIT): Promise<DoubtRow[]> {
  const safeLimit = Math.max(1, Math.min(200, Math.trunc(limit)));
  const result = await db.execute({
    sql: `SELECT id, uid, message, hint, hint_source, status, distress, pii_redacted, created_at
          FROM student_doubts ORDER BY created_at DESC LIMIT ?`,
    args: [safeLimit],
  });
  return result.rows.map((row) => rowToDoubt(row as Record<string, unknown>));
}

function readLimit(url: URL): number | null {
  const raw = url.searchParams.get('limit');
  if (raw === null || raw === '') return REVIEW_LIMIT;
  if (!/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 1 && value <= 200 ? value : null;
}

export async function handleDoubtRoute(
  db: Client,
  uid: string,
  url: URL,
  request: Request,
  deps: DoubtDeps,
): Promise<Response | null> {
  if (url.pathname !== '/api/doubts') return null;

  if (request.method === 'POST') {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body.' }, 400);
    }
    const message = body && typeof body === 'object' ? (body as { message?: unknown }).message : undefined;
    const attemptId = body && typeof body === 'object' ? (body as { attemptId?: unknown }).attemptId : undefined;
    const result = await submitDoubt(db, uid, message, deps, attemptId);
    return jsonResponse(result.body, result.status);
  }

  if (request.method === 'GET') {
    if (!isDoubtRole(deps.role)) return jsonResponse({ error: 'Reviewer access required.' }, 403);
    const limit = readLimit(url);
    if (limit === null) return jsonResponse({ error: 'limit must be between 1 and 200.' }, 400);
    return jsonResponse({ doubts: await listDoubts(db, limit) });
  }

  return jsonResponse({ error: 'Method not allowed.' }, 405);
}
