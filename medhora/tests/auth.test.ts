import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';

vi.mock('../worker/guardian', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../worker/guardian')>();
  return { ...actual, hasActiveConsent: vi.fn().mockResolvedValue(true) };
});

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

  const storedQuestion = {
    text: 'What is 1 + 1?',
    format: 'numeric' as const,
    answer: '2',
    steps: ['Add the two numbers.', 'The answer is 2.'],
    difficulty: 'easy' as const,
    misconceptionTag: 'addition',
  };

  it('accepts a verified Firebase ID token and records the answer under its UID', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ persona: 'student', primary_level: 6, maths_pathway: 'standard', practise_as_student: 1 }] })
      .mockResolvedValueOnce({ rows: [{ role: 'student', enabled: 1 }] })
      .mockResolvedValueOnce({ rows: [{ question_json: JSON.stringify(storedQuestion), curriculum_id: 'curriculum-1', uid: 'firebase-user-123' }] })
      .mockResolvedValueOnce({ rows: [] });
    const response = await worker.fetch(answerRequest({
      Authorization: 'Bearer valid-token',
    }), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ outcome: 'correct', duplicate: false });
    expect(execute).toHaveBeenCalled();
    expect(execute).toHaveBeenCalledWith(expect.objectContaining({
      args: expect.arrayContaining(['firebase-user-123']),
    }));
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
