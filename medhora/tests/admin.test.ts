import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { createWorker, getAdminSummary, getEnabledRole, getStudentSummary } from '../worker/index';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const execute = vi.fn(async (_query: { sql: string; args?: unknown[] }) => ({ rows: [] as Record<string, unknown>[] }));
const close = vi.fn();
const mockDb = { execute, close };
const env = { ENVIRONMENT: 'test', FIREBASE_PROJECT_ID: 'medhora-test-project', TURSO_DATABASE_URL: 'libsql://test.example' };
const worker = createWorker(async (token) => {
  if (token === 'valid-token') return 'firebase-student-1';
  throw new Error('Invalid token');
});

function request(path: string, method = 'GET', body?: unknown) {
  return new Request('https://medhora.test' + path, {
    method,
    headers: { Authorization: 'Bearer valid-token', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

describe('Medhora learner summary and administrator access', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  });

  it('rejects disabled or missing users when resolving their role', async () => {
    execute.mockResolvedValueOnce({ rows: [{ role: 'admin', enabled: 0 }] });
    expect(await getEnabledRole(mockDb as never, 'disabled-user')).toBeNull();
    expect(execute).toHaveBeenCalledWith(expect.objectContaining({ args: ['disabled-user'] }));
  });

  it('returns a 403 to a normal student on an admin API', async () => {
    execute.mockResolvedValueOnce({ rows: [{ role: 'student', enabled: 1 }] });
    const response = await worker.fetch(request('/api/admin/summary'), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'Administrator access required.' });
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('returns the authenticated student summary and scopes every query to that UID', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ role: 'student', enabled: 1 }] })
      .mockResolvedValueOnce({ rows: [{ attempts: 3, correct: 2, incorrect: 1, topics: 2 }] })
      .mockResolvedValueOnce({ rows: [{ curriculumId: 'math-1', topic: 'Fractions', outcome: 'correct', createdAt: '2026-12-31 10:00:00' }] })
      .mockResolvedValueOnce({ rows: [{ topic: 'Fractions', correct: 2, incorrect: 1 }] })
      .mockResolvedValueOnce({ rows: [{ activityDays: 2, lastActive: '2026-12-31 10:00:00' }] })
      .mockResolvedValueOnce({ rows: [{ day: '2026-12-30' }, { day: '2026-12-31' }] });
    const response = await worker.fetch(request('/api/me/summary'), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      attempts: 3, correct: 2, incorrect: 1, topicsPractised: 2,
      activityDaysLast7: 2, activityDatesLast7: ['2026-12-30', '2026-12-31'],
      recentAttempts: [{ topic: 'Fractions', outcome: 'correct' }],
      accuracyByTopic: [{ topic: 'Fractions', correct: 2, incorrect: 1, accuracy: 67 }],
    });
    expect(execute).toHaveBeenCalledTimes(6);
    for (const call of execute.mock.calls.slice(1)) expect(call[0].args).toEqual(['firebase-student-1']);
  });

  it('returns an honest zero summary for a student with no attempts', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ role: 'student', enabled: 1 }] })
      .mockResolvedValueOnce({ rows: [{ attempts: 0, correct: null, incorrect: null, topics: 0 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ activityDays: 0, lastActive: null }] })
      .mockResolvedValueOnce({ rows: [] });
    const response = await worker.fetch(request('/api/me/summary'), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      attempts: 0, correct: 0, incorrect: 0, topicsPractised: 0,
      activityDaysLast7: 0, lastActive: null, recentAttempts: [], accuracyByTopic: [],
    });
  });

  it('uses database-backed aggregate queries for the admin counts and curriculum coverage', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ total: 7 }] })
      .mockResolvedValueOnce({ rows: [{ total: 25, correct: 19, incorrect: 6 }] })
      .mockResolvedValueOnce({ rows: [{ total: 12 }] })
      .mockResolvedValueOnce({ rows: [{ practised: 18, total: 288 }] });
    const result = await getAdminSummary(mockDb as never);
    expect(result).toEqual({
      students: 7, attempts: 25, correct: 19, incorrect: 6,
      activeDaysLast7: 12, objectivesPractised: 18, curriculumObjectives: 288,
    });
    expect(execute).toHaveBeenCalledTimes(4);
    expect(execute.mock.calls.map(([query]) => query.sql)).toEqual(expect.arrayContaining([
      expect.stringContaining("role = 'student'"),
      expect.stringContaining('COUNT(DISTINCT p.curriculum_id)'),
      expect.stringContaining('COUNT(*) FROM curriculum'),
    ]));
  });
});
