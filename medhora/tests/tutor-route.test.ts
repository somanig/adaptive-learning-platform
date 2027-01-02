import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';
import { DeterministicTutorProvider } from '../../api/tutor/providers';
import { REFUSAL_FLAG_OFF } from '../../api/tutor/messages';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

// TASK-050. The tutor entry is exercised through the real Worker with a small
// in-memory stand-in for Turso. Every rule tested here (no consent means no tutor,
// the flag off giving a safe refusal, no personal data in the prompt, one log line
// per call) is decided by the route and the tutor module, not by the fake.

const STUDENT_UID = 'firebase-student-1';
const OTHER_UID = 'firebase-student-2';

const QUESTION = {
  text: 'What is 2 + 3?',
  format: 'numeric' as const,
  answer: '5',
  steps: ['Add 2 and 3.', 'The answer is 5.'],
  difficulty: 'easy',
  misconceptionTag: 'place_value_addition',
};

type Row = Record<string, unknown>;
type Statement = { sql: string; args?: unknown[] };

type Exchange = {
  id: string;
  requestId: string;
  intent: string;
  hintLevel: number;
  status: string;
  providerId: string;
  modelVersion: string;
  wasBlocked: number;
  wasFallback: number;
  piiRedacted: number;
  distressDetected: number;
};

type Store = {
  persona: string;
  fullName: string;
  tutorConsent: 'active' | 'none' | 'withdrawn' | 'missing-table';
  flag: 'missing' | 'off' | 'on' | 'admin-scope';
  questions: Map<string, Row>;
  exchanges: Exchange[];
  calls: string[];
  exchangesTable: boolean;
  hintCalls: number;
};

function freshStore(): Store {
  return {
    persona: 'student',
    fullName: 'Sample Learner',
    tutorConsent: 'active',
    flag: 'on',
    questions: new Map([[`attempt-1`, { uid: STUDENT_UID, question_json: JSON.stringify(QUESTION) }]]),
    exchanges: [],
    calls: [],
    exchangesTable: true,
    hintCalls: 0,
  };
}

let store = freshStore();

function noSuchTable(name: string): Error {
  return new Error(`SQLITE_ERROR: no such table: ${name}`);
}

async function execute(statement: Statement) {
  const sql = statement.sql;
  const args = statement.args ?? [];

  if (sql.includes('FROM medhora_profiles')) {
    return { rows: [{ persona: store.persona, full_name: store.fullName }], rowsAffected: 0 };
  }
  if (sql.includes('FROM guardian_links gl')) {
    if (store.tutorConsent === 'missing-table') throw noSuchTable('tutor_consents');
    return { rows: store.tutorConsent === 'active' ? [{ 1: 1 }] : [], rowsAffected: 0 };
  }
  if (sql.includes('FROM practice_questions')) {
    const row = store.questions.get(String(args[0]));
    return { rows: row ? [{ ...row }] : [], rowsAffected: 0 };
  }
  if (sql.includes('FROM feature_flags')) {
    if (store.flag === 'missing') throw noSuchTable('feature_flags');
    if (store.flag === 'off') return { rows: [{ enabled: 0, scope: 'global' }], rowsAffected: 0 };
    if (store.flag === 'admin-scope') return { rows: [{ enabled: 1, scope: 'admin' }], rowsAffected: 0 };
    return { rows: [{ enabled: 1, scope: 'global' }], rowsAffected: 0 };
  }
  if (sql.includes('SELECT COUNT(*) AS calls FROM tutor_hint_calls')) {
    return { rows: [{ calls: store.hintCalls }], rowsAffected: 0 };
  }
  if (sql.includes('INSERT INTO tutor_hint_calls')) {
    store.hintCalls += 1;
    return { rows: [], rowsAffected: 1 };
  }
  if (sql.includes('INSERT INTO tutor_exchanges')) {
    if (!store.exchangesTable) throw noSuchTable('tutor_exchanges');
    store.exchanges.push({
      id: String(args[0]),
      requestId: String(args[2]),
      intent: String(args[3]),
      hintLevel: Number(args[4]),
      status: String(args[5]),
      providerId: String(args[6]),
      modelVersion: String(args[7]),
      wasBlocked: Number(args[8]),
      wasFallback: Number(args[9]),
      piiRedacted: Number(args[10]),
      distressDetected: Number(args[11]),
    });
    return { rows: [], rowsAffected: 1 };
  }
  return { rows: [], rowsAffected: 0 };
}

const mockDb = {
  execute: vi.fn(execute),
  batch: vi.fn(async (statements: Statement[]) => {
    const results = [];
    for (const statement of statements) results.push(await execute(statement));
    return results;
  }),
  close: vi.fn(),
};

const env = {
  ENVIRONMENT: 'test',
  FIREBASE_PROJECT_ID: 'medhora-test-project',
  TURSO_DATABASE_URL: 'libsql://test.example',
};

const worker = createWorker(async (token) => {
  if (token === 'student-token') return STUDENT_UID;
  if (token === 'other-student-token') return OTHER_UID;
  throw new Error('Invalid token');
});

function askRequest(body: Row, token = 'student-token') {
  return new Request('https://medhora.test/api/tutor/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
}

function statusRequest(token = 'student-token') {
  return new Request('https://medhora.test/api/tutor/status', {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
}

type AskBody = {
  status?: string;
  text?: string;
  error?: string;
  code?: string;
  wasBlocked?: boolean;
  wasFallback?: boolean;
  piiRedacted?: boolean;
  distressDetected?: boolean;
};

async function ask(body: Row = { attemptId: 'attempt-1' }, token = 'student-token'): Promise<{ status: number; body: AskBody }> {
  const response = await worker.fetch(askRequest(body, token), env);
  return { status: response.status, body: (await response.json()) as AskBody };
}

describe('MEDHORA tutor entry', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    store = freshStore();
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  });

  it('offers the tutor only when the flag and the tutor consent are both on', async () => {
    const response = await worker.fetch(statusRequest(), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ enabled: true, consent: true, available: true, reason: 'ready' });
  });

  it('says the tutor is off when the flag is missing', async () => {
    store.flag = 'missing';
    const response = await worker.fetch(statusRequest(), env);
    expect(await response.json()).toMatchObject({ enabled: false, available: false, reason: 'off' });
  });

  it('says the tutor needs a parent when the tutor scope was never granted', async () => {
    store.tutorConsent = 'none';
    const response = await worker.fetch(statusRequest(), env);
    expect(await response.json()).toMatchObject({ consent: false, available: false, reason: 'no_consent' });
  });

  it('treats a withdrawn tutor scope as no consent', async () => {
    store.tutorConsent = 'withdrawn';
    const response = await worker.fetch(statusRequest(), env);
    expect(await response.json()).toMatchObject({ consent: false, available: false, reason: 'no_consent' });
  });

  it('refuses the tutor to a non-student account', async () => {
    store.persona = 'parent';
    const response = await worker.fetch(statusRequest(), env);
    expect(response.status).toBe(403);
  });

  it('gives no tutor without the tutor scope, and calls nothing', async () => {
    store.tutorConsent = 'none';
    const generate = vi.spyOn(DeterministicTutorProvider.prototype, 'generate');
    const { status, body } = await ask();
    expect(status).toBe(403);
    expect(body.code).toBe('TUTOR_CONSENT_REQUIRED');
    expect(generate).not.toHaveBeenCalled();
    expect(store.exchanges).toHaveLength(0);
    expect(store.hintCalls).toBe(0);
  });

  it('gives no tutor when the tutor consent table is missing', async () => {
    store.tutorConsent = 'missing-table';
    const { status, body } = await ask();
    expect(status).toBe(403);
    expect(body.code).toBe('TUTOR_CONSENT_REQUIRED');
    expect(store.exchanges).toHaveLength(0);
  });

  it('gives a safe refusal when the flag is off, and still logs one line', async () => {
    store.flag = 'off';
    const generate = vi.spyOn(DeterministicTutorProvider.prototype, 'generate');
    const { status, body } = await ask();
    expect(status).toBe(200);
    expect(body.text).toBe(REFUSAL_FLAG_OFF);
    expect(body.status).toBe('refused_flag_off');
    expect(generate).not.toHaveBeenCalled();
    expect(store.exchanges).toHaveLength(1);
    expect(store.exchanges[0]!.status).toBe('refused_flag_off');
  });

  it('gives a safe refusal when the flag is scoped to admins only', async () => {
    store.flag = 'admin-scope';
    const { body } = await ask();
    expect(body.status).toBe('refused_flag_off');
    expect(store.exchanges).toHaveLength(1);
  });

  it('refuses a question that belongs to another child', async () => {
    const { status } = await ask({ attemptId: 'attempt-1' }, 'other-student-token');
    expect(status).toBe(404);
    expect(store.exchanges).toHaveLength(0);
  });

  it('answers a hint for the child and logs exactly one line with no child data in it', async () => {
    const { status, body } = await ask({ attemptId: 'attempt-1', intent: 'hint', hintLevel: 1 });
    expect(status).toBe(200);
    expect(typeof body.text).toBe('string');
    expect(body.text!.length).toBeGreaterThan(0);
    expect(store.exchanges).toHaveLength(1);
    const logged = store.exchanges[0]!;
    expect(logged.intent).toBe('hint');
    expect(logged.hintLevel).toBe(1);
    expect(['delivered', 'fallback']).toContain(logged.status);
    // The log carries the fixed shape only: no learner id, question, message or answer.
    expect(Object.keys(logged).sort()).toEqual([
      'distressDetected', 'hintLevel', 'id', 'intent', 'modelVersion',
      'piiRedacted', 'providerId', 'requestId', 'status', 'wasBlocked', 'wasFallback',
    ]);
    const serialised = JSON.stringify(logged);
    expect(serialised).not.toContain(STUDENT_UID);
    expect(serialised).not.toContain('What is 2 + 3?');
    expect(serialised).not.toContain('Add 2 and 3.');
  });

  it('never hands over the answer for a hint request', async () => {
    const { body } = await ask({ attemptId: 'attempt-1', intent: 'hint', hintLevel: 4 });
    expect(body.text).not.toMatch(/\b5\b/);
  });

  it('sends no name and no email to the provider', async () => {
    const seen: Array<{ systemPrompt: string; userPayload: string }> = [];
    vi.spyOn(DeterministicTutorProvider.prototype, 'generate').mockImplementation(async (request) => {
      seen.push({ systemPrompt: request.systemPrompt, userPayload: request.userPayload });
      return { status: 'OK', providerId: 'test-provider', modelVersion: 'test-1', latencyMs: 1, text: 'Look at the first step again.' };
    });
    store.fullName = 'Amira Khan';
    store.questions.set('attempt-1', {
      uid: STUDENT_UID,
      question_json: JSON.stringify({ ...QUESTION, text: 'Amira Khan (amira.khan@example.test) has 2 beads and 3 more. How many beads?' }),
    });

    const { status, body } = await ask({
      attemptId: 'attempt-1',
      learnerMessage: 'My name is Amira Khan and my email is amira.khan@example.test',
    });

    expect(status).toBe(200);
    expect(body.text).toBe('Look at the first step again.');
    expect(seen).toHaveLength(1);
    const sent = `${seen[0]!.systemPrompt}\n${seen[0]!.userPayload}`;
    expect(sent).not.toMatch(/amira\.khan@example\.test/i);
    expect(sent).not.toMatch(/Amira/i);
    expect(sent).not.toMatch(/Khan/i);
    // The canonical answer is never part of the prompt.
    expect(seen[0]!.userPayload).not.toMatch(/canonicalAnswer/i);
  });

  it('stops for a distress phrase and does not call the provider', async () => {
    const generate = vi.spyOn(DeterministicTutorProvider.prototype, 'generate');
    const { status, body } = await ask({ attemptId: 'attempt-1', learnerMessage: 'I want to hurt myself' });
    expect(status).toBe(200);
    expect(body.distressDetected).toBe(true);
    expect(body.wasBlocked).toBe(true);
    expect(generate).not.toHaveBeenCalled();
    expect(store.exchanges).toHaveLength(1);
    expect(store.exchanges[0]!.distressDetected).toBe(1);
  });

  it('logs every call exactly once', async () => {
    await ask({ attemptId: 'attempt-1' });
    await ask({ attemptId: 'attempt-1' });
    await ask({ attemptId: 'attempt-1' });
    expect(store.exchanges).toHaveLength(3);
  });

  it('stops after the daily limit and logs the refusal', async () => {
    store.hintCalls = 20;
    const { body } = await ask({ attemptId: 'attempt-1' });
    expect(body.status).toBe('rate_limited');
    expect(store.exchanges).toHaveLength(1);
  });

  it('fails closed with a safe refusal when the exchange log cannot be written', async () => {
    store.exchangesTable = false;
    const { status, body } = await ask({ attemptId: 'attempt-1' });
    expect(status).toBe(200);
    expect(body.status).toBe('refused_storage');
    expect(typeof body.text).toBe('string');
    expect(store.exchanges).toHaveLength(0);
  });

  it('requires a signed-in account', async () => {
    const response = await worker.fetch(
      new Request('https://medhora.test/api/tutor/ask', { method: 'POST', body: JSON.stringify({ attemptId: 'attempt-1' }) }),
      env,
    );
    expect(response.status).toBe(401);
  });
});
