import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';
import { MAX_ANSWER_DRAFT, MAX_QUESTION_NUMBER, parseSavedPlace } from '../worker/resume';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const execute = vi.fn();
const close = vi.fn();
const mockDb = { execute, close };
const env = {
  ENVIRONMENT: 'test',
  FIREBASE_PROJECT_ID: 'medhora-pilot-project',
  TURSO_DATABASE_URL: 'libsql://test.example',
};

const worker = createWorker(async (token) => {
  if (token === 'valid-token') return 'firebase-user-123';
  throw new Error('Invalid token');
});

const question = {
  text: 'What is 240 + 60?',
  format: 'numeric',
  answer: '300',
  steps: ['Add the hundreds.', 'Add the tens.'],
  difficulty: 'easy',
  misconceptionTag: 'synthetic',
};

type StubOptions = {
  persona?: string;
  consent?: boolean;
  openTask?: { curriculumId: string; question: unknown } | null;
  storedPlace?: Record<string, unknown> | null;
  topic?: string;
  tableMissing?: boolean;
};

function stubDb(options: StubOptions = {}) {
  const {
    persona = 'student',
    consent = true,
    openTask = { curriculumId: 'maths-4-common-N1', question },
    storedPlace = null,
    topic = 'Numbers up to 100000',
    tableMissing = false,
  } = options;

  execute.mockImplementation(async (arg: { sql: string }) => {
    const sql = String(arg.sql);
    if (sql.includes('FROM medhora_profiles')) {
      return { rows: [{ persona, primary_level: 4, maths_pathway: null }] };
    }
    if (sql.includes('guardian_links')) return { rows: consent ? [{ 1: 1 }] : [] };
    if (sql.includes('FROM practice_questions q')) {
      return openTask
        ? { rows: [{ curriculum_id: openTask.curriculumId, question_json: JSON.stringify(openTask.question) }] }
        : { rows: [] };
    }
    if (sql.includes('FROM curriculum WHERE id = ?')) return { rows: [{ topic }] };
    if (sql.startsWith('SELECT curriculum_id, method')) {
      if (tableMissing) throw new Error('no such table: practice_resume');
      return { rows: storedPlace ? [storedPlace] : [] };
    }
    if (sql.includes('INSERT INTO practice_resume')) {
      if (tableMissing) throw new Error('no such table: practice_resume');
      return { rows: [] };
    }
    if (sql.startsWith('DELETE FROM practice_resume')) {
      if (tableMissing) throw new Error('no such table: practice_resume');
      return { rows: [] };
    }
    return { rows: [] };
  });
}

const storedPlaceRow = {
  curriculum_id: 'maths-4-common-N1',
  method: 'guided',
  question_number: 2,
  attempt_id: 'attempt-7',
  guided_step: 2,
  answer_draft: '30',
  updated_at: '2027-01-02T09:15:00.000Z',
};

function authed(path: string, init: RequestInit = {}) {
  return new Request(`https://medhora.test${path}`, {
    ...init,
    headers: { Authorization: 'Bearer valid-token', 'Content-Type': 'application/json', ...init.headers },
  });
}

function callCount(fragment: string) {
  return execute.mock.calls.filter(([arg]) => String((arg as { sql: string }).sql).includes(fragment)).length;
}

describe('practice place validation', () => {
  it('accepts a complete place and keeps a trimmed draft', () => {
    const parsed = parseSavedPlace({
      attemptId: ' attempt-7 ',
      method: 'guided',
      questionNumber: 2,
      guidedStep: 3,
      answerDraft: '  42  ',
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.place).toMatchObject({
        attemptId: 'attempt-7',
        method: 'guided',
        questionNumber: 2,
        guidedStep: 3,
        answerDraft: '42',
      });
    }
  });

  it('refuses a place without a task, a known method or sane numbers', () => {
    const base = { attemptId: 'attempt-7', method: 'guided', questionNumber: 1, guidedStep: 0 };
    const cases: Record<string, unknown>[] = [
      { ...base, attemptId: '' },
      { ...base, attemptId: 'x'.repeat(129) },
      { ...base, method: 'telepathy' },
      { ...base, method: 7 },
      { ...base, questionNumber: 0 },
      { ...base, questionNumber: MAX_QUESTION_NUMBER + 1 },
      { ...base, questionNumber: 1.5 },
      { ...base, guidedStep: -1 },
      { ...base, guidedStep: 21 },
      { ...base, answerDraft: 42 },
    ];
    for (const body of cases) {
      const parsed = parseSavedPlace(body);
      expect(parsed.ok).toBe(false);
      if (!parsed.ok) expect(parsed.error.length).toBeGreaterThan(0);
    }
    expect(parseSavedPlace(null).ok).toBe(false);
    expect(parseSavedPlace('nope').ok).toBe(false);
  });

  it('cuts a very long draft instead of losing the place', () => {
    const parsed = parseSavedPlace({
      attemptId: 'attempt-7',
      method: 'puzzle',
      questionNumber: 1,
      guidedStep: 0,
      answerDraft: '9'.repeat(MAX_ANSWER_DRAFT + 40),
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.place.answerDraft).toHaveLength(MAX_ANSWER_DRAFT);
  });
});

describe('Medhora Worker practice resume route', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
    stubDb();
  });

  it('rejects a request without an ID token', async () => {
    const response = await worker.fetch(new Request('https://medhora.test/api/me/practice-resume'), env);
    expect(response.status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
  });

  it('requires a student profile and guardian consent', async () => {
    stubDb({ persona: 'parent' });
    expect((await worker.fetch(authed('/api/me/practice-resume'), env)).status).toBe(403);

    stubDb({ consent: false });
    const noConsent = await worker.fetch(authed('/api/me/practice-resume'), env);
    expect(noConsent.status).toBe(403);
    expect(await noConsent.json()).toMatchObject({ code: 'CONSENT_REQUIRED' });
  });

  it('answers with no place when nothing is saved', async () => {
    const response = await worker.fetch(authed('/api/me/practice-resume'), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ place: null });
  });

  it('saves the place against the child and the stored question', async () => {
    const response = await worker.fetch(authed('/api/me/practice-resume', {
      method: 'PUT',
      body: JSON.stringify({ attemptId: 'attempt-7', method: 'guided', questionNumber: 2, guidedStep: 2, answerDraft: '30' }),
    }), env);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ saved: true });
    const insert = execute.mock.calls.find(([arg]) =>
      String((arg as { sql: string }).sql).includes('INSERT INTO practice_resume'));
    const args = (insert?.[0] as { args: unknown[] }).args;
    expect(args[0]).toBe('firebase-user-123');
    expect(args[1]).toBe('maths-4-common-N1');
    expect(args.slice(2)).toEqual(['guided', 2, 'attempt-7', 2, '30', expect.any(String)]);
  });

  it('refuses a place for a task that is not open on this account', async () => {
    stubDb({ openTask: null });
    const response = await worker.fetch(authed('/api/me/practice-resume', {
      method: 'PUT',
      body: JSON.stringify({ attemptId: 'attempt-other', method: 'guided', questionNumber: 1, guidedStep: 0 }),
    }), env);
    expect(response.status).toBe(404);
    expect(callCount('INSERT INTO practice_resume')).toBe(0);
  });

  it('refuses a place with no task or an unknown method', async () => {
    const noTask = await worker.fetch(authed('/api/me/practice-resume', {
      method: 'PUT',
      body: JSON.stringify({ method: 'guided', questionNumber: 1, guidedStep: 0 }),
    }), env);
    const badMethod = await worker.fetch(authed('/api/me/practice-resume', {
      method: 'PUT',
      body: JSON.stringify({ attemptId: 'attempt-7', method: 'telepathy', questionNumber: 1, guidedStep: 0 }),
    }), env);
    expect(noTask.status).toBe(400);
    expect(badMethod.status).toBe(400);
  });

  it('gives back the same task, hint place and answer draft', async () => {
    stubDb({ storedPlace: storedPlaceRow });
    const response = await worker.fetch(authed('/api/me/practice-resume'), env);

    expect(response.status).toBe(200);
    const body = await response.json() as {
      place: {
        topic: string;
        curriculumId: string;
        method: string;
        questionNumber: number;
        guidedStep: number;
        answerDraft: string;
        attemptId: string;
        question: { text: string; steps: string[] };
      };
    };
    expect(body.place).toMatchObject({
      topic: 'Numbers up to 100000',
      curriculumId: 'maths-4-common-N1',
      method: 'guided',
      questionNumber: 2,
      guidedStep: 2,
      answerDraft: '30',
      attemptId: 'attempt-7',
    });
    expect(body.place.question.text).toBe('What is 240 + 60?');
    expect(body.place.question.steps).toHaveLength(2);
  });

  it('drops a place whose task was answered or closed meanwhile', async () => {
    stubDb({ storedPlace: storedPlaceRow, openTask: null });
    const response = await worker.fetch(authed('/api/me/practice-resume'), env);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ place: null });
    expect(callCount('DELETE FROM practice_resume')).toBe(1);
  });

  it('clears the place and says so', async () => {
    const response = await worker.fetch(authed('/api/me/practice-resume', { method: 'DELETE' }), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ cleared: true });
    const deletion = execute.mock.calls.find(([arg]) =>
      String((arg as { sql: string }).sql).startsWith('DELETE FROM practice_resume'));
    expect((deletion?.[0] as { args: unknown[] }).args).toEqual(['firebase-user-123']);
  });

  it('keeps the lesson usable before the migration has run', async () => {
    stubDb({ tableMissing: true });
    const read = await worker.fetch(authed('/api/me/practice-resume'), env);
    expect(read.status).toBe(200);
    expect(await read.json()).toEqual({ place: null });

    const write = await worker.fetch(authed('/api/me/practice-resume', {
      method: 'PUT',
      body: JSON.stringify({ attemptId: 'attempt-7', method: 'guided', questionNumber: 1, guidedStep: 0 }),
    }), env);
    expect(write.status).toBe(200);
    expect(await write.json()).toMatchObject({ saved: false });
  });

  it('refuses an unknown method on the route', async () => {
    const response = await worker.fetch(authed('/api/me/practice-resume', { method: 'PATCH' }), env);
    expect([404, 405]).toContain(response.status);
  });

  it('never shows an internal identifier or ability word in the place', async () => {
    stubDb({ storedPlace: storedPlaceRow });
    const text = await (await worker.fetch(authed('/api/me/practice-resume'), env)).text();
    expect(text).not.toMatch(/objective|mastery|foundational|stretch|diagnostic/i);
    expect(text).not.toMatch(/weak|slow|behind|below|struggling|rank|percentile/i);
  });
});
