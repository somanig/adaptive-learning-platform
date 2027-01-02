import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

// TASK-056. The practice answer route is exercised through the real Worker, with
// a small in-memory stand-in for Turso. Every behaviour tested here (the withheld
// answer, duplicate protection, the first answer deciding the score, the hint
// fallback) is decided by the route and the step feedback module, not by the fake.

const STUDENT_UID = 'firebase-student-1';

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

type Store = {
  persona: string;
  consent: boolean;
  questionOwner: string;
  questions: Map<string, Row>;
  attempts: Map<string, string>;
  tries: Array<{ attemptId: string; tryNumber: number; uid: string; answer: string; outcome: string }>;
  triesTable: boolean;
  ledger: Array<{ uid: string; source: string; sourceRef: string; amount: number }>;
  flagTable: 'missing' | 'off' | 'on';
};

function freshStore(): Store {
  return {
    persona: 'student',
    consent: true,
    questionOwner: STUDENT_UID,
    questions: new Map([['attempt-1', { uid: STUDENT_UID, curriculum_id: 'maths-p4', question_json: JSON.stringify(QUESTION) }]]),
    attempts: new Map(),
    tries: [],
    triesTable: true,
    ledger: [],
    flagTable: 'missing',
  };
}

let store = freshStore();

function noSuchTable(name: string): Error {
  return new Error(`SQLITE_ERROR: no such table: ${name}`);
}

async function execute(statement: Statement) {
  const sql = statement.sql;
  const args = statement.args ?? [];

  if (sql.includes('FROM medhora_profiles')) return { rows: [{ persona: store.persona }], rowsAffected: 0 };
  if (sql.includes('FROM guardian_links gl')) return { rows: store.consent ? [{ 1: 1 }] : [], rowsAffected: 0 };
  if (sql.includes('FROM practice_questions')) {
    const attemptId = String(args[0]);
    const row = store.questions.get(attemptId);
    return { rows: row ? [{ ...row }] : [], rowsAffected: 0 };
  }
  if (sql.includes('SELECT outcome FROM practice_attempts')) {
    const outcome = store.attempts.get(String(args[0]));
    return { rows: outcome ? [{ outcome }] : [], rowsAffected: 0 };
  }
  if (sql.includes('INSERT INTO practice_attempts')) {
    const attemptId = String(args[0]);
    if (store.attempts.has(attemptId)) throw new Error('UNIQUE constraint failed: practice_attempts.id');
    store.attempts.set(attemptId, String(args[6]));
    return { rows: [], rowsAffected: 1 };
  }
  if (sql.includes('FROM practice_answer_tries')) {
    if (!store.triesTable) throw noSuchTable('practice_answer_tries');
    const attemptId = String(args[0]);
    const uid = String(args[1]);
    return {
      rows: store.tries
        .filter((row) => row.attemptId === attemptId && row.uid === uid)
        .sort((left, right) => left.tryNumber - right.tryNumber)
        .map((row) => ({ try_number: row.tryNumber, answer_text: row.answer, outcome: row.outcome })),
      rowsAffected: 0,
    };
  }
  if (sql.includes('INSERT INTO practice_answer_tries')) {
    if (!store.triesTable) throw noSuchTable('practice_answer_tries');
    const attemptId = String(args[0]);
    const tryNumber = Number(args[1]);
    if (store.tries.some((row) => row.attemptId === attemptId && row.tryNumber === tryNumber)) {
      throw new Error('UNIQUE constraint failed: practice_answer_tries');
    }
    store.tries.push({ attemptId, tryNumber, uid: String(args[2]), answer: String(args[3]), outcome: String(args[4]) });
    return { rows: [], rowsAffected: 1 };
  }
  if (sql.includes('FROM feature_flags')) {
    if (store.flagTable === 'missing') throw noSuchTable('feature_flags');
    return { rows: [{ enabled: store.flagTable === 'on' ? 1 : 0, scope: 'admin' }], rowsAffected: 0 };
  }
  if (sql.includes('FROM tutor_hint_calls')) throw noSuchTable('tutor_hint_calls');
  if (sql.includes('INSERT INTO tutor_hint_calls')) throw noSuchTable('tutor_hint_calls');
  if (sql.includes('INSERT INTO tutor_exchanges')) throw noSuchTable('tutor_exchanges');
  if (sql.includes('INSERT OR IGNORE INTO points_wallet')) return { rows: [], rowsAffected: 1 };
  if (sql.includes('INSERT INTO points_ledger')) {
    const exists = store.ledger.some((entry) => entry.uid === String(args[1]) && entry.source === String(args[3]) && entry.sourceRef === String(args[4]));
    if (!exists) {
      store.ledger.push({ uid: String(args[1]), source: String(args[3]), sourceRef: String(args[4]), amount: Number(args[2]) });
    }
    return { rows: [], rowsAffected: exists ? 0 : 1 };
  }
  if (sql.includes('UPDATE points_wallet')) return { rows: [], rowsAffected: 1 };
  if (sql.includes('SELECT balance, lifetime_earned, lifetime_spent FROM points_wallet')) {
    const balance = store.ledger.reduce((total, entry) => total + entry.amount, 0);
    return { rows: [{ balance, lifetime_earned: balance, lifetime_spent: 0 }], rowsAffected: 0 };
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
  if (token === 'other-student-token') return 'firebase-student-2';
  throw new Error('Invalid token');
});

function answerRequest(body: Row) {
  return new Request('https://medhora.test/api/practice/answer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
    body: JSON.stringify(body),
  });
}

type AnswerBody = {
  outcome: string;
  retry: boolean;
  tries: number;
  duplicate: boolean;
  correctAnswer?: string;
  steps?: string[];
  stepFeedback?: { stepIndex: number; stepCount: number; stepText: string | null; hint: string };
  hint?: string;
  hintSource?: string;
  pointsAwarded?: number;
};

async function submit(answer: string, attemptId = 'attempt-1'): Promise<{ status: number; body: AnswerBody }> {
  const response = await worker.fetch(answerRequest({ attemptId, answer }), env);
  return { status: response.status, body: await response.json() as AnswerBody };
}

describe('MEDHORA practice answer with step feedback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store = freshStore();
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  });

  it('refuses a non-student account', async () => {
    store.persona = 'parent';
    const { status } = await submit('4');
    expect(status).toBe(403);
  });

  it('refuses an answer without guardian consent', async () => {
    store.consent = false;
    const { status, body } = await submit('4');
    expect(status).toBe(403);
    expect(body).toMatchObject({ code: 'CONSENT_REQUIRED' });
    expect(store.attempts.size).toBe(0);
  });

  it('refuses a question that belongs to another child', async () => {
    const response = await worker.fetch(
      new Request('https://medhora.test/api/practice/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer other-student-token' },
        body: JSON.stringify({ attemptId: 'attempt-1', answer: '4' }),
      }),
      env,
    );
    expect(response.status).toBe(404);
    expect(store.attempts.size).toBe(0);
  });

  it('names the step and gives one hint on a wrong first answer, and withholds the answer', async () => {
    const { status, body } = await submit('4');
    expect(status).toBe(200);
    expect(body.outcome).toBe('incorrect');
    expect(body.retry).toBe(true);
    expect(body.tries).toBe(1);
    expect(body.correctAnswer).toBeUndefined();
    expect(body.steps).toBeUndefined();
    expect(body.stepFeedback?.stepIndex).toBeGreaterThanOrEqual(1);
    expect(body.stepFeedback?.stepCount).toBe(2);
    expect(body.hint && body.hint.length > 0).toBe(true);
    expect(body.hintSource).toBe('stored');
    // The answer must not appear in the step, the hint or the step number line.
    for (const text of [body.hint ?? '', body.stepFeedback?.stepText ?? '']) {
      expect(text).not.toMatch(/\b5\b/);
    }
    expect(store.attempts.get('attempt-1')).toBe('incorrect');
  });

  it('ignores a duplicate submit: one try, one points row, the same reply', async () => {
    const first = await submit('4');
    const second = await submit('4');
    expect(second.status).toBe(200);
    expect(second.body.duplicate).toBe(true);
    expect(second.body.tries).toBe(1);
    expect(second.body.retry).toBe(true);
    expect(second.body.correctAnswer).toBeUndefined();
    expect(first.body.stepFeedback?.stepIndex).toBe(second.body.stepFeedback?.stepIndex);
    expect(store.tries).toHaveLength(1);
    expect(store.ledger).toHaveLength(1);
  });

  it('shows the answer after the second try and keeps the first answer as the recorded outcome', async () => {
    await submit('4');
    const second = await submit('6');
    expect(second.body.retry).toBe(false);
    expect(second.body.tries).toBe(2);
    expect(second.body.correctAnswer).toBe('5');
    expect(second.body.steps).toEqual(QUESTION.steps);
    expect(store.attempts.get('attempt-1')).toBe('incorrect');
    expect(store.tries).toHaveLength(2);
  });

  it('does not change the recorded outcome or pay again when the retry is right', async () => {
    await submit('4');
    const second = await submit('5');
    expect(second.body.outcome).toBe('correct');
    expect(second.body.retry).toBe(false);
    expect(second.body.correctAnswer).toBe('5');
    expect(store.attempts.get('attempt-1')).toBe('incorrect');
    expect(store.ledger).toHaveLength(1);
  });

  it('awards points once for a correct first answer', async () => {
    const { body } = await submit('5');
    expect(body.outcome).toBe('correct');
    expect(body.retry).toBe(false);
    expect(body.correctAnswer).toBe('5');
    expect(body.pointsAwarded).toBe(10);
    expect(store.ledger).toHaveLength(1);
    const repeat = await submit('5');
    expect(repeat.body.duplicate).toBe(true);
    expect(store.ledger).toHaveLength(1);
  });

  it('still shows the answer at once when the add-only tries table is not on the database', async () => {
    store.triesTable = false;
    const { body } = await submit('4');
    expect(body.outcome).toBe('incorrect');
    expect(body.retry).toBe(false);
    expect(body.correctAnswer).toBe('5');
    expect(body.steps).toEqual(QUESTION.steps);
  });

  it('keeps the stored hint when the tutor flag is on but the tutor tables are missing', async () => {
    store.flagTable = 'on';
    const { body } = await submit('4');
    expect(body.hintSource).toBe('stored');
    expect(body.hint && body.hint.length > 0).toBe(true);
  });

  it('keeps the stored hint when the tutor flag is off', async () => {
    store.flagTable = 'off';
    const { body } = await submit('4');
    expect(body.hintSource).toBe('stored');
  });
});
