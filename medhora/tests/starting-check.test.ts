import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { createWorker } from '../worker/index';
import {
  MAX_STARTING_CHECK_TASKS,
  pickStartingCheckRows,
  planStartingCheck,
  startingSentence,
  type StartingCheckAnswer,
} from '../worker/startingCheck';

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

function authed(path: string, init: RequestInit = {}) {
  return new Request(`https://medhora.test${path}`, {
    ...init,
    headers: { Authorization: 'Bearer valid-token', 'Content-Type': 'application/json', ...init.headers },
  });
}

type StubOptions = {
  persona?: string;
  level?: number;
  consent?: boolean;
  savedLevels?: number;
  answersSoFar?: number;
  candidates?: Record<string, unknown>[];
  savedAims?: Record<string, unknown>[];
  answers?: Record<string, unknown>[];
  startingMethod?: string | null;
  startingLevelsMissing?: boolean;
  questionRow?: Record<string, unknown> | null;
};

function stubDb(options: StubOptions = {}) {
  const {
    persona = 'student',
    level = 4,
    consent = true,
    savedLevels = 0,
    answersSoFar = 0,
    candidates = [],
    savedAims = [],
    answers = [],
    startingMethod = null,
    startingLevelsMissing = false,
    questionRow = null,
  } = options;

  execute.mockImplementation(async (arg: { sql: string }) => {
    const sql = String(arg.sql);
    if (sql.includes('FROM medhora_profiles')) {
      return { rows: [{ persona, primary_level: level, maths_pathway: null }] };
    }
    if (sql.includes('guardian_links')) return { rows: consent ? [{ 1: 1 }] : [] };
    if (sql.includes('AS saved')) return { rows: [{ saved: savedLevels, attempts: answersSoFar }] };
    if (sql.includes('INSERT INTO mastery')) return { rows: [] };
    if (sql.includes('INSERT INTO starting_levels')) {
      if (startingLevelsMissing) throw new Error('no such table: starting_levels');
      return { rows: [] };
    }
    if (sql.includes('FROM practice_attempts a') && sql.includes('a.id IN')) return { rows: answers };
    if (sql.includes('FROM starting_levels s')) return { rows: savedAims };
    if (sql.startsWith('SELECT practice_method FROM starting_levels')) {
      if (startingLevelsMissing) throw new Error('no such table: starting_levels');
      return { rows: startingMethod ? [{ practice_method: startingMethod }] : [] };
    }
    if (sql.includes('NOT EXISTS')) return { rows: candidates };
    if (sql.includes('FROM curriculum WHERE id = ?')) return { rows: questionRow ? [questionRow] : [] };
    return { rows: [] };
  });
}

const curriculumRow = {
  id: 'obj-time',
  subject: 'mathematics',
  level: 4,
  pathway: 'common',
  content_strand: 'Measurement and Geometry',
  sub_strand: null,
  topic: 'Time',
  objective_code: 'P4-M3',
  objective_text: 'Tell time',
  notes: null,
};

function answer(overrides: Partial<StartingCheckAnswer> = {}): StartingCheckAnswer {
  return {
    attemptId: 'attempt-1',
    curriculumId: 'obj-number-bonds',
    topic: 'Number bonds',
    objectiveCode: null,
    objectiveText: 'Add two numbers to 20',
    strand: 'Number and Algebra',
    subStrand: null,
    subject: 'mathematics',
    correct: true,
    difficulty: 'easy',
    ...overrides,
  };
}

describe('starting check planning', () => {
  it('picks one question per topic and spreads them across strands', () => {
    const picked = pickStartingCheckRows([
      { topic: 'Numbers up to 100000', strand: 'Number and Algebra' },
      { topic: 'Numbers up to 100000', strand: 'Number and Algebra' },
      { topic: 'Area and perimeter', strand: 'Measurement and Geometry' },
      { topic: 'Charts', strand: 'Statistics' },
      { topic: 'Fractions', strand: 'Number and Algebra' },
    ]);
    expect(picked.map((row) => row.topic)).toEqual([
      'Numbers up to 100000',
      'Area and perimeter',
      'Charts',
    ]);
    expect(picked).toHaveLength(MAX_STARTING_CHECK_TASKS);
  });

  it('places a correct answer at standard on their own and a wrong answer at foundational with help', () => {
    const plan = planStartingCheck(
      'firebase-user-123',
      [
        answer({ attemptId: 'a-right', curriculumId: 'obj-1', topic: 'Fractions', correct: true }),
        answer({ attemptId: 'a-wrong', curriculumId: 'obj-2', topic: 'Time', correct: false }),
      ],
      '2027-01-02T09:00:00.000Z',
    );

    expect(plan.aims.map((aim) => aim.band)).toEqual(['standard', 'foundational']);
    expect(plan.aims.map((aim) => aim.method)).toEqual(['independent', 'guided']);
    expect(plan.aims[0]?.sentence).toBe('You can start Fractions on your own.');
    expect(plan.aims[1]?.sentence).toBe('We will start Time with a little help.');
    expect(plan.startHere?.curriculumId).toBe('obj-2');
    expect(plan.mastery.map((record) => record.objectiveId)).toEqual(['obj-1', 'obj-2']);
  });

  it('keeps mastery provisional, so a starting check never confirms it', () => {
    const plan = planStartingCheck('firebase-user-123', [answer()], '2027-01-02T09:00:00.000Z');
    expect(plan.mastery).toHaveLength(1);
    expect(plan.mastery[0]?.state).not.toBe('demonstrated_independently');
  });

  it('uses plain words only', () => {
    const sentences = [
      startingSentence('Fractions', 'foundational'),
      startingSentence('Fractions', 'standard'),
      startingSentence('Fractions', 'stretch'),
    ];
    for (const sentence of sentences) {
      expect(sentence).not.toMatch(/objective|mastery|band|foundational|standard|stretch|diagnostic|level/i);
      expect(sentence).not.toMatch(/weak|slow|behind|below|struggling|rank|percentile|score/i);
    }
  });
});

describe('Medhora Worker starting check route', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
    stubDb();
  });

  it('rejects a request without an ID token', async () => {
    const response = await worker.fetch(new Request('https://medhora.test/api/me/starting-check'), env);
    expect(response.status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
  });

  it('requires a student profile', async () => {
    stubDb({ persona: 'parent' });
    const response = await worker.fetch(authed('/api/me/starting-check'), env);
    expect(response.status).toBe(403);
  });

  it('requires guardian consent before the check', async () => {
    stubDb({ consent: false });
    const response = await worker.fetch(authed('/api/me/starting-check'), env);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: 'CONSENT_REQUIRED' });
  });

  it('gives a new student up to three questions and stores each one on the server', async () => {
    stubDb({
      candidates: [
        {
          id: 'obj-numbers',
          subject: 'mathematics',
          topic: 'Numbers up to 100000',
          sub_strand: null,
          objective_code: 'P4-N1',
          objective_text: 'Read and write whole numbers',
          content_strand: 'Number and Algebra',
        },
        {
          id: 'obj-area',
          subject: 'mathematics',
          topic: 'Area and perimeter',
          sub_strand: null,
          objective_code: 'P4-M1',
          objective_text: 'Find the area of a rectangle',
          content_strand: 'Measurement and Geometry',
        },
      ],
    });

    const response = await worker.fetch(authed('/api/me/starting-check'), env);

    expect(response.status).toBe(200);
    const body = await response.json() as {
      needed: boolean;
      tasks: { attemptId: string; topic: string; question: { text: string } }[];
    };
    expect(body.needed).toBe(true);
    expect(body.tasks.map((task) => task.topic)).toEqual(['Numbers up to 100000', 'Area and perimeter']);
    for (const task of body.tasks) {
      expect(task.attemptId).toMatch(/[0-9a-f-]{36}/);
      expect(task.question.text.length).toBeGreaterThan(0);
    }
    const inserts = execute.mock.calls.filter(([arg]) =>
      String((arg as { sql: string }).sql).includes('INSERT INTO practice_questions'));
    expect(inserts).toHaveLength(2);
  });

  it('shows the saved starting levels instead of asking again', async () => {
    stubDb({
      savedLevels: 2,
      answersSoFar: 2,
      savedAims: [
        { curriculum_id: 'obj-2', difficulty_band: 'foundational', topic: 'Time', objective_text: 'Tell time' },
        { curriculum_id: 'obj-1', difficulty_band: 'standard', topic: 'Fractions', objective_text: 'Add fractions' },
      ],
    });

    const response = await worker.fetch(authed('/api/me/starting-check'), env);

    expect(response.status).toBe(200);
    const body = await response.json() as {
      needed: boolean;
      tasks?: unknown[];
      startHere: { topic: string };
      practiceHref: string;
    };
    expect(body.needed).toBe(false);
    expect(body.tasks).toBeUndefined();
    expect(body.startHere.topic).toBe('Time');
    expect(body.practiceHref).toBe('/practice?topic=Time&method=guided');
  });

  it('refuses answers that are not saved for this account', async () => {
    stubDb({ answers: [] });
    const response = await worker.fetch(authed('/api/me/starting-check', {
      method: 'POST',
      body: JSON.stringify({ attemptIds: ['missing-attempt'] }),
    }), env);
    expect(response.status).toBe(404);
  });

  it('refuses an empty or oversized set of answers', async () => {
    const empty = await worker.fetch(authed('/api/me/starting-check', {
      method: 'POST',
      body: JSON.stringify({ attemptIds: [] }),
    }), env);
    const tooMany = await worker.fetch(authed('/api/me/starting-check', {
      method: 'POST',
      body: JSON.stringify({ attemptIds: ['a', 'b', 'c', 'd'] }),
    }), env);
    expect(empty.status).toBe(400);
    expect(tooMany.status).toBe(400);
  });

  it('saves the starting level per objective and keeps mastery provisional', async () => {
    stubDb({
      answers: [
        {
          id: 'attempt-right',
          curriculum_id: 'obj-1',
          outcome: 'correct',
          difficulty: 'easy',
          topic: 'Fractions',
          objective_text: 'Add fractions',
        },
        {
          id: 'attempt-wrong',
          curriculum_id: 'obj-2',
          outcome: 'incorrect',
          difficulty: 'easy',
          topic: 'Time',
          objective_text: 'Tell time',
        },
      ],
    });

    const response = await worker.fetch(authed('/api/me/starting-check', {
      method: 'POST',
      body: JSON.stringify({ attemptIds: ['attempt-right', 'attempt-wrong'] }),
    }), env);

    expect(response.status).toBe(200);
    const body = await response.json() as {
      needed: boolean;
      saved: boolean;
      aims: { topic: string; band: string; method: string }[];
      startHere: { topic: string };
      practiceHref: string;
    };
    expect(body.needed).toBe(false);
    expect(body.saved).toBe(true);
    expect(body.aims.map((aim) => [aim.topic, aim.method])).toEqual([
      ['Fractions', 'independent'],
      ['Time', 'guided'],
    ]);
    expect(body.startHere.topic).toBe('Time');
    expect(body.practiceHref).toBe('/practice?topic=Time&method=guided');

    const masteryWrites = execute.mock.calls.filter(([arg]) =>
      String((arg as { sql: string }).sql).includes('INSERT INTO mastery'));
    const levelWrites = execute.mock.calls.filter(([arg]) =>
      String((arg as { sql: string }).sql).includes('INSERT INTO starting_levels'));
    expect(masteryWrites).toHaveLength(2);
    expect(levelWrites).toHaveLength(2);
    expect(masteryWrites.map(([arg]) => (arg as { args: unknown[] }).args[2]))
      .not.toContain('demonstrated_independently');
    expect(levelWrites.map(([arg]) => (arg as { args: unknown[] }).args[2])).toEqual(['standard', 'foundational']);
    expect(levelWrites.map(([arg]) => (arg as { args: unknown[] }).args[3])).toEqual(['independent', 'guided']);
  });

  it('still answers with a starting level when the saved table is not migrated yet', async () => {
    stubDb({
      startingLevelsMissing: true,
      answers: [{
        id: 'attempt-right',
        curriculum_id: 'obj-1',
        outcome: 'correct',
        difficulty: 'medium',
        topic: 'Fractions',
        objective_text: 'Add fractions',
      }],
    });

    const response = await worker.fetch(authed('/api/me/starting-check', {
      method: 'POST',
      body: JSON.stringify({ attemptIds: ['attempt-right'] }),
    }), env);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ saved: false, aims: [{ topic: 'Fractions' }] });
  });

  it('starts practice at the method the starting check placed', async () => {
    stubDb({ questionRow: curriculumRow, startingMethod: 'guided' });

    const response = await worker.fetch(authed('/api/practice/next?curriculumId=obj-time'), env);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ practiceMethod: 'guided' });
  });

  it('lets the child choose a different method after the check', async () => {
    stubDb({ questionRow: curriculumRow, startingMethod: 'guided' });

    const response = await worker.fetch(
      authed('/api/practice/next?curriculumId=obj-time&method=puzzle'),
      env,
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ practiceMethod: 'puzzle' });
  });

  it('keeps the practice default when no starting level is saved', async () => {
    stubDb({ questionRow: curriculumRow, startingLevelsMissing: true });

    const response = await worker.fetch(authed('/api/practice/next?curriculumId=obj-time'), env);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ practiceMethod: 'independent' });
  });

  it('never shows an internal or ability word to the child', async () => {
    stubDb({
      savedLevels: 1,
      answersSoFar: 1,
      savedAims: [{ curriculum_id: 'obj-1', difficulty_band: 'foundational', topic: 'Time', objective_text: 'Tell time' }],
    });

    const response = await worker.fetch(authed('/api/me/starting-check'), env);
    const text = await response.text();

    expect(text).not.toMatch(/objective_id|mastery|curriculum|difficulty_band|diagnostic/i);
    expect(text).not.toMatch(/weak|slow|behind|below|struggling|rank|percentile/i);
  });
});
