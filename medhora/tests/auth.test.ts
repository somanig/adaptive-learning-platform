import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { hasActiveConsent } from '../worker/guardian';
import { createWorker } from '../worker/index';

vi.mock('../worker/guardian', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../worker/guardian')>();
  return { ...actual, hasActiveConsent: vi.fn().mockResolvedValue(true) };
});

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const execute = vi.fn();
const close = vi.fn();
const batch = vi.fn(async () => [
  { rowsAffected: 1 }, { rowsAffected: 1 }, { rowsAffected: 1 },
]);
const mockDb = { execute, batch, close };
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
  text: 'What is 1 + 1?',
  format: 'numeric' as const,
  answer: '2',
  steps: ['Add the two numbers.', 'The answer is 2.'],
  difficulty: 'easy' as const,
  misconceptionTag: 'addition',
};

function answerRequest(headers: Record<string, string> = {}) {
  return new Request('https://medhora.test/api/practice/answer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({
      attemptId: 'attempt-1',
      curriculumId: 'curriculum-1',
      answer: '2',
      question,
    }),
  });
}

describe('Medhora Worker Firebase authentication', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    execute.mockResolvedValue({ rows: [] });
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  });

  it('rejects a practice request without an ID token', async () => {
    const response = await worker.fetch(answerRequest(), env);
    expect(response.status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
  });

  it('rejects a bad Firebase ID token', async () => {
    const response = await worker.fetch(answerRequest({
      Authorization: 'Bearer invalid-token',
    }), env);
    expect(response.status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
  });

  it('accepts a verified student and grades against the server-stored question', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ persona: 'student' }] })
      .mockResolvedValueOnce({ rows: [{ uid: 'firebase-user-123', curriculum_id: 'curriculum-1', question_json: JSON.stringify(question) }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    const response = await worker.fetch(answerRequest({ Authorization: 'Bearer valid-token' }), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ outcome: 'correct', duplicate: false, pointsAwarded: 10 });
    expect(hasActiveConsent).toHaveBeenCalled();
    // Profile, stored question, recorded outcome, tries, the attempt itself, then
    // the two wallet writes for the points. No query is repeated.
    expect(execute).toHaveBeenCalledTimes(7);
    expect(execute).toHaveBeenCalledWith(expect.objectContaining({
      sql: expect.stringContaining('INSERT INTO practice_attempts'),
      args: expect.arrayContaining(['firebase-user-123', 'curriculum-1']),
    }));
  });

  it('blocks an answer after guardian consent is withdrawn without saving it', async () => {
    vi.mocked(hasActiveConsent).mockResolvedValueOnce(false);
    execute.mockResolvedValueOnce({ rows: [{ persona: 'student' }] });
    const response = await worker.fetch(answerRequest({ Authorization: 'Bearer valid-token' }), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: 'CONSENT_REQUIRED' });
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('rejects a non-student profile before loading the stored question', async () => {
    execute.mockResolvedValueOnce({ rows: [{ persona: 'parent' }] });
    const response = await worker.fetch(answerRequest({ Authorization: 'Bearer valid-token' }), env);
    expect(response.status).toBe(403);
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('does not accept a browser-tampered question as the answer key', async () => {
    const storedQuestion = { uid: 'firebase-user-123', curriculum_id: 'curriculum-1', question_json: JSON.stringify(question) };
    // First answer: nothing recorded yet, so the step and hint come back and the
    // answer stays hidden.
    execute.mockReset();
    execute.mockResolvedValue({ rows: [] });
    execute
      .mockResolvedValueOnce({ rows: [{ persona: 'student' }] })
      .mockResolvedValueOnce({ rows: [storedQuestion] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const tampered = new Request('https://medhora.test/api/practice/answer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-token' },
      body: JSON.stringify({ attemptId: 'attempt-1', answer: '999', question: { ...question, answer: '999' }, curriculumId: 'attacker-controlled' }),
    });
    const first = await worker.fetch(tampered, env);
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ outcome: 'incorrect', retry: true, pointsAwarded: 4 });
    // The attempt is saved against the stored curriculum, not the one sent.
    expect(execute).toHaveBeenCalledWith(expect.objectContaining({
      sql: expect.stringContaining('INSERT INTO practice_attempts'),
      args: expect.arrayContaining(['firebase-user-123', 'curriculum-1']),
    }));

    // Second answer: the first one is recorded, so the stored answer is shown. It
    // is the stored key, not the answer the browser sent.
    execute.mockReset();
    execute.mockResolvedValue({ rows: [] });
    execute
      .mockResolvedValueOnce({ rows: [{ persona: 'student' }] })
      .mockResolvedValueOnce({ rows: [storedQuestion] })
      .mockResolvedValueOnce({ rows: [{ outcome: 'incorrect' }] })
      .mockResolvedValueOnce({ rows: [{ try_number: 1, answer_text: '999', outcome: 'incorrect' }] });

    const retry = new Request('https://medhora.test/api/practice/answer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-token' },
      body: JSON.stringify({ attemptId: 'attempt-1', answer: '888', question: { ...question, answer: '888' }, curriculumId: 'attacker-controlled' }),
    });
    const second = await worker.fetch(retry, env);
    expect(second.status).toBe(200);
    expect(await second.json()).toMatchObject({ outcome: 'incorrect', retry: false, correctAnswer: '2' });
  });

  it('returns no profile for a signed-in account that has not completed onboarding', async () => {
    const response = await worker.fetch(new Request('https://medhora.test/api/me/profile', {
      headers: { Authorization: 'Bearer valid-token' },
    }), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ profile: null });
    expect(execute).toHaveBeenCalledWith(expect.objectContaining({
      sql: expect.stringContaining('FROM medhora_profiles WHERE uid = ?'),
      args: ['firebase-user-123'],
    }));
  });

  it('saves a valid student onboarding profile for the verified UID', async () => {
    const response = await worker.fetch(new Request('https://medhora.test/api/me/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-token' },
      body: JSON.stringify({
        persona: 'student', fullName: 'Sample Learner', age: 11,
        primaryLevel: 6, mathsPathway: 'standard', practiseAsStudent: true,
      }),
    }), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      profile: {
        persona: 'student', fullName: 'Sample Learner', age: 11,
        primaryLevel: 6, mathsPathway: 'standard', practiseAsStudent: true,
      },
    });
    expect(execute).toHaveBeenCalledWith(expect.objectContaining({
      sql: expect.stringContaining('INSERT INTO medhora_profiles'),
      args: ['firebase-user-123', 'student', 'Sample Learner', 11, 6, 'standard', 1],
    }));
  });

  it.each([
    [{ persona: 'admin', fullName: 'A', age: 30, primaryLevel: 4, mathsPathway: null, practiseAsStudent: false }, 'role'],
    [{ persona: 'student', fullName: 'A', age: 4, primaryLevel: 4, mathsPathway: null, practiseAsStudent: true }, 'age'],
    [{ persona: 'student', fullName: 'A', age: 11, primaryLevel: 7, mathsPathway: null, practiseAsStudent: true }, 'level'],
    [{ persona: 'student', fullName: 'A', age: 11, primaryLevel: 6, mathsPathway: null, practiseAsStudent: true }, 'pathway'],
    [{ persona: 'student', fullName: 'A', age: 11, primaryLevel: 3, mathsPathway: 'standard', practiseAsStudent: true }, 'pathway'],
  ])('rejects an invalid onboarding profile (%s)', async (profile, _reason) => {
    const response = await worker.fetch(new Request('https://medhora.test/api/me/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-token' },
      body: JSON.stringify(profile),
    }), env);
    expect(response.status).toBe(400);
    expect(getDb).not.toHaveBeenCalled();
  });


  it('does not let a parent profile enter student practice through a legacy opt-in flag', async () => {
    execute.mockResolvedValueOnce({ rows: [{
      persona: 'parent', primary_level: 4, maths_pathway: null, practise_as_student: 1,
    }] });
    const response = await worker.fetch(new Request('https://medhora.test/api/practice/next?curriculumId=mathematics-4-fractions-01', {
      headers: { Authorization: 'Bearer valid-token' },
    }), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining('student profile is required') });
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('blocks practice until the signed-in account has an onboarding profile', async () => {
    const response = await worker.fetch(new Request('https://medhora.test/api/practice/next?curriculumId=mathematics-6-standard-algebra-01', {
      headers: { Authorization: 'Bearer valid-token' },
    }), env);
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining('Complete your MEDHORA profile') });
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('rejects a curriculum row outside the saved pathway', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ persona: 'student', primary_level: 6, maths_pathway: 'standard', practise_as_student: 1 }] })
      .mockResolvedValueOnce({ rows: [{
        id: 'mathematics-6-foundation-test', subject: 'mathematics', level: 6,
        pathway: 'foundation', content_strand: 'Number and Algebra', sub_strand: 'Whole Numbers',
        topic: 'Numbers up to 10 million', objective_code: 'test-01', objective_text: 'Read large numbers', notes: null,
      }] });
    const response = await worker.fetch(new Request('https://medhora.test/api/practice/next?curriculumId=mathematics-6-foundation-test', {
      headers: { Authorization: 'Bearer valid-token' },
    }), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining('saved level and pathway') });
  });

  it('does not accept a caller-supplied development user ID', async () => {
    const response = await worker.fetch(answerRequest({
      'X-User-Id': 'pretend-user',
    }), env);
    expect(response.status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
  });
});
