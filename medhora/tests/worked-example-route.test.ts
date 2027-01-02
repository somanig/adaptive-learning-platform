import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';
import { validTopic } from '../worker/workedExamples';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const execute = vi.fn();
const close = vi.fn();
const mockDb = { execute, close };
const env = {
  ENVIRONMENT: 'test',
  FIREBASE_PROJECT_ID: 'medhora-test-project',
  TURSO_DATABASE_URL: 'libsql://test.example',
};

const worker = createWorker(async (token) => {
  if (token === 'student-token') return 'firebase-student-1';
  if (token === 'parent-token') return 'firebase-parent-1';
  throw new Error('Invalid token');
});

function request(path: string, token?: string) {
  return new Request('https://medhora.test' + path, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

const studentProfile = { rows: [{ persona: 'student', primary_level: 3, maths_pathway: null }] };

describe('MEDHORA worked example route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  });

  it('returns 401 when signed out and never touches the database', async () => {
    const response = await worker.fetch(request('/api/me/worked-example?topic=Fractions'), env);
    expect(response.status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
  });

  it('returns 400 when the topic is missing or empty', async () => {
    for (const path of ['/api/me/worked-example', '/api/me/worked-example?topic=', '/api/me/worked-example?topic=%20']) {
      const response = await worker.fetch(request(path, 'student-token'), env);
      expect(response.status).toBe(400);
    }
    expect(getDb).not.toHaveBeenCalled();
  });

  it('returns 403 for a non-student account', async () => {
    execute.mockResolvedValueOnce({ rows: [{ persona: 'parent' }] });
    const response = await worker.fetch(request('/api/me/worked-example?topic=Fractions', 'parent-token'), env);
    expect(response.status).toBe(403);
  });

  it('returns one stored example for the topic before practice starts', async () => {
    execute
      .mockResolvedValueOnce(studentProfile)
      .mockResolvedValueOnce({ rows: [{ present: 1 }] })
      .mockResolvedValueOnce({
        rows: [{
          topic: 'Fractions',
          problem: 'What is 1/2 + 1/4?',
          steps_json: JSON.stringify(['Make the denominators the same: 2/4 + 1/4.', 'Add the numerators: 3/4.']),
          final_answer: '3/4',
        }],
      });

    const response = await worker.fetch(request('/api/me/worked-example?topic=Fractions', 'student-token'), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      topic: 'Fractions',
      problem: 'What is 1/2 + 1/4?',
      steps: ['Make the denominators the same: 2/4 + 1/4.', 'Add the numerators: 3/4.'],
      finalAnswer: '3/4',
    });
  });

  it('uses the saved level and pathway, not a value from the query', async () => {
    execute
      .mockResolvedValueOnce(studentProfile)
      .mockResolvedValueOnce({ rows: [{ present: 1 }] })
      .mockResolvedValueOnce({ rows: [] });

    await worker.fetch(request('/api/me/worked-example?topic=Fractions&level=6&pathway=foundation', 'student-token'), env);

    const curriculumCall = execute.mock.calls[1]![0] as { args: unknown[] };
    expect(curriculumCall.args).toEqual(['Fractions', 3, 'common']);
  });

  it('returns 403 when the topic is not in the student level and pathway', async () => {
    execute
      .mockResolvedValueOnce(studentProfile)
      .mockResolvedValueOnce({ rows: [] });

    const response = await worker.fetch(request('/api/me/worked-example?topic=Algebra', 'student-token'), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'That topic is outside your saved level and pathway.' });
  });

  it('returns 404 when the topic has no stored example yet', async () => {
    execute
      .mockResolvedValueOnce(studentProfile)
      .mockResolvedValueOnce({ rows: [{ present: 1 }] })
      .mockResolvedValueOnce({ rows: [] });

    const response = await worker.fetch(request('/api/me/worked-example?topic=Fractions', 'student-token'), env);
    expect(response.status).toBe(404);
  });

  it('treats a row with no usable steps as missing', async () => {
    execute
      .mockResolvedValueOnce(studentProfile)
      .mockResolvedValueOnce({ rows: [{ present: 1 }] })
      .mockResolvedValueOnce({
        rows: [{ topic: 'Fractions', problem: 'What is 1/2 + 1/4?', steps_json: 'not json', final_answer: '3/4' }],
      });

    const response = await worker.fetch(request('/api/me/worked-example?topic=Fractions', 'student-token'), env);
    expect(response.status).toBe(404);
  });

  it('rejects an overly long or non-string topic', () => {
    expect(validTopic('Fractions')).toBe('Fractions');
    expect(validTopic('  Fractions  ')).toBe('Fractions');
    expect(validTopic('')).toBeNull();
    expect(validTopic(null)).toBeNull();
    expect(validTopic('x'.repeat(121))).toBeNull();
  });
});
