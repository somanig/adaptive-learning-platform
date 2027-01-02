// TASK-050. The tutor entry in the app.
//
// The browser never sends a question, an answer or any personal data: it sends the
// attempt id it is already holding, and the Worker reads the question itself. The
// tutor is off until both the `tutor.enabled` flag and the tutor's own guardian
// consent are on, so both the status and the ask call can answer with a safe refusal.

import type { User } from 'firebase/auth';
import { API_BASE } from './api';

export type TutorAvailability = 'ready' | 'off' | 'no_consent';

export type TutorStatus = {
  enabled: boolean;
  consent: boolean;
  available: boolean;
  reason: TutorAvailability;
};

export type TutorReply = {
  status: string;
  text: string;
  intent: 'hint' | 'explain';
  hintLevel: number;
  wasBlocked: boolean;
  wasFallback: boolean;
  distressDetected: boolean;
  piiRedacted: boolean;
  refusalReason?: string;
};

export type TutorAskOutcome =
  | { kind: 'reply'; reply: TutorReply }
  | { kind: 'refused'; message: string; code?: string }
  | { kind: 'failed' };

const NO_CONSENT_MESSAGE = 'A parent needs to allow tutor hints before they can be used.';
const UNAVAILABLE_MESSAGE = 'The tutor could not be reached. Your hint above still works.';

async function call(user: User, path: string, init: RequestInit): Promise<{ ok: boolean; status: number; body: Record<string, unknown> }> {
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${API_BASE}${path}`, { ...init, headers, cache: 'no-store' });
  let body: Record<string, unknown> = {};
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  return { ok: response.ok, status: response.status, body };
}

function readStatus(body: Record<string, unknown>): TutorStatus | null {
  const reason = body.reason;
  if (reason !== 'ready' && reason !== 'off' && reason !== 'no_consent') return null;
  return {
    enabled: body.enabled === true,
    consent: body.consent === true,
    available: body.available === true,
    reason,
  };
}

export async function loadTutorStatus(user: User): Promise<TutorStatus | null> {
  try {
    const { ok, body } = await call(user, '/api/tutor/status', { method: 'GET' });
    if (!ok) return null;
    return readStatus(body);
  } catch {
    return null;
  }
}

export type TutorAskInput = {
  attemptId: string;
  intent?: 'hint' | 'explain';
  hintLevel?: number;
  learnerMessage?: string;
};

export async function askTutorForQuestion(user: User, input: TutorAskInput): Promise<TutorAskOutcome> {
  try {
    const { ok, body } = await call(user, '/api/tutor/ask', {
      method: 'POST',
      body: JSON.stringify({
        attemptId: input.attemptId,
        intent: input.intent ?? 'hint',
        hintLevel: input.hintLevel ?? 1,
        learnerMessage: input.learnerMessage ?? '',
      }),
    });
    if (body.code === 'TUTOR_CONSENT_REQUIRED') {
      return { kind: 'refused', message: NO_CONSENT_MESSAGE, code: 'TUTOR_CONSENT_REQUIRED' };
    }
    if (!ok) {
      const message = typeof body.error === 'string' && body.error.trim() ? body.error : UNAVAILABLE_MESSAGE;
      return { kind: 'refused', message };
    }
    if (typeof body.text !== 'string' || !body.text.trim()) return { kind: 'failed' };
    return {
      kind: 'reply',
      reply: {
        status: typeof body.status === 'string' ? body.status : 'unknown',
        text: body.text,
        intent: body.intent === 'explain' ? 'explain' : 'hint',
        hintLevel: typeof body.hintLevel === 'number' ? body.hintLevel : 1,
        wasBlocked: body.wasBlocked === true,
        wasFallback: body.wasFallback === true,
        distressDetected: body.distressDetected === true,
        piiRedacted: body.piiRedacted === true,
        ...(typeof body.refusalReason === 'string' ? { refusalReason: body.refusalReason } : {}),
      },
    };
  } catch {
    return { kind: 'failed' };
  }
}

export const TUTOR_MESSAGES = { NO_CONSENT_MESSAGE, UNAVAILABLE_MESSAGE };
