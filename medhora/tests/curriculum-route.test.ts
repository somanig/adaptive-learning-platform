import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

const execute = vi.fn();
const close = vi.fn();
const mockDb = { execute, close };
const env = {
  ENVIRONMENT: 'test',
  FIREBASE_PROJECT_ID: 'medhora-pilot-project',
  TURSO_DATABASE_URL: 'libsql://test.example',
};

const worker = createWorker(async (token) => {
  if (token === 'valid-token') return 'firebase-user-123';
  throw new Error('Invalid token');
});

describe('Medhora Worker student curriculum read', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    execute.mockResolvedValue({ rows: [] });
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  });

  it('rejects a curriculum request without an ID token', async () => {
    const response = await worker.fetch(new Request('https://medhora.test/api/me/curriculum'), env);
    expect(response.status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
  });

  it('rejects a bad Firebase ID token', async () => {
    const response = await worker.fetch(new Request('https://medhora.test/api/me/curriculum', {
      headers: { Authorization: 'Bearer invalid-token' },
    }), env);
    expect(response.status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
  });

  it('requires a student profile', async () => {
    execute.mockResolvedValueOnce({ rows: [{ persona: 'parent', primary_level: 4, maths_pathway: null }] });
    const response = await worker.fetch(new Request('https://medhora.test/api/me/curriculum', {
      headers: { Authorization: 'Bearer valid-token' },
    }), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining('student profile') });
  });

  it('returns curriculum rows for the signed-in student level and pathway', async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ persona: 'student', primary_level: 6, maths_pathway: 'standard' }] })
      .mockResolvedValueOnce({ rows: [{ id: 'mathematics-6-standard-algebra-01', subject: 'mathematics', level: 6, pathway: 'standard', content_strand: 'Number and Algebra', sub_strand: 'Algebra', topic: 'Algebra', objective_code: 'P6-ALG-01', objective_text: 'Solve simple equations', notes: null }] });
    const response = await worker.fetch(new Request('https://medhora.test/api/me/curriculum', {
      headers: { Authorization: 'Bearer valid-token' },
    }), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      rows: [{
        id: 'mathematics-6-standard-algebra-01',
        subject: 'mathematics',
        level: 6,
        pathway: 'standard',
        content_strand: 'Number and Algebra',
        sub_strand: 'Algebra',
        topic: 'Algebra',
        objective_code: 'P6-ALG-01',
        objective_text: 'Solve simple equations',
        notes: null,
      }],
    });
    expect(execute).toHaveBeenLastCalledWith(expect.objectContaining({
      sql: expect.stringContaining('FROM curriculum'),
      args: [6, 'standard'],
    }));
    expect(close).toHaveBeenCalled();
  });
});
