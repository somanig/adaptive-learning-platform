import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const execute = vi.fn();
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

function request(path: string, method = 'GET', body?: unknown, token?: string) {
  return new Request('https://medhora.test' + path, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe('MEDHORA administrator route guards and rows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    execute.mockResolvedValue({ rows: [] });
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  });

  it('returns 401 without a token on every admin read', async () => {
    for (const path of ['/api/admin/summary', '/api/admin/students', '/api/admin/students/learner-1']) {
      const response = await worker.fetch(request(path), env);
      expect(response.status).toBe(401);
    }
    expect(getDb).not.toHaveBeenCalled();
  });

  it('returns 401 without a token on an admin profile write', async () => {
    const response = await worker.fetch(request('/api/admin/students/learner-1/profile', 'PATCH', { level: 2, pathway: null }), env);
    expect(response.status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
  });

  it('returns 403 for a non-admin on every admin route', async () => {
    execute.mockResolvedValue({ rows: [{ role: 'student', enabled: 1 }] });
    for (const req of [
      request('/api/admin/summary', 'GET', undefined, 'valid-token'),
      request('/api/admin/students', 'GET', undefined, 'valid-token'),
      request('/api/admin/students/learner-1', 'GET', undefined, 'valid-token'),
      request('/api/admin/students/learner-1/profile', 'PATCH', { level: 2, pathway: null }, 'valid-token'),
    ]) {
      const response = await worker.fetch(req, env);
      expect(response.status).toBe(403);
    }
  });

  it('returns admin summary rows for an administrator', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ role: 'admin', enabled: 1 }] })
      .mockResolvedValueOnce({ rows: [{ total: 2 }] })
      .mockResolvedValueOnce({ rows: [{ total: 5, correct: 4, incorrect: 1 }] })
      .mockResolvedValueOnce({ rows: [{ total: 3 }] })
      .mockResolvedValueOnce({ rows: [{ practised: 1, total: 2 }] });
    const response = await worker.fetch(request('/api/admin/summary', 'GET', undefined, 'admin-token'), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ students: 2, attempts: 5, correct: 4, incorrect: 1 });
  });

  it('returns student rows for an administrator', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ role: 'admin', enabled: 1 }] })
      .mockResolvedValueOnce({ rows: [{ uid: 'learner-1', displayName: 'Sample Learner', level: 3, pathway: null, attempts: 2, lastActive: '2026-12-31 10:00:00' }] });
    const response = await worker.fetch(request('/api/admin/students', 'GET', undefined, 'admin-token'), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ students: [{ uid: 'learner-1', displayName: 'Sample Learner', level: 3, pathway: null, attempts: 2, lastActive: '2026-12-31 10:00:00' }] });
  });

  it('returns a student detail for an administrator', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ role: 'admin', enabled: 1 }] })
      .mockResolvedValueOnce({ rows: [{ uid: 'learner-1', displayName: 'Sample Learner', level: 3, pathway: null }] })
      .mockResolvedValueOnce({ rows: [{ attempts: 2, correct: 1, incorrect: 1, topics: 1 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ topic: 'Fractions', correct: 1, incorrect: 1 }] })
      .mockResolvedValueOnce({ rows: [{ activityDays: 1, lastActive: '2026-12-31 10:00:00' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    const response = await worker.fetch(request('/api/admin/students/learner-1', 'GET', undefined, 'admin-token'), env);
    expect(response.status).toBe(200);
    const body = await response.json() as { student: { uid: string } };
    expect(body.student.uid).toBe('learner-1');
  });

  it('updates a student profile for an administrator', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ role: 'admin', enabled: 1 }] })
      .mockResolvedValueOnce({ rows: [{ uid: 'learner-1' }] })
      .mockResolvedValueOnce({ rows: [] });
    const response = await worker.fetch(request('/api/admin/students/learner-1/profile', 'PATCH', { level: 4, pathway: null }, 'admin-token'), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ updated: true });
  });
});
