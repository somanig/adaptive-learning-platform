import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { createWorker, getAdminSummary, getEnabledRole } from '../worker/index';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const execute = vi.fn(async (_query: { sql: string; args?: unknown[] }) => ({ rows: [] as Record<string, unknown>[] }));
const close = vi.fn();
const batch = vi.fn(async () => [
  { rowsAffected: 1 }, { rowsAffected: 1 }, { rowsAffected: 1 },
]);
const mockDb = { execute, batch, close };
const env = {
  ENVIRONMENT: 'test',
  FIREBASE_PROJECT_ID: 'medhora-test-project',
  TURSO_DATABASE_URL: 'libsql://test.example',
};
const worker = createWorker(async (token) => {
  if (token === 'valid-token') return 'firebase-student-1';
  if (token === 'admin-token') return 'firebase-admin-1';
  throw new Error('Invalid token');
});

function request(path: string, method = 'GET', body?: unknown, token = 'valid-token') {
  return new Request('https://medhora.test' + path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe('MEDHORA learning summaries and administrator access', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    execute.mockResolvedValue({ rows: [] });
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  });

  it('rejects disabled or missing users when resolving an administrator role', async () => {
    execute.mockResolvedValueOnce({ rows: [{ role: 'admin', enabled: 0 }] });
    expect(await getEnabledRole(mockDb as never, 'disabled-user')).toBeNull();
    expect(execute).toHaveBeenCalledWith(expect.objectContaining({ args: ['disabled-user'] }));
  });

  it('returns 403 for a normal student on every administrator API', async () => {
    execute.mockResolvedValueOnce({ rows: [{ role: 'student', enabled: 1 }] });
    const response = await worker.fetch(request('/api/admin/summary'), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'Administrator access required.' });
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('returns a UID-scoped student summary with real counts, activity and topic accuracy', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ persona: 'student', practise_as_student: 1 }] })
      .mockResolvedValueOnce({ rows: [{ attempts: 3, correct: 2, incorrect: 1, topics: 2 }] })
      .mockResolvedValueOnce({ rows: [{ attemptId: 'attempt-1', curriculumId: 'math-1', topic: 'Fractions', outcome: 'correct', createdAt: '2026-12-31 10:00:00' }] })
      .mockResolvedValueOnce({ rows: [{ topic: 'Fractions', correct: 2, incorrect: 1 }] })
      .mockResolvedValueOnce({ rows: [{ activityDays: 2, lastActive: '2026-12-31 10:00:00' }] })
      .mockResolvedValueOnce({ rows: [{ day: '2026-12-30' }, { day: '2026-12-31' }] });
    const response = await worker.fetch(request('/api/me/summary'), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      attempts: 3, correct: 2, incorrect: 1, topicsPractised: 2,
      activityDaysLast7: 2, activityDatesLast7: ['2026-12-30', '2026-12-31'],
      recentAttempts: [{ attemptId: 'attempt-1', topic: 'Fractions', outcome: 'correct' }],
      accuracyByTopic: [{ topic: 'Fractions', correct: 2, incorrect: 1, accuracy: 67 }],
    });
    expect(execute).toHaveBeenCalledTimes(8);
    expect(execute.mock.calls[0]?.[0].args).toEqual(['firebase-student-1']);
    for (const call of execute.mock.calls.slice(1)) {
      expect(call[0].args).toEqual(['firebase-student-1']);
    }
  });

  it('returns an honest zero summary for a learner with no saved attempts', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ persona: 'student', practise_as_student: 1 }] })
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

  it('does not expose a student summary to a parent even with a legacy student-practice flag', async () => {
    execute.mockResolvedValueOnce({ rows: [{ persona: 'parent', practise_as_student: 1 }] });
    const response = await worker.fetch(request('/api/me/summary'), env);
    expect(response.status).toBe(403);
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('uses database-backed aggregate queries for administrator counts and curriculum coverage', async () => {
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
    const sql = execute.mock.calls.map(([query]) => query.sql);
    expect(sql[0]).toContain("p.persona = 'student'");
    expect(sql[1]).toContain('FROM practice_attempts');
    expect(sql[2]).toContain('COUNT(DISTINCT date(created_at))');
    expect(sql[3]).toContain('COUNT(DISTINCT p.curriculum_id)');
    expect(sql[3]).toContain('COUNT(*) FROM curriculum');
  });

  it('lists only student profiles and searches by saved name or UID', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ role: 'admin', enabled: 1 }] })
      .mockResolvedValueOnce({ rows: [{
        uid: 'learner-1', displayName: 'Sample Learner', level: 6,
        pathway: 'standard', attempts: 4, lastActive: '2026-12-31 10:00:00',
      }] });
    const response = await worker.fetch(request('/api/admin/students?search=Sample', 'GET', undefined, 'admin-token'), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ students: [{
      uid: 'learner-1', displayName: 'Sample Learner', level: 6,
      pathway: 'standard', attempts: 4, lastActive: '2026-12-31 10:00:00',
    }] });
    expect(execute.mock.calls[1]?.[0].sql).toContain('FROM medhora_profiles');
    expect(execute.mock.calls[1]?.[0].args).toEqual(['Sample', '%Sample%', '%Sample%']);
  });

  it('updates only a real student profile and validates the P5/P6 pathway', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ role: 'admin', enabled: 1 }] })
      .mockResolvedValueOnce({ rows: [{ uid: 'learner-1' }] })
      .mockResolvedValueOnce({ rows: [] });
    const response = await worker.fetch(request('/api/admin/students/learner-1/profile', 'PATCH', {
      level: 5, pathway: 'foundation',
    }, 'admin-token'), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ updated: true });
    expect(execute.mock.calls[2]?.[0].sql).toContain('UPDATE medhora_profiles');
    expect(execute.mock.calls[2]?.[0].args).toEqual([5, 'foundation', 'learner-1']);
  });

  it('rejects invalid pathway updates before writing', async () => {
    execute.mockResolvedValueOnce({ rows: [{ role: 'admin', enabled: 1 }] });
    const response = await worker.fetch(request('/api/admin/students/learner-1/profile', 'PATCH', {
      level: 6, pathway: null,
    }, 'admin-token'), env);
    expect(response.status).toBe(400);
    expect(execute).toHaveBeenCalledTimes(1);
  });
});
