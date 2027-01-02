import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';
import { SAFE_FALLBACK_HINTS } from '../../api/tutor/hints';
import { DISTRESS_MESSAGE } from '../../api/tutor/safety';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

// TASK-076. The doubt box is exercised through the real Worker with a small
// in-memory stand-in for Turso. The behaviours tested here (the safe hint, the
// redaction, the distress flag, one row per request, the reviewer queue being
// reviewer-only, and the child's own list) are decided by the worker module.

const STUDENT_UID = 'firebase-student-1';
const OTHER_STUDENT_UID = 'firebase-student-2';
const REVIEWER_UID = 'firebase-reviewer-1';

const QUESTION = { text: 'What is 2 + 3?', answer: '5', format: 'numeric', steps: [] };

type DoubtRow = {
  id: string;
  uid: string;
  request_id: string;
  attempt_id: string | null;
  topic: string;
  question_text: string;
  learner_message: string;
  hint_text: string;
  hint_source: string;
  safety_flag: number;
  status: string;
  reply_text: string | null;
  reviewed_by_ref: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

type Statement = { sql: string; args?: unknown[] };

function freshStore() {
  return {
    persona: 'student',
    consent: true,
    roles: new Map<string, string>([[REVIEWER_UID, 'reviewer'], [STUDENT_UID, 'student']]),
    questions: new Map<string, { uid: string; question_json: string }>([
      ['attempt-1', { uid: STUDENT_UID, question_json: JSON.stringify(QUESTION) }],
    ]),
    flag: 'off' as 'missing' | 'off' | 'on',
    doubts: [] as DoubtRow[],
    tutorCalls: 0,
    hintCalls: 0,
  };
}

let store = freshStore();

async function execute(statement: Statement) {
  const sql = statement.sql;
  const args = (statement.args ?? []) as unknown[];

  if (sql.includes('FROM medhora_profiles')) return { rows: [{ persona: store.persona }], rowsAffected: 0 };
  if (sql.includes('FROM guardian_links gl')) return { rows: store.consent ? [{ 1: 1 }] : [], rowsAffected: 0 };
  if (sql.includes('SELECT role, enabled FROM users')) {
    const role = store.roles.get(String(args[0]));
    return { rows: role ? [{ role, enabled: 1 }] : [], rowsAffected: 0 };
  }
  if (sql.includes('FROM practice_questions')) {
    const row = store.questions.get(String(args[0]));
    return { rows: row ? [{ ...row }] : [], rowsAffected: 0 };
  }
  if (sql.includes('FROM feature_flags')) {
    if (store.flag === 'missing') throw new Error('SQLITE_ERROR: no such table: feature_flags');
    return { rows: [{ enabled: store.flag === 'on' ? 1 : 0, scope: 'global' }], rowsAffected: 0 };
  }
  if (sql.includes('INSERT INTO tutor_exchanges')) { store.tutorCalls += 1; return { rows: [], rowsAffected: 1 }; }
  if (sql.includes('FROM tutor_hint_calls')) return { rows: [], rowsAffected: 0 };
  if (sql.includes('INSERT INTO tutor_hint_calls')) { store.hintCalls += 1; return { rows: [], rowsAffected: 1 }; }

  if (sql.includes('SELECT COUNT(*) AS total FROM student_doubts')) {
    const uid = String(args[0]);
    const since = String(args[1]);
    const total = store.doubts.filter((row) => row.uid === uid && row.created_at >= since).length;
    return { rows: [{ total }], rowsAffected: 0 };
  }
  if (sql.includes('INSERT INTO student_doubts')) {
    const [id, uid, requestId, attemptId, topic, questionText, message, hint, source, safety, createdAt, updatedAt] = args;
    const exists = store.doubts.some((row) => row.uid === String(uid) && row.request_id === String(requestId));
    if (exists) return { rows: [], rowsAffected: 0 };
    store.doubts.push({
      id: String(id),
      uid: String(uid),
      request_id: String(requestId),
      attempt_id: attemptId === null ? null : String(attemptId),
      topic: String(topic),
      question_text: String(questionText),
      learner_message: String(message),
      hint_text: String(hint),
      hint_source: String(source),
      safety_flag: Number(safety),
      status: 'open',
      reply_text: null,
      reviewed_by_ref: null,
      reviewed_at: null,
      created_at: String(createdAt),
      updated_at: String(updatedAt),
    });
    return { rows: [], rowsAffected: 1 };
  }
  if (sql.includes('FROM student_doubts') && sql.includes('request_id = ?')) {
    const row = store.doubts.find((item) => item.uid === String(args[0]) && item.request_id === String(args[1]));
    return { rows: row ? [{ ...row }] : [], rowsAffected: 0 };
  }
  if (sql.includes('FROM student_doubts') && sql.includes("status = 'open'")) {
    const limit = Number(args[0]);
    const rows = store.doubts
      .filter((row) => row.status === 'open')
      .sort((left, right) => (right.safety_flag - left.safety_flag) || left.created_at.localeCompare(right.created_at))
      .slice(0, limit);
    return { rows: rows.map((row) => ({ ...row })), rowsAffected: 0 };
  }
  if (sql.includes('FROM student_doubts') && sql.includes('WHERE uid = ?')) {
    const uid = String(args[0]);
    const limit = Number(args[1]);
    const rows = store.doubts
      .filter((row) => row.uid === uid)
      .sort((left, right) => right.created_at.localeCompare(left.created_at))
      .slice(0, limit);
    return { rows: rows.map((row) => ({ ...row })), rowsAffected: 0 };
  }
  if (sql.includes('FROM student_doubts') && sql.includes('WHERE id = ?')) {
    const row = store.doubts.find((item) => item.id === String(args[0]));
    return { rows: row ? [{ ...row }] : [], rowsAffected: 0 };
  }
  if (sql.includes('UPDATE student_doubts')) {
    const [status, reply, actorRef, reviewedAt, updatedAt, id] = args;
    const row = store.doubts.find((item) => item.id === String(id));
    if (!row) return { rows: [], rowsAffected: 0 };
    if (sql.includes("status = 'open'") && row.status !== 'open') return { rows: [], rowsAffected: 0 };
    row.status = String(status);
    row.reply_text = reply === null ? null : String(reply);
    row.reviewed_by_ref = String(actorRef);
    row.reviewed_at = String(reviewedAt);
    row.updated_at = String(updatedAt);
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
  if (token === 'other-student-token') return OTHER_STUDENT_UID;
  if (token === 'reviewer-token') return REVIEWER_UID;
  if (token === 'admin-token') return 'firebase-admin-1';
  throw new Error('Invalid token');
});

type DoubtBody = {
  duplicate?: boolean;
  doubt?: {
    id: string; topic: string; attemptId: string | null; questionText: string; message: string;
    hint: string; hintSource: string; safetyFlag: boolean; status: string; reply: string | null;
    actorRef?: string;
  };
  doubts?: Array<{ id: string; hint: string; status: string; reply: string | null; safetyFlag: boolean; actorRef?: string }>;
  error?: string;
  code?: string;
};

function doubtRequest(body: unknown, token = 'student-token', path = '/api/me/doubts', method = 'POST') {
  return new Request(`https://medhora.test${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
  });
}

async function ask(body: unknown, token = 'student-token') {
  const response = await worker.fetch(doubtRequest(body, token), env);
  return { status: response.status, body: await response.json() as DoubtBody };
}

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    requestId: 'req-1',
    topic: 'fractions',
    attemptId: 'attempt-1',
    message: 'I do not understand the second step.',
    ...overrides,
  };
}

describe('MEDHORA student doubt box route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store = freshStore();
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  });

  it('refuses a request with no signed-in account', async () => {
    const response = await worker.fetch(new Request('https://medhora.test/api/me/doubts', { method: 'GET' }), env);
    expect(response.status).toBe(401);
  });

  it('refuses an account that is not a student', async () => {
    store.persona = 'parent';
    const { status } = await ask(validBody());
    expect(status).toBe(403);
    expect(store.doubts).toHaveLength(0);
  });

  it('refuses a student whose guardian has not given consent', async () => {
    store.consent = false;
    const { status, body } = await ask(validBody());
    expect(status).toBe(403);
    expect(body.code).toBe('CONSENT_REQUIRED');
    expect(store.doubts).toHaveLength(0);
  });

  it('stores the doubt and gives the safe static hint while the tutor flag is off', async () => {
    store.flag = 'off';
    const { status, body } = await ask(validBody());
    expect(status).toBe(200);
    expect(body.doubt).toMatchObject({
      hintSource: 'fallback',
      safetyFlag: false,
      status: 'open',
      message: 'I do not understand the second step.',
    });
    expect(body.doubt?.hint).toBe(SAFE_FALLBACK_HINTS[0]);
    expect(store.doubts).toHaveLength(1);
    expect(store.tutorCalls).toBe(0);
  });

  it('takes the question text from the stored question, not from the browser', async () => {
    const { status, body } = await ask(validBody({ questionText: 'A different question the browser made up' }));
    expect(status).toBe(200);
    expect(body.doubt?.questionText).toBe(QUESTION.text);
    expect(store.doubts[0]?.question_text).toBe(QUESTION.text);
  });

  it('uses the tutor hint when the tutor flag is on', async () => {
    store.flag = 'on';
    const { status, body } = await ask(validBody());
    expect(status).toBe(200);
    expect(body.doubt?.hintSource).toBe('tutor');
    expect(store.tutorCalls).toBe(1);
  });

  it('removes personal data before the doubt is stored', async () => {
    const { status, body } = await ask(validBody({
      message: 'My email is child@example.com and my phone is +65 9123 4567. I need help with step two.',
    }));
    expect(status).toBe(200);
    expect(body.doubt?.message).not.toContain('child@example.com');
    expect(body.doubt?.message).toContain('[redacted-email]');
    expect(body.doubt?.message).toContain('[redacted-phone]');
    expect(store.doubts[0]?.learner_message).not.toContain('9123');
  });

  it('gives the calm message, flags the doubt and never calls the tutor for a distress message', async () => {
    store.flag = 'on';
    const { status, body } = await ask(validBody({ message: 'I want to die and I am scared at home' }));
    expect(status).toBe(200);
    expect(body.doubt).toMatchObject({ hintSource: 'safety', safetyFlag: true });
    expect(body.doubt?.hint).toBe(DISTRESS_MESSAGE);
    expect(store.tutorCalls).toBe(0);
    expect(store.doubts[0]?.safety_flag).toBe(1);
  });

  it('keeps one row when the same request is submitted twice', async () => {
    const first = await ask(validBody());
    const second = await ask(validBody());
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body.duplicate).toBe(true);
    expect(second.body.doubt?.id).toBe(first.body.doubt?.id);
    expect(store.doubts).toHaveLength(1);
  });

  it('rejects a message that is too short or too long', async () => {
    const tooShort = await ask(validBody({ message: 'hi' }));
    const tooLong = await ask(validBody({ message: 'a'.repeat(501) }));
    expect(tooShort.status).toBe(400);
    expect(tooLong.status).toBe(400);
    expect(store.doubts).toHaveLength(0);
  });

  it('rejects a missing topic', async () => {
    const { status } = await ask(validBody({ topic: '' }));
    expect(status).toBe(400);
  });

  it('refuses a question that belongs to another child', async () => {
    store.questions.set('attempt-1', { uid: OTHER_STUDENT_UID, question_json: JSON.stringify(QUESTION) });
    const { status } = await ask(validBody());
    expect(status).toBe(404);
    expect(store.doubts).toHaveLength(0);
  });

  it('stops a child after ten doubts in a day', async () => {
    for (let index = 0; index < 10; index += 1) {
      await ask(validBody({ requestId: `req-${index}` }));
    }
    const eleventh = await ask(validBody({ requestId: 'req-eleven' }));
    expect(eleventh.status).toBe(429);
    expect(eleventh.body.code).toBe('DOUBT_LIMIT_REACHED');
    expect(store.doubts).toHaveLength(10);
  });

  it('lists only the child’s own doubts', async () => {
    await ask(validBody({ requestId: 'req-1' }));
    store.doubts.push({
      ...store.doubts[0]!,
      id: 'other-doubt',
      uid: OTHER_STUDENT_UID,
      request_id: 'req-other',
      learner_message: 'Another child’s private question.',
    });

    const response = await worker.fetch(doubtRequest(undefined, 'student-token', '/api/me/doubts', 'GET'), env);
    const body = await response.json() as DoubtBody;
    expect(response.status).toBe(200);
    expect(body.doubts).toHaveLength(1);
    expect(JSON.stringify(body)).not.toContain('Another child');
  });

  it('keeps the reviewer doubt queue away from students', async () => {
    const response = await worker.fetch(doubtRequest(undefined, 'student-token', '/api/review-doubts', 'GET'), env);
    expect(response.status).toBe(403);
  });

  it('shows a reviewer the open doubts with safety first and no identity', async () => {
    await ask(validBody({ requestId: 'req-1', message: 'Please help with step two.' }));
    await ask(validBody({ requestId: 'req-2', message: 'I am scared at home' }));
    await ask(validBody({ requestId: 'req-3', attemptId: null, message: 'Another child question.' }), 'other-student-token');

    const response = await worker.fetch(doubtRequest(undefined, 'reviewer-token', '/api/review-doubts', 'GET'), env);
    const body = await response.json() as DoubtBody;
    expect(response.status).toBe(200);
    expect(body.doubts).toHaveLength(3);
    expect(body.doubts?.[0]?.safetyFlag).toBe(true);
    const text = JSON.stringify(body);
    expect(text).not.toContain(STUDENT_UID);
    expect(text).not.toContain(OTHER_STUDENT_UID);
    expect(text).not.toContain('firebase-student');
    for (const doubt of body.doubts ?? []) expect(doubt.actorRef).toMatch(/^[0-9A-F]{8}$/);
  });

  it('lets a reviewer reply and the child sees the reply', async () => {
    const created = await ask(validBody());
    const doubtId = created.body.doubt!.id;

    const reply = await worker.fetch(
      doubtRequest({ reply: 'Look at the first step again, then add the parts.' }, 'reviewer-token', `/api/review-doubts/${doubtId}`),
      env,
    );
    expect(reply.status).toBe(200);
    const replyBody = await reply.json() as DoubtBody;
    expect(replyBody.doubt).toMatchObject({ status: 'answered', reply: 'Look at the first step again, then add the parts.' });

    const mine = await worker.fetch(doubtRequest(undefined, 'student-token', '/api/me/doubts', 'GET'), env);
    const mineBody = await mine.json() as DoubtBody;
    expect(mineBody.doubts?.[0]).toMatchObject({
      status: 'answered',
      reply: 'Look at the first step again, then add the parts.',
    });
    expect(store.doubts[0]?.reviewed_by_ref).toMatch(/^[0-9A-F]{8}$/);
  });

  it('closes a doubt without a reply', async () => {
    const created = await ask(validBody());
    const doubtId = created.body.doubt!.id;
    const closed = await worker.fetch(
      doubtRequest({ close: true }, 'reviewer-token', `/api/review-doubts/${doubtId}`),
      env,
    );
    expect(closed.status).toBe(200);
    expect(store.doubts[0]?.status).toBe('closed');

    const queue = await worker.fetch(doubtRequest(undefined, 'reviewer-token', '/api/review-doubts', 'GET'), env);
    const queueBody = await queue.json() as DoubtBody;
    expect(queueBody.doubts).toHaveLength(0);
  });

  it('never rewrites a doubt that is already settled', async () => {
    const created = await ask(validBody());
    const doubtId = created.body.doubt!.id;
    const first = await worker.fetch(
      doubtRequest({ reply: 'Look at the first step again, then add the parts.' }, 'reviewer-token', `/api/review-doubts/${doubtId}`),
      env,
    );
    expect(first.status).toBe(200);

    // Two reviewers can hold the same list, so the second answer is refused and the
    // reply the child already sees is kept.
    const second = await worker.fetch(
      doubtRequest({ reply: 'A different answer.' }, 'reviewer-token', `/api/review-doubts/${doubtId}`),
      env,
    );
    expect(second.status).toBe(409);
    const closed = await worker.fetch(
      doubtRequest({ close: true }, 'reviewer-token', `/api/review-doubts/${doubtId}`),
      env,
    );
    expect(closed.status).toBe(409);
    expect(store.doubts[0]).toMatchObject({
      status: 'answered',
      reply_text: 'Look at the first step again, then add the parts.',
    });
  });

  it('answers only the http methods the routes serve', async () => {
    const created = await ask(validBody());
    const doubtId = created.body.doubt!.id;
    const list = await worker.fetch(
      doubtRequest(undefined, 'reviewer-token', '/api/review-doubts', 'DELETE'),
      env,
    );
    expect(list.status).toBe(405);
    const item = await worker.fetch(
      doubtRequest(undefined, 'reviewer-token', `/api/review-doubts/${doubtId}`, 'DELETE'),
      env,
    );
    expect(item.status).toBe(405);
    expect(store.doubts[0]?.status).toBe('open');
  });

  it('refuses a reviewer response with no reply and no close', async () => {
    const created = await ask(validBody());
    const doubtId = created.body.doubt!.id;
    const response = await worker.fetch(
      doubtRequest({ reply: '   ' }, 'reviewer-token', `/api/review-doubts/${doubtId}`),
      env,
    );
    expect(response.status).toBe(400);
    expect(store.doubts[0]?.status).toBe('open');
  });

  it('refuses a doubt id that does not exist', async () => {
    const response = await worker.fetch(
      doubtRequest({ reply: 'A helpful reply.' }, 'reviewer-token', '/api/review-doubts/does-not-exist'),
      env,
    );
    expect(response.status).toBe(404);
  });
});
