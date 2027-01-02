// TASK-050. The one place that reads the tutor flag, the tutor's own consent
// scope, the exchange log and the call counter. The small hint on a wrong answer
// (TASK-056) and the tutor entry share this wiring, so both fail closed the same
// way: a missing table, a missing row or a failed query means no tutor.

import type { Client } from '@libsql/client/web';
import type { TutorDeps } from '../../api/tutor/service';
import { DeterministicTutorProvider } from '../../api/tutor/providers';
import type { FlagReader, TutorRateLimitDecision, TutorRateLimiter, TutorStore } from '../../api/tutor/ports';
import type { TutorExchangeLog } from '../../api/tutor/types';

export const TUTOR_FLAG_KEY = 'tutor.enabled';
export const MAX_TUTOR_CALLS_PER_DAY = 20;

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

// A learner is counted by a hash, so neither the counter nor the log stores a
// learner id. The small hint and the tutor entry share one daily budget per child.
export async function pseudonymousKey(uid: string): Promise<string> {
  const bytes = new TextEncoder().encode(`medhora-hint:${uid}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest).slice(0, 16))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

// The tutor's own scope. It counts only while the guardian link is active and the
// grant has not been withdrawn, so a withdrawn tutor scope stops the tutor even
// when practice consent is still on.
export async function hasTutorConsent(db: Client, learnerUid: string): Promise<boolean> {
  try {
    const res = await db.execute({
      sql: `SELECT 1 FROM guardian_links gl
            JOIN tutor_consents tc
              ON tc.learner_id = gl.learner_id AND tc.guardian_user_id = gl.guardian_user_id
            WHERE gl.learner_id = ? AND gl.status = 'active' AND tc.withdrawn_at IS NULL
            LIMIT 1`,
      args: [learnerUid],
    });
    return res.rows.length > 0;
  } catch {
    return false;
  }
}

export async function grantTutorConsent(db: Client, guardianUid: string, learnerUid: string): Promise<void> {
  await db.execute({
    sql: `INSERT INTO tutor_consents (learner_id, guardian_user_id) VALUES (?, ?)
          ON CONFLICT (learner_id, guardian_user_id)
          DO UPDATE SET granted_at = datetime('now'), withdrawn_at = NULL`,
    args: [learnerUid, guardianUid],
  });
}

export async function withdrawTutorConsent(db: Client, guardianUid: string, learnerUid: string): Promise<void> {
  await db.execute({
    sql: `UPDATE tutor_consents SET withdrawn_at = datetime('now')
          WHERE learner_id = ? AND guardian_user_id = ? AND withdrawn_at IS NULL`,
    args: [learnerUid, guardianUid],
  });
}

const NAME_PLACEHOLDER = '[name]';

// A child may type their own name, and a question could carry one. The child's own
// name is removed before the prompt is built. Emails, phone numbers and NRIC/FIN are
// removed by the tutor module's own screen; a name that is not the child's own and
// is not an email is out of reach of both, so the questions stay free of names.
export function redactOwnName(text: string, fullName: string | null): string {
  if (!text) return text;
  const parts = new Set<string>();
  const trimmed = (fullName ?? '').trim();
  if (trimmed.length >= 3) parts.add(trimmed);
  for (const word of trimmed.split(/\s+/)) {
    if (word.length >= 3) parts.add(word);
  }
  let out = text;
  for (const part of parts) {
    const escaped = part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), NAME_PLACEHOLDER);
  }
  return out;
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

export function tursoTutorLimiter(db: Client, now: () => Date = () => new Date()): TutorRateLimiter {
  return {
    async check(key: string): Promise<TutorRateLimitDecision> {
      const since = new Date(now().getTime() - 24 * 60 * 60 * 1000).toISOString();
      const counted = await db.execute({
        sql: 'SELECT COUNT(*) AS calls FROM tutor_hint_calls WHERE caller_key = ? AND called_at >= ?',
        args: [key, since],
      });
      const calls = Number(counted.rows[0]?.calls ?? 0);
      if (calls >= MAX_TUTOR_CALLS_PER_DAY) return { allowed: false, retryAfterMs: 60 * 60 * 1000 };
      await db.execute({
        sql: 'INSERT INTO tutor_hint_calls (caller_key, called_at) VALUES (?, ?)',
        args: [key, now().toISOString()],
      });
      return { allowed: true, retryAfterMs: 0 };
    },
  };
}

export function buildTutorDeps(db: Client, clock: () => Date = () => new Date()): TutorDeps {
  const flags: FlagReader = { isEnabled: () => readTutorFlag(db) };
  return {
    provider: new DeterministicTutorProvider(),
    store: tursoTutorStore(db),
    flags,
    limiter: tursoTutorLimiter(db, clock),
    clock,
  };
}
