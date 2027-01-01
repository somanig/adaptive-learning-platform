import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const execute = vi.fn();
const close = vi.fn();
const mockDb = { execute, close };
const env = {
  ENVIRONMENT: 'test',
  FIREBASE_PROJECT_ID: 'medhora-test-project',
  TURSO_DATABASE_URL: 'libsql://test.example',
};

// Made-up accounts only. foo-token belongs to learner-1, learner-2 has its own.
const worker = createWorker(async (token) => {
  if (token === 'learner-1-token') return 'firebase-learner-1';
  if (token === 'learner-2-token') return 'firebase-learner-2';
  if (token === 'parent-token') return 'firebase-parent-1';
  throw new Error('Invalid token');
});

function request(path: string, token?: string) {
  return new Request('https://medhora.test' + path, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

const PAST_REVIEW = '2026-01-11T00:00:00.000Z';
const FUTURE_REVIEW = '2999-01-01T00:00:00.000Z';

const practiceRows = {
  rows: [
    { objective_id: 'p1_number_bonds_10', objective_code: 'P1-WN-01', objective_text: 'Number bonds to 10', topic: 'Addition & Subtraction Within 10', attempts: 4, correct: 3, last_at: '2026-01-09T00:00:00.000Z' },
    { objective_id: 'p1_add_sub_20', objective_code: 'P1-WN-02', objective_text: 'Making 10 to add within 20', topic: 'Addition & Subtraction Within 20', attempts: 2, correct: 2, last_at: '2026-01-08T00:00:00.000Z' },
  ],
};

describe('MEDHORA student progress route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  });

  it('returns 401 when signed out and never touches the database', async () => {
    const response = await worker.fetch(request('/api/me/progress'), env);
    expect(response.status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
  });

  it('returns 403 for a non-student account', async () => {
    execute.mockResolvedValueOnce({ rows: [{ persona: 'parent' }] });
    const response = await worker.fetch(request('/api/me/progress', 'parent-token'), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'A student profile is required to view progress.' });
  });

  it('shows mastery, attempts, correct and the come-back prompt from next_review_at', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ persona: 'student' }] })
      .mockResolvedValueOnce(practiceRows)
      .mockResolvedValueOnce({
        rows: [
          { objective_id: 'p1_number_bonds_10', state: 'demonstrated_independently', next_review_at: PAST_REVIEW, objective_code: 'P1-WN-01', objective_text: 'Number bonds to 10', topic: 'Addition & Subtraction Within 10' },
          { objective_id: 'p1_add_sub_20', state: 'approaching_independent', next_review_at: FUTURE_REVIEW, objective_code: 'P1-WN-02', objective_text: 'Making 10 to add within 20', topic: 'Addition & Subtraction Within 20' },
        ],
      });

    const response = await worker.fetch(request('/api/me/progress', 'learner-1-token'), env);
    expect(response.status).toBe(200);
    const body = await response.json() as {
      objectives: Array<Record<string, unknown>>;
      revisitPrompts: Array<Record<string, unknown>>;
    };

    const bonds = body.objectives.find((row) => row.objectiveId === 'p1_number_bonds_10');
    expect(bonds).toMatchObject({
      title: 'Number bonds to 10',
      topic: 'Addition & Subtraction Within 10',
      attempts: 4,
      correct: 3,
      mastery: 'Great progress',
      revisitDue: true,
      nextReviewAt: PAST_REVIEW,
    });
    // A review date in the future is kept but does not raise a prompt.
    const addSub = body.objectives.find((row) => row.objectiveId === 'p1_add_sub_20');
    expect(addSub).toMatchObject({ mastery: 'Building confidence', revisitDue: false, nextReviewAt: FUTURE_REVIEW });

    expect(body.revisitPrompts).toEqual([
      { objectiveId: 'p1_number_bonds_10', title: 'Number bonds to 10', nextReviewAt: PAST_REVIEW },
    ]);
  });

  it('does not raise a prompt before the review day', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ persona: 'student' }] })
      .mockResolvedValueOnce(practiceRows)
      .mockResolvedValueOnce({
        rows: [
          { objective_id: 'p1_number_bonds_10', state: 'demonstrated_independently', next_review_at: FUTURE_REVIEW, objective_code: 'P1-WN-01', objective_text: 'Number bonds to 10', topic: 'Addition & Subtraction Within 10' },
        ],
      });

    const body = await (await worker.fetch(request('/api/me/progress', 'learner-1-token'), env)).json() as {
      objectives: Array<Record<string, unknown>>;
      revisitPrompts: unknown[];
    };
    expect(body.revisitPrompts).toEqual([]);
    expect(body.objectives.find((row) => row.objectiveId === 'p1_number_bonds_10')?.revisitDue).toBe(false);
  });

  it('ignores a learner id in the query and reads only the signed-in child', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ persona: 'student' }] })
      .mockResolvedValueOnce(practiceRows)
      .mockResolvedValueOnce({ rows: [] });

    await worker.fetch(request('/api/me/progress?learnerId=firebase-learner-2&uid=firebase-learner-2', 'learner-1-token'), env);

    // The learner id is the token subject on every query that carries one.
    const args = execute.mock.calls.map((call) => (call[0] as { args?: unknown[] }).args).filter(Boolean);
    expect(args.every((values) => (values as unknown[])[0] === 'firebase-learner-1')).toBe(true);
    expect(JSON.stringify(args)).not.toContain('firebase-learner-2');
  });

  it('returns an empty progress for a new student with no practice and no mastery', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ persona: 'student' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const body = await (await worker.fetch(request('/api/me/progress', 'learner-1-token'), env)).json();
    expect(body).toEqual({ objectives: [], revisitPrompts: [] });
  });

  it('falls back to saved practice when the mastery table is not there yet', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ persona: 'student' }] })
      .mockResolvedValueOnce(practiceRows)
      .mockRejectedValueOnce(new Error('no such table: mastery'));

    const body = await (await worker.fetch(request('/api/me/progress', 'learner-1-token'), env)).json() as {
      objectives: Array<Record<string, unknown>>;
    };
    expect(body.objectives).toHaveLength(2);
    expect(body.objectives[0]).toMatchObject({ mastery: null, revisitDue: false });
  });

  it('never uses a weak, slow, behind or ranking word in the reply', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ persona: 'student' }] })
      .mockResolvedValueOnce(practiceRows)
      .mockResolvedValueOnce({
        rows: [
          { objective_id: 'p1_number_bonds_10', state: 'refresh_needed', next_review_at: PAST_REVIEW, objective_code: 'P1-WN-01', objective_text: 'Number bonds to 10', topic: 'Addition & Subtraction Within 10' },
        ],
      });

    const text = JSON.stringify(await (await worker.fetch(request('/api/me/progress', 'learner-1-token'), env)).json()).toLowerCase();
    for (const banned of ['weak', 'slow', 'behind', 'below', 'struggling', 'rank', 'percentile', 'grade']) {
      expect(text).not.toContain(banned);
    }
  });
});
