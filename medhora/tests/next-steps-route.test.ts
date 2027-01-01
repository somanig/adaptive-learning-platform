import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';
import { buildNextSteps, MAX_NEXT_STEPS } from '../worker/nextSteps';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const execute = vi.fn();
const close = vi.fn();
const mockDb = { execute, close };
const env = {
  ENVIRONMENT: 'test',
  FIREBASE_PROJECT_ID: 'medhora-pilot-project',
  TURSO_DATABASE_URL: 'libsql://test.example',
};

const studentProfile = { persona: 'student', primary_level: 4, maths_pathway: null };

const worker = createWorker(async (token) => {
  if (token === 'valid-token') return 'firebase-user-123';
  throw new Error('Invalid token');
});

function readRequest(query = '') {
  return new Request(`https://medhora.test/api/me/next-steps${query}`, {
    headers: { Authorization: 'Bearer valid-token' },
  });
}

describe('Medhora Worker next steps read', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    execute.mockResolvedValue({ rows: [] });
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  });

  it('rejects a request without an ID token', async () => {
    const response = await worker.fetch(new Request('https://medhora.test/api/me/next-steps'), env);
    expect(response.status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
  });

  it('rejects a bad Firebase ID token', async () => {
    const response = await worker.fetch(new Request('https://medhora.test/api/me/next-steps', {
      headers: { Authorization: 'Bearer invalid-token' },
    }), env);
    expect(response.status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
  });

  it('requires a student profile', async () => {
    execute.mockResolvedValueOnce({ rows: [{ persona: 'parent', primary_level: 4, maths_pathway: null }] });
    const response = await worker.fetch(readRequest(), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining('student profile') });
  });

  it('puts a topic to try again first and a topic never tried last', async () => {
    execute
      .mockResolvedValueOnce({ rows: [studentProfile] })
      .mockResolvedValueOnce({ rows: [{ topic: 'Number bonds' }, { topic: 'Shapes' }, { topic: 'Time' }] })
      .mockResolvedValueOnce({ rows: [{ topic: 'Shapes', correct: 1, incorrect: 4 }] });

    const response = await worker.fetch(readRequest(), env);

    expect(response.status).toBe(200);
    const body = await response.json() as { steps: { kind: string; topic: string; sentence: string }[] };
    expect(body.steps.map((step) => step.topic)).toEqual(['Shapes', 'Number bonds', 'Time']);
    expect(body.steps[0]).toMatchObject({ kind: 'try-again', topic: 'Shapes' });
    expect(body.steps[0]?.sentence).toContain('1 right out of 5 so far');
    expect(body.steps[2]).toMatchObject({ kind: 'new-topic' });
    expect(body.steps).toHaveLength(MAX_NEXT_STEPS);
  });

  it('reads only the signed-in child and ignores a learner id in the query string', async () => {
    execute
      .mockResolvedValueOnce({ rows: [studentProfile] })
      .mockResolvedValueOnce({ rows: [{ topic: 'Number bonds' }] })
      .mockResolvedValueOnce({ rows: [] });

    await worker.fetch(readRequest('?learnerId=someone-else'), env);

    const args = execute.mock.calls.map((call) => (call[0] as { args?: unknown[] }).args ?? []);
    expect(args).toContainEqual(['firebase-user-123']);
    const flattened = args.flat().map(String);
    expect(flattened).not.toContain('someone-else');
    expect(args).not.toContainEqual(['someone-else']);
  });

  it('uses plain words and no internal identifiers or ability labels', async () => {
    execute
      .mockResolvedValueOnce({ rows: [studentProfile] })
      .mockResolvedValueOnce({ rows: [{ topic: 'Number bonds' }, { topic: 'Time' }] })
      .mockResolvedValueOnce({ rows: [{ topic: 'Number bonds', correct: 3, incorrect: 1 }] });

    const response = await worker.fetch(readRequest(), env);
    const text = JSON.stringify(await response.json()).toLowerCase();

    for (const banned of [
      'weak', 'slow', 'behind', 'below', 'struggling', 'rank', 'percentile',
      'objective', 'mastery', 'curriculum', 'accuracy', 'p4-', 'next_review_at',
    ]) {
      expect(text).not.toContain(banned);
    }
  });

  it('returns no steps when the child has no released topics yet', async () => {
    execute
      .mockResolvedValueOnce({ rows: [studentProfile] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const response = await worker.fetch(readRequest(), env);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ steps: [] });
  });
});

describe('buildNextSteps', () => {
  it('keeps the weakest topic first and caps the list', () => {
    const steps = buildNextSteps({
      curriculumTopics: ['A', 'B', 'C', 'D', 'E'],
      tallies: [
        { topic: 'A', correct: 9, incorrect: 1 },
        { topic: 'B', correct: 1, incorrect: 9 },
        { topic: 'C', correct: 4, incorrect: 6 },
        { topic: 'D', correct: 6, incorrect: 4 },
      ],
    });

    expect(steps).toHaveLength(MAX_NEXT_STEPS);
    expect(steps.map((step) => step.topic)).toEqual(['B', 'C', 'D']);
  });

  it('offers another practice style when every topic is already strong', () => {
    const steps = buildNextSteps({
      curriculumTopics: ['Fractions'],
      tallies: [{ topic: 'Fractions', correct: 9, incorrect: 1 }],
    });

    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ kind: 'keep-going', topic: 'Fractions' });
    expect(steps[0]?.sentence).toContain('Try another way to practise Fractions');
  });
});
