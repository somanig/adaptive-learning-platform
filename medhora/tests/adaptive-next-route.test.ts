import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';
import { generateQuestion, type CurriculumRow } from '../shared/questionGenerator';
import p4 from '../data/curriculum-p4.json';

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
  if (token === 'student-token') return 'firebase-student-1';
  if (token === 'parent-token') return 'firebase-parent-1';
  throw new Error('Invalid token');
});

type Row = Record<string, unknown>;

// Two real Primary 4 objectives the generator can build a question for, so the
// route is exercised end to end rather than against invented curriculum shape.
const REAL_ROWS = (p4 as CurriculumRow[]).filter((row) => generateQuestion(row) !== null).slice(0, 2);

const CURRICULUM_ROWS: Row[] = REAL_ROWS.map((row) => ({
  id: `${row.subject}-${row.level}-${row.pathway}-${row.objective_code}`,
  subject: row.subject,
  level: row.level,
  pathway: row.pathway,
  content_strand: row.content_strand,
  sub_strand: row.sub_strand,
  topic: row.topic,
  objective_code: row.objective_code,
  objective_text: row.objective_text,
  notes: row.notes,
}));

const FIRST_ID = CURRICULUM_ROWS[0]!.id as string;
const SECOND_ID = CURRICULUM_ROWS[1]!.id as string;
const FIRST_CODE = CURRICULUM_ROWS[0]!.objective_code as string;
const FIRST_TOPIC = CURRICULUM_ROWS[0]!.topic as string;


type Scenario = {
  persona?: string;
  consent?: boolean;
  curriculum?: Row[];
  attempts?: Row[];
  mastery?: Row[];
};

function respond(scenario: Scenario) {
  execute.mockImplementation(async (statement: { sql: string; args?: unknown[] }) => {
    const sql = statement.sql;
    if (sql.includes('FROM medhora_profiles')) {
      return { rows: [{ persona: scenario.persona ?? 'student', primary_level: 4, maths_pathway: null }] };
    }
    if (sql.includes('FROM guardian_links gl')) {
      return { rows: scenario.consent === false ? [] : [{ 1: 1 }] };
    }
    if (sql.includes('FROM curriculum') && sql.includes('is_active = 1')) {
      return { rows: scenario.curriculum ?? CURRICULUM_ROWS };
    }
    if (sql.includes('FROM practice_attempts')) return { rows: scenario.attempts ?? [] };
    if (sql.includes('FROM mastery')) return { rows: scenario.mastery ?? [] };
    if (sql.includes('FROM curriculum WHERE id = ?')) {
      const id = String(statement.args?.[0]);
      return { rows: (scenario.curriculum ?? CURRICULUM_ROWS).filter((row) => row.id === id) };
    }
    if (sql.includes('INSERT INTO practice_questions')) return { rows: [] };
    if (sql.includes('INSERT INTO practice_picks')) return { rows: [] };
    return { rows: [] };
  });
}

function request(path: string, token?: string) {
  return new Request('https://medhora.test' + path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

function savedPickArgs(): unknown[] | null {
  const call = execute.mock.calls.find(([statement]) => String((statement as { sql: string }).sql).includes('INSERT INTO practice_picks'));
  return call ? ((call[0] as { args: unknown[] }).args) : null;
}

describe('MEDHORA adaptive next question', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  });

  it('returns 401 when signed out', async () => {
    const response = await worker.fetch(request('/api/practice/next?adaptive=1'), env);
    expect(response.status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
  });

  it('returns 403 for a non-student account', async () => {
    respond({ persona: 'parent' });
    const response = await worker.fetch(request('/api/practice/next?adaptive=1', 'parent-token'), env);
    expect(response.status).toBe(403);
  });

  it('still refuses practice without guardian consent', async () => {
    respond({ consent: false });
    const response = await worker.fetch(request('/api/practice/next?adaptive=1', 'student-token'), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: 'CONSENT_REQUIRED' });
    expect(savedPickArgs()).toBeNull();
  });

  it('picks the objective with recent mistakes, saves the reason and returns the question for it', async () => {
    respond({
      attempts: [
        { curriculum_id: FIRST_ID, attempts: 3, correct: 1, last_attempt_at: '2026-12-31 10:00:00' },
        { curriculum_id: SECOND_ID, attempts: 4, correct: 4, last_attempt_at: '2026-12-31 11:00:00' },
      ],
    });

    const response = await worker.fetch(request('/api/practice/next?adaptive=1&method=independent', 'student-token'), env);
    expect(response.status).toBe(200);
    const body = await response.json() as {
      curriculumId: string;
      question: { text: string; answer: string };
      adaptive: { ruleId: string; reason: string; objective: { topic: string; code: string } };
    };
    expect(body.curriculumId).toBe(FIRST_ID);
    expect(body.adaptive.ruleId).toBe('needs_work');
    expect(body.adaptive.objective.topic).toBe(FIRST_TOPIC);
    expect(body.adaptive.reason).toContain('1 of 3');
    expect(body.question.text.length).toBeGreaterThan(0);

    const pickArgs = savedPickArgs();
    expect(pickArgs).toBeTruthy();
    expect(pickArgs).toEqual([
      'firebase-student-1',
      FIRST_ID,
      'mathematics',
      FIRST_TOPIC,
      FIRST_CODE,
      'needs_work',
      body.adaptive.reason,
      expect.stringContaining(FIRST_CODE),
    ]);
  });

  it('ignores a curriculum id sent by the client when adaptive is on', async () => {
    respond({
      attempts: [
        { curriculum_id: FIRST_ID, attempts: 2, correct: 0, last_attempt_at: '2026-12-31 10:00:00' },
      ],
    });

    const response = await worker.fetch(
      request(`/api/practice/next?adaptive=1&curriculumId=${SECOND_ID}&method=independent`, 'student-token'),
      env,
    );
    const body = await response.json() as { curriculumId: string; adaptive: { ruleId: string } };
    expect(body.curriculumId).toBe(FIRST_ID);
    expect(body.adaptive.ruleId).toBe('needs_work');
  });

  it('starts a new objective when nothing has been practised yet and stores that reason', async () => {
    respond({});

    const response = await worker.fetch(request('/api/practice/next?adaptive=1', 'student-token'), env);
    const body = await response.json() as { curriculumId: string; adaptive: { ruleId: string; reason: string } };
    expect(body.curriculumId).toBe(FIRST_ID);
    expect(body.adaptive.ruleId).toBe('new_objective');
    expect(body.adaptive.reason).toContain('Something new today');
    expect(savedPickArgs()?.[5]).toBe('new_objective');
  });

  it('returns 404 when no curriculum is loaded for the student level', async () => {
    respond({ curriculum: [] });
    const response = await worker.fetch(request('/api/practice/next?adaptive=1', 'student-token'), env);
    expect(response.status).toBe(404);
    expect(savedPickArgs()).toBeNull();
  });

  it('keeps the plain curriculum id route working unchanged', async () => {
    respond({});
    const response = await worker.fetch(
      request(`/api/practice/next?curriculumId=${FIRST_ID}&method=visual`, 'student-token'),
      env,
    );
    expect(response.status).toBe(200);
    const body = await response.json() as { curriculumId: string; adaptive?: unknown };
    expect(body.curriculumId).toBe(FIRST_ID);
    expect(body.adaptive).toBeUndefined();
    expect(savedPickArgs()).toBeNull();
  });
});
