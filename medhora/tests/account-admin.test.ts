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

const worker = createWorker(async (token) => {
  if (token === 'admin-token') return 'firebase-admin-1';
  if (token === 'student-token') return 'firebase-student-1';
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

describe('account and role admin routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    execute.mockResolvedValue({ rows: [] });
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  });

  it('returns 401 without a token', async () => {
    const response = await worker.fetch(request('/api/admin/accounts', 'GET'), env);
    expect(response.status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
  });

  it('returns 403 for a non-admin', async () => {
    execute.mockResolvedValue({ rows: [{ role: 'student', enabled: 1 }] });
    const response = await worker.fetch(request('/api/admin/accounts/user-2', 'PATCH', { role: 'admin' }, 'student-token'), env);
    expect(response.status).toBe(403);
  });

  it('changes one account role for an admin', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ role: 'admin', enabled: 1 }] })
      .mockResolvedValueOnce({ rows: [{ uid: 'user-2', role: 'student', enabled: 1, display_name: 'User Two', primary_level: 3, pathway: 'standard' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    const response = await worker.fetch(request('/api/admin/accounts/user-2', 'PATCH', { role: 'guardian' }, 'admin-token'), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ updated: true, account: { uid: 'user-2', role: 'guardian', enabled: 1 } });
  });

  it('allows an admin to change their own role when another active admin remains', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ role: 'admin', enabled: 1 }] })
      .mockResolvedValueOnce({ rows: [{ uid: 'firebase-admin-1', role: 'admin', enabled: 1, display_name: 'Admin', primary_level: null, pathway: null }] })
      .mockResolvedValueOnce({ rows: [{ total: 2 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    const response = await worker.fetch(request('/api/admin/accounts/firebase-admin-1', 'PATCH', { role: 'student' }, 'admin-token'), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ updated: true, account: { uid: 'firebase-admin-1', role: 'student' } });
    expect(execute).toHaveBeenCalledWith(expect.objectContaining({
      sql: 'UPDATE users SET role = ?, enabled = ? WHERE uid = ?',
      args: ['student', 1, 'firebase-admin-1'],
    }));
  });

  it('grants the teacher role for an admin', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ role: 'admin', enabled: 1 }] })
      .mockResolvedValueOnce({ rows: [{ uid: 'user-2', role: 'student', enabled: 1, display_name: 'User Two', primary_level: 3, pathway: 'standard' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    const response = await worker.fetch(request('/api/admin/accounts/user-2', 'PATCH', { role: 'teacher' }, 'admin-token'), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ updated: true, account: { uid: 'user-2', role: 'teacher', enabled: 1 } });
    expect(execute.mock.calls.some(([input]) => String(input.sql).includes('INSERT INTO teacher_accounts'))).toBe(true);
  });

  it('returns the teacher role from /api/me when the grant is active', async () => {
    execute.mockResolvedValueOnce({ rows: [{ role: 'teacher', enabled: 1 }] });
    const response = await worker.fetch(request('/api/me', 'GET', undefined, 'student-token'), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ uid: 'firebase-student-1', role: 'teacher' });
  });

  it('refuses an admin self-demotion when they are the last active admin', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ role: 'admin', enabled: 1 }] })
      .mockResolvedValueOnce({ rows: [{ uid: 'firebase-admin-1', role: 'admin', enabled: 1, display_name: 'Admin', primary_level: null, pathway: null }] })
      .mockResolvedValueOnce({ rows: [{ total: 1 }] });
    const response = await worker.fetch(request('/api/admin/accounts/firebase-admin-1', 'PATCH', { role: 'student' }, 'admin-token'), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'The last active administrator cannot be changed.' });
  });

  it('refuses to change the last active admin', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ role: 'admin', enabled: 1 }] })
      .mockResolvedValueOnce({ rows: [{ uid: 'admin-2', role: 'admin', enabled: 1, display_name: 'Admin Two', primary_level: null, pathway: null }] })
      .mockResolvedValueOnce({ rows: [{ total: 1 }] });
    const response = await worker.fetch(request('/api/admin/accounts/admin-2', 'PATCH', { role: 'student' }, 'admin-token'), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'The last active administrator cannot be changed.' });
  });

  it('returns a plain message for a disabled account at sign-in', async () => {
    execute.mockResolvedValueOnce({ rows: [{ role: 'student', enabled: 0 }] });
    const response = await worker.fetch(request('/api/me', 'GET', undefined, 'student-token'), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'This account is disabled.' });
  });
});