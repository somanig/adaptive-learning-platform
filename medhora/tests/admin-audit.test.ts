import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';
import { classifyAuditAction, readAuditTrail } from '../worker/auditTrail';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

type Row = Record<string, unknown>;
type Query = { sql: string; args?: unknown[] };

const execute = vi.fn(async (_query: Query) => ({ rows: [] as Row[] }));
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

function request(path: string, method = 'GET', token = 'admin-token') {
  return new Request('https://medhora.test' + path, {
    method,
    headers: { Authorization: `Bearer ${token}` },
  });
}

// Made-up ids only. The email and name columns exist in the live tables and
// must never appear in a change line.
const ENROLLMENTS: Row[] = [
  { uid: 'learner-a', status: 'approved', decided_by: 'admin-1', decided_at: '2026-12-31T10:01:00.000Z', email: 'sentinel@example.test' },
  { uid: 'learner-b', status: 'denied', decided_by: 'admin-1', decided_at: '2026-12-31T10:00:00.000Z', email: 'sentinel@example.test' },
  { uid: 'learner-c', status: 'pending', decided_by: null, decided_at: null, email: 'sentinel@example.test' },
];
const LINKS: Row[] = [
  { id: 'link-1', guardian_user_id: 'guardian-1', learner_id: 'learner-a', status: 'revoked', created_at: '2026-12-30 09:00:00', updated_at: '2026-12-31 09:00:00' },
];
const CONSENTS: Row[] = [
  { id: 'consent-1', guardian_user_id: 'guardian-1', learner_id: 'learner-a', granted_at: '2026-12-30 09:05:00', withdrawn_at: null },
];
const RELEASES: Row[] = [
  { id: 'release-1', action: 'release', topic_id: 'topic-a', actor_uid: 'admin-1', acted_at: '2026-12-31T10:05:00.000Z' },
  { id: 'release-2', action: 'withdraw', topic_id: 'topic-b', actor_uid: 'admin-1', acted_at: '2026-12-31T09:05:00.000Z' },
];

function tableRows(sql: string): Row[] {
  if (sql.includes('FROM users')) return [{ role: 'admin', enabled: 1 }];
  if (sql.includes('FROM enrollment_requests')) return ENROLLMENTS;
  if (sql.includes('FROM guardian_links')) return LINKS;
  if (sql.includes('FROM consents')) return CONSENTS;
  if (sql.includes('FROM release_audit')) return RELEASES;
  return [];
}

describe('MEDHORA administrator change history', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    execute.mockImplementation(async (query: Query) => ({ rows: tableRows(query.sql) }));
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  });

  it('lists role, link and release changes newest first with actor and time', async () => {
    const response = await worker.fetch(request('/api/admin/audit'), env);
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    const body = await response.json() as { changes: { id: string; family: string; action: string; actor: string | null; at: string }[] };

    expect(body.changes.map((change) => change.id)).toEqual([
      'release:release-1',
      'enrollment:learner-a',
      'enrollment:learner-b',
      'release:release-2',
      'link:link-1:revoked',
      'consent:consent-1',
      'link:link-1',
    ]);
    expect(body.changes.map((change) => change.action)).toEqual([
      'release',
      'user.role_assigned',
      'user.role_refused',
      'withdraw',
      'guardian.link_revoked',
      'guardian.consent_granted',
      'guardian.link_created',
    ]);
    expect(body.changes[0]).toMatchObject({ family: 'release', actor: 'admin-1', target: 'topic-a' });
    expect(body.changes[1]).toMatchObject({ family: 'role', actor: 'admin-1', target: 'learner-a' });
    // SQLite `datetime('now')` rows arrive without a zone and are shown as ISO.
    const consent = body.changes.find((change) => change.id === 'consent:consent-1');
    expect(consent?.at).toBe('2026-12-30T09:05:00.000Z');
    // Nothing from the email column and no learner name reaches the screen.
    expect(JSON.stringify(body)).not.toContain('sentinel@example.test');
  });

  it('filters by family and refuses an unknown family or limit', async () => {
    const roles = await worker.fetch(request('/api/admin/audit?family=role'), env);
    const roleBody = await roles.json() as { changes: { family: string }[] };
    expect(roleBody.changes).toHaveLength(2);
    expect(roleBody.changes.every((change) => change.family === 'role')).toBe(true);

    const reports = await worker.fetch(request('/api/admin/audit?family=report'), env);
    expect(await reports.json()).toEqual({ changes: [] });

    expect((await worker.fetch(request('/api/admin/audit?family=everything'), env)).status).toBe(400);
    expect((await worker.fetch(request('/api/admin/audit?limit=0'), env)).status).toBe(400);
    expect((await worker.fetch(request('/api/admin/audit?limit=abc'), env)).status).toBe(400);
    expect((await worker.fetch(request('/api/admin/audit?limit=500'), env)).status).toBe(400);
  });

  it('honours the limit and only queries the tables it needs', async () => {
    const response = await worker.fetch(request('/api/admin/audit?family=release&limit=1'), env);
    const body = await response.json() as { changes: { id: string }[] };
    expect(body.changes.map((change) => change.id)).toEqual(['release:release-1']);
    const sql = execute.mock.calls.map(([query]) => (query as Query).sql);
    expect(sql.some((statement) => statement.includes('FROM enrollment_requests'))).toBe(false);
    expect(sql.some((statement) => statement.includes('FROM guardian_links'))).toBe(false);
    expect(sql.some((statement) => statement.includes('FROM release_audit'))).toBe(true);
  });

  it('refuses a signed-in account without the administrator role', async () => {
    execute.mockImplementation(async (query: Query) => ({
      rows: query.sql.includes('FROM users') ? [{ role: 'student', enabled: 1 }] : [],
    }));
    const response = await worker.fetch(request('/api/admin/audit', 'GET', 'student-token'), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'Administrator access required.' });
  });
});

describe('audit trail reader', () => {
  it('maps each action code to one family and drops request traffic', () => {
    expect(classifyAuditAction('user.role_assigned')).toBe('role');
    expect(classifyAuditAction('guardian.link_created')).toBe('link');
    expect(classifyAuditAction('guardian.consent_withdrawn')).toBe('link');
    expect(classifyAuditAction('release')).toBe('release');
    expect(classifyAuditAction('withdraw')).toBe('release');
    expect(classifyAuditAction('api.request')).toBeNull();
  });

  it('skips rows with no usable time and keeps the newest rows only', async () => {
    execute.mockImplementation(async (query: Query) => ({
      rows: query.sql.includes('FROM enrollment_requests')
        ? [
            { uid: 'learner-a', status: 'approved', decided_by: null, decided_at: null },
            { uid: 'learner-b', status: 'approved', decided_by: null, decided_at: '2026-12-31T10:00:00.000Z' },
            { uid: 'learner-c', status: 'approved', decided_by: null, decided_at: '2026-12-31T11:00:00.000Z' },
          ]
        : [],
    }));
    const changes = await readAuditTrail(mockDb as never, { family: 'role', limit: 1 });
    expect(changes.map((change) => change.id)).toEqual(['enrollment:learner-c']);
  });
});
