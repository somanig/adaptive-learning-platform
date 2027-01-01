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

function request(path: string, token?: string) {
  return new Request('https://medhora.test' + path, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

let reviewRows: unknown[] = [];
let enrollRows: unknown[] = [];
let consentRows: unknown[] = [];

beforeEach(() => {
  vi.clearAllMocks();
  reviewRows = [];
  enrollRows = [];
  consentRows = [];
  vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  execute.mockImplementation(async ({ sql }: { sql: string }) => {
    if (sql.includes('FROM users WHERE uid')) return { rows: [{ role: 'admin', enabled: 1 }] };
    if (sql.includes('FROM review_events')) return { rows: reviewRows };
    if (sql.includes('FROM enrollment_requests')) return { rows: enrollRows };
    if (sql.includes('FROM consents')) return { rows: consentRows };
    if (sql.includes('SELECT role, enabled FROM users')) return { rows: [{ role: 'student', enabled: 1 }] };
    return { rows: [] };
  });
});

function studentRoleMock() {
  execute.mockImplementation(async ({ sql }: { sql: string }) => {
    if (sql.includes('SELECT role, enabled FROM users')) return { rows: [{ role: 'student', enabled: 1 }] };
    return { rows: [] };
  });
}

describe('audit trail routes', () => {
  it('returns 401 without a token', async () => {
    const response = await worker.fetch(request('/api/admin/audit'), env);
    expect(response.status).toBe(401);
  });

  it('returns 403 for a non-admin', async () => {
    studentRoleMock();
    const response = await worker.fetch(request('/api/admin/audit', 'student-token'), env);
    expect(response.status).toBe(403);
  });

  it('merges all kinds newest first', async () => {
    reviewRows = [
      { id: 'r1', topic_id: 'target-1', question_id: null, uid: 'actor-1', action: 'account_change', details: JSON.stringify({ targetUid: 'target-1', displayName: 'Target One', fromRole: 'student', toRole: 'guardian', fromEnabled: 1, toEnabled: 1 }), at: '2027-01-01T12:00:00.000Z', actor_role: 'admin', actor_name: 'Actor One' },
      { id: 'r2', topic_id: 'topic-1', question_id: 'q-1', uid: 'actor-2', action: 'signoff', details: JSON.stringify({ decision: 'approved' }), at: '2027-01-01T11:00:00.000Z', actor_role: 'reviewer', actor_name: 'Reviewer One' },
    ];
    enrollRows = [
      { uid: 'learner-1', status: 'approved', created_at: '2027-01-01T09:00:00.000Z', decided_at: '2027-01-01T10:00:00.000Z', decided_by: 'actor-3', actor_role: 'admin', actor_name: 'Actor Three', target_name: 'Learner One' },
    ];
    consentRows = [
      { id: 'c1', learner_id: 'learner-2', guardian_user_id: 'actor-4', scope: 'practice', granted_at: '2027-01-01T09:30:00.000Z', withdrawn_at: null, actor_role: 'guardian', actor_name: 'Guardian One', target_name: 'Learner Two' },
    ];
    const response = await worker.fetch(request('/api/admin/audit', 'admin-token'), env);
    expect(response.status).toBe(200);
    const data = await response.json() as { entries: { kind: string; at: string }[] };
    expect(data.entries.length).toBe(4);
    expect(data.entries.map((e) => e.kind)).toEqual(['account', 'review', 'enrollment', 'enrollment']);
    expect(data.entries[0]!.at >= data.entries[1]!.at).toBe(true);
  });

  it('filters by kind', async () => {
    reviewRows = [
      { id: 'r1', topic_id: 'target-1', question_id: null, uid: 'actor-1', action: 'account_change', details: JSON.stringify({ targetUid: 'target-1', displayName: 'Target One', fromRole: 'student', toRole: 'guardian', fromEnabled: 1, toEnabled: 1 }), at: '2027-01-01T12:00:00.000Z', actor_role: 'admin', actor_name: 'Actor One' },
    ];
    const response = await worker.fetch(request('/api/admin/audit?kind=account', 'admin-token'), env);
    expect(response.status).toBe(200);
    const data = await response.json() as { entries: { kind: string }[] };
    expect(data.entries.every((e) => e.kind === 'account')).toBe(true);
  });

  it('filters by actor', async () => {
    reviewRows = [
      { id: 'r1', topic_id: 'target-1', question_id: null, uid: 'actor-1', action: 'account_change', details: JSON.stringify({ targetUid: 'target-1', displayName: 'Target One', fromRole: 'student', toRole: 'guardian', fromEnabled: 1, toEnabled: 1 }), at: '2027-01-01T12:00:00.000Z', actor_role: 'admin', actor_name: 'Actor One' },
    ];
    const response = await worker.fetch(request('/api/admin/audit?actor=actor-1', 'admin-token'), env);
    expect(response.status).toBe(200);
    const data = await response.json() as { entries: { actorUid: string }[] };
    expect(data.entries.every((e) => e.actorUid === 'actor-1')).toBe(true);
  });

  it('filters by target', async () => {
    reviewRows = [
      { id: 'r1', topic_id: 'target-1', question_id: null, uid: 'actor-1', action: 'account_change', details: JSON.stringify({ targetUid: 'target-1', displayName: 'Target One', fromRole: 'student', toRole: 'guardian', fromEnabled: 1, toEnabled: 1 }), at: '2027-01-01T12:00:00.000Z', actor_role: 'admin', actor_name: 'Actor One' },
    ];
    const response = await worker.fetch(request('/api/admin/audit?target=target-1', 'admin-token'), env);
    expect(response.status).toBe(200);
    const data = await response.json() as { entries: { targetUid: string | null }[] };
    expect(data.entries.length).toBe(1);
    expect(data.entries[0]!.targetUid).toBe('target-1');
  });

  it('filters by date range', async () => {
    reviewRows = [
      { id: 'r1', topic_id: 'target-1', question_id: null, uid: 'actor-1', action: 'account_change', details: JSON.stringify({ targetUid: 'target-1', displayName: 'Target One', fromRole: 'student', toRole: 'guardian', fromEnabled: 1, toEnabled: 1 }), at: '2027-01-01T12:00:00.000Z', actor_role: 'admin', actor_name: 'Actor One' },
    ];
    const response = await worker.fetch(request('/api/admin/audit?from=2027-01-02&to=2027-01-03', 'admin-token'), env);
    expect(response.status).toBe(200);
    const data = await response.json() as { entries: unknown[] };
    expect(data.entries.length).toBe(0);
  });

  it('caps limit at 200 and rejects bad values', async () => {
    reviewRows = Array.from({ length: 250 }, (_, i) => ({
      id: `r${i}`, topic_id: 'target-1', question_id: null, uid: 'actor-1', action: 'account_change',
      details: JSON.stringify({ targetUid: 'target-1', displayName: 'Target One', fromRole: 'student', toRole: 'guardian', fromEnabled: 1, toEnabled: 1 }),
      at: `2027-01-01T12:00:${String(i % 60).padStart(2, '0')}.000Z`, actor_role: 'admin', actor_name: 'Actor One',
    }));
    const ok = await worker.fetch(request('/api/admin/audit?limit=200', 'admin-token'), env);
    expect(ok.status).toBe(200);
    const okData = await ok.json() as { entries: unknown[] };
    expect(okData.entries.length).toBe(200);

    const badLimit = await worker.fetch(request('/api/admin/audit?limit=201', 'admin-token'), env);
    expect(badLimit.status).toBe(400);
    const badZero = await worker.fetch(request('/api/admin/audit?limit=0', 'admin-token'), env);
    expect(badZero.status).toBe(400);
    const badText = await worker.fetch(request('/api/admin/audit?limit=abc', 'admin-token'), env);
    expect(badText.status).toBe(400);
  });

  it('rejects bad dates and bad kind', async () => {
    const badFrom = await worker.fetch(request('/api/admin/audit?from=not-a-date', 'admin-token'), env);
    expect(badFrom.status).toBe(400);
    const badTo = await worker.fetch(request('/api/admin/audit?to=2027-13-40', 'admin-token'), env);
    expect(badTo.status).toBe(400);
    const badKind = await worker.fetch(request('/api/admin/audit?kind=foo', 'admin-token'), env);
    expect(badKind.status).toBe(400);
  });

  it('defaults to 50 entries', async () => {
    reviewRows = Array.from({ length: 80 }, (_, i) => ({
      id: `r${i}`, topic_id: 'target-1', question_id: null, uid: 'actor-1', action: 'account_change',
      details: JSON.stringify({ targetUid: 'target-1', displayName: 'Target One', fromRole: 'student', toRole: 'guardian', fromEnabled: 1, toEnabled: 1 }),
      at: `2027-01-01T12:00:${String(i % 60).padStart(2, '0')}.000Z`, actor_role: 'admin', actor_name: 'Actor One',
    }));
    const response = await worker.fetch(request('/api/admin/audit', 'admin-token'), env);
    expect(response.status).toBe(200);
    const data = await response.json() as { entries: unknown[] };
    expect(data.entries.length).toBe(50);
  });
});
