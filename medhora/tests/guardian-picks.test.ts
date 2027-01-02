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
  if (token === 'guardian-token') return 'firebase-guardian-1';
  if (token === 'student-token') return 'firebase-student-1';
  throw new Error('Invalid token');
});

const PICK_ROWS = [
  {
    curriculum_id: 'mathematics-4-common-P4-NA-WHOLE-1-01',
    topic: 'Numbers up to 100 000',
    objective_code: 'P4-NA-WHOLE-1-01',
    rule_id: 'revisit_due',
    reason: "Let's bring back Numbers up to 100 000. It is ready for another look.",
    parent_reason: 'A review of P4-NA-WHOLE-1-01 was due on 2026-12-31T00:00:00.000Z, so the engine picked it first.',
    created_at: '2027-01-01 08:00:00',
  },
];

function respond(options: { guardian?: boolean; linked?: boolean; consent?: boolean } = {}) {
  execute.mockImplementation(async (statement: { sql: string }) => {
    const sql = statement.sql;
    if (sql.includes('FROM medhora_profiles')) {
      return { rows: [{ persona: options.guardian === false ? 'student' : 'parent' }] };
    }
    if (sql.includes('FROM guardian_links')) {
      return { rows: options.linked === false ? [] : [{ 1: 1 }] };
    }
    if (sql.includes('FROM consents')) {
      return { rows: options.consent === false ? [] : [{ 1: 1 }] };
    }
    if (sql.includes('FROM practice_picks')) return { rows: PICK_ROWS };
    return { rows: [] };
  });
}

function request(path: string, token: string) {
  return new Request('https://medhora.test' + path, { headers: { Authorization: `Bearer ${token}` } });
}

describe('guardian reads why the work came up', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  });

  it('returns 401 when signed out', async () => {
    const response = await worker.fetch(new Request('https://medhora.test/api/guardian/children/sample-child/picks'), env);
    expect(response.status).toBe(401);
  });

  it('returns 403 for a student account, before any pick is read', async () => {
    respond({ guardian: false });
    const response = await worker.fetch(request('/api/guardian/children/sample-child/picks', 'student-token'), env);
    expect(response.status).toBe(403);
    expect(execute.mock.calls.some(([statement]) => String((statement as { sql: string }).sql).includes('FROM practice_picks'))).toBe(false);
  });

  it('returns 403 when the child is not actively linked to this guardian', async () => {
    respond({ linked: false });
    const response = await worker.fetch(request('/api/guardian/children/sample-child/picks', 'guardian-token'), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining('No active guardian link') });
  });

  it('returns 403 without analytics consent', async () => {
    respond({ consent: false });
    const response = await worker.fetch(request('/api/guardian/children/sample-child/picks', 'guardian-token'), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: 'ANALYTICS_CONSENT_REQUIRED' });
  });

  it('returns the stored reasons for a linked child', async () => {
    respond();
    const response = await worker.fetch(request('/api/guardian/children/sample-child/picks', 'guardian-token'), env);
    expect(response.status).toBe(200);
    const body = await response.json() as { picks: { ruleId: string; parentReason: string; topic: string }[] };
    expect(body.picks).toHaveLength(1);
    expect(body.picks[0]?.ruleId).toBe('revisit_due');
    expect(body.picks[0]?.topic).toBe('Numbers up to 100 000');
    expect(body.picks[0]?.parentReason).toContain('review');
  });

  it('rejects an over-long child id', async () => {
    respond();
    const response = await worker.fetch(request(`/api/guardian/children/${'x'.repeat(200)}/picks`, 'guardian-token'), env);
    expect(response.status).toBe(400);
  });

  it('reads only the child named in the path, never the guardian', async () => {
    respond();
    await worker.fetch(request('/api/guardian/children/sample-child/picks', 'guardian-token'), env);
    const pickCall = execute.mock.calls.find(([statement]) => String((statement as { sql: string }).sql).includes('FROM practice_picks'));
    expect((pickCall?.[0] as { args: unknown[] }).args).toEqual(['sample-child', 5]);
  });
});
