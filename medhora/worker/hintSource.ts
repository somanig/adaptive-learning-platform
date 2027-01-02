// TASK-056. One small hint for a wrong answer, behind the tutor's off flag.
//
// The tutor module (api/tutor) stays off unless the `tutor.enabled` flag is on.
// When it is off, a missing flag row, a missing table or a failed call, the hint
// is the one the step feedback module worked out from the stored question. No
// provider is called and nothing leaves the Worker.

import type { Client } from '@libsql/client/web';
import { askTutor } from '../../api/tutor/service';
import { DeterministicTutorProvider } from '../../api/tutor/providers';
import type { FlagReader, TutorRateLimiter, TutorRateLimitDecision, TutorStore } from '../../api/tutor/ports';
import type { TutorExchangeLog } from '../../api/tutor/types';
import { parseValue, type StepFeedback, type StepFeedbackQuestion } from '../shared/stepFeedback';

export const TUTOR_FLAG_KEY = 'tutor.enabled';
export const MAX_HINTS_PER_DAY = 20;

export type HintSource = 'stored' | 'tutor';

export type PracticeHint = {
  hint: string;
  source: HintSource;
};

const HINT_MAX_CHARS = 240;

// The flag is off for a student while it is scoped to admins only, and off when
// the table or the row is missing. Only a stored `enabled = 1` turns it on.
export async function readTutorFlag(db: Client): Promise<boolean> {
  try {
    const result = await db.execute({
      sql: 'SELECT enabled, scope FROM feature_flags WHERE key = ?',
      args: [TUTOR_FLAG_KEY],
    });
    const row = result.rows[0];
    if (!row) return false;
    if (Number(row.enabled) !== 1) return false;
    const scope = row.scope === null || row.scope === undefined ? '' : String(row.scope).trim().toLowerCase();
    return scope === '' || scope === 'global' || scope === 'all';
  } catch {
    return false;
  }
}

// A learner is counted by a hash, so the hint limit never stores a learner id.
export async function pseudonymousKey(uid: string): Promise<string> {
  const bytes = new TextEncoder().encode(`medhora-hint:${uid}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest).slice(0, 16))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function tursoTutorStore(db: Client): TutorStore {
  return {
    async saveExchange(entry: TutorExchangeLog): Promise<void> {
      await db.execute({
        sql: `INSERT INTO tutor_exchanges
              (id, at, request_id, intent, hint_level, status, provider_id, model_version,
               was_blocked, was_fallback, pii_redacted, distress_detected)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          entry.id, entry.at, entry.requestId, entry.intent, entry.hintLevel, entry.status,
          entry.providerId, entry.modelVersion,
          entry.wasBlocked ? 1 : 0, entry.wasFallback ? 1 : 0,
          entry.piiRedacted ? 1 : 0, entry.distressDetected ? 1 : 0,
        ],
      });
    },
    async listExchanges(): Promise<TutorExchangeLog[]> {
      const result = await db.execute({
        sql: `SELECT id, at, request_id, intent, hint_level, status, provider_id, model_version,
                     was_blocked, was_fallback, pii_redacted, distress_detected
              FROM tutor_exchanges ORDER BY at DESC LIMIT 50`,
        args: [],
      });
      return result.rows.map((row) => ({
        id: String(row.id),
        at: String(row.at),
        requestId: String(row.request_id),
        intent: String(row.intent) === 'explain' ? 'explain' : 'hint',
        hintLevel: Number(row.hint_level) as TutorExchangeLog['hintLevel'],
        status: String(row.status) as TutorExchangeLog['status'],
        providerId: String(row.provider_id),
        modelVersion: String(row.model_version),
        wasBlocked: Number(row.was_blocked) === 1,
        wasFallback: Number(row.was_fallback) === 1,
        piiRedacted: Number(row.pii_redacted) === 1,
        distressDetected: Number(row.distress_detected) === 1,
      }));
    },
  };
}

export function tursoTutorLimiter(db: Client, now: () => Date): TutorRateLimiter {
  return {
    async check(key: string): Promise<TutorRateLimitDecision> {
      const since = new Date(now().getTime() - 24 * 60 * 60 * 1000).toISOString();
      const counted = await db.execute({
        sql: 'SELECT COUNT(*) AS calls FROM tutor_hint_calls WHERE caller_key = ? AND called_at >= ?',
        args: [key, since],
      });
      const calls = Number(counted.rows[0]?.calls ?? 0);
      if (calls >= MAX_HINTS_PER_DAY) return { allowed: false, retryAfterMs: 60 * 60 * 1000 };
      await db.execute({
        sql: 'INSERT INTO tutor_hint_calls (caller_key, called_at) VALUES (?, ?)',
        args: [key, now().toISOString()],
      });
      return { allowed: true, retryAfterMs: 0 };
    },
  };
}

export function hintLeaksAnswer(text: string, answer: string): boolean {
  const trimmedAnswer = answer.trim();
  if (!trimmedAnswer) return false;
  const answerValue = parseValue(trimmedAnswer);
  if (answerValue === null) return text.toLowerCase().includes(trimmedAnswer.toLowerCase());
  const tokens = text.replace(/,/g, '').match(/-?\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?/g) ?? [];
  return tokens.some((token) => {
    const value = parseValue(token);
    return value !== null && Math.abs(value - answerValue) < 1e-6;
  });
}

export type PracticeHintRequest = {
  uid: string;
  attemptId: string;
  question: StepFeedbackQuestion;
  stepFeedback: StepFeedback;
};

// The stored hint is the default. The tutor can replace it only when the flag is
// on, its own leak guard passes, and the call was delivered and logged.
export async function readPracticeHint(db: Client, request: PracticeHintRequest): Promise<PracticeHint> {
  const stored: PracticeHint = { hint: request.stepFeedback.hint, source: 'stored' };
  if (!(await readTutorFlag(db))) return stored;

  try {
    const flags: FlagReader = { isEnabled: () => readTutorFlag(db) };
    const response = await askTutor(
      {
        provider: new DeterministicTutorProvider(),
        store: tursoTutorStore(db),
        flags,
        limiter: tursoTutorLimiter(db, () => new Date()),
        clock: () => new Date(),
      },
      {
        requestId: request.attemptId,
        callerKey: await pseudonymousKey(request.uid),
        intent: 'hint',
        hintLevel: 1,
        question: {
          questionId: request.attemptId,
          prompt: request.question.text,
          canonicalAnswer: request.question.answer,
          hintLadder: { L1: request.stepFeedback.hint },
        },
        learnerMessage: '',
      },
    );
    if (response.status !== 'delivered') return stored;
    const text = response.text.trim();
    if (!text || hintLeaksAnswer(text, request.question.answer)) return stored;
    return { hint: text.slice(0, HINT_MAX_CHARS), source: 'tutor' };
  } catch {
    return stored;
  }
}
