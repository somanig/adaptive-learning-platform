import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../worker/db';
import { hasActiveConsent } from '../worker/guardian';
import { createWorker } from '../worker/index';
import { generateQuestion, type Question } from '../shared/questionGenerator';
import { sumBarModel } from '../shared/questionDiagram';

vi.mock('../worker/guardian', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../worker/guardian')>();
  return { ...actual, hasActiveConsent: vi.fn().mockResolvedValue(true) };
});

vi.mock('../worker/db', () => ({ getDb: vi.fn() }));

vi.mock('../shared/questionGenerator', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../shared/questionGenerator')>();
  return { ...actual, generateQuestion: vi.fn() };
});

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

// Synthetic question and curriculum row. No real learner or curriculum data.
const question: Question = {
  text: 'What is 8 + 5?',
  format: 'numeric',
  answer: '13',
  steps: ['Add 8 and 5.', 'The answer is 13.'],
  difficulty: 'easy',
  misconceptionTag: 'synthetic',
  diagram: sumBarModel(8, 5) ?? undefined,
};

const profileRow = { persona: 'student', primary_level: 4, maths_pathway: 'standard' };
const curriculumRow = {
  id: 'mathematics-4-standard-addition-01',
  subject: 'mathematics',
  level: 4,
  pathway: 'standard',
  content_strand: 'Number and Algebra',
  sub_strand: 'Whole Numbers',
  topic: 'Addition and Subtraction',
  objective_code: 'synthetic-01',
  objective_text: 'Synthetic objective',
  notes: null,
};

function nextRequest() {
  return new Request('https://medhora.test/api/practice/next?curriculumId=mathematics-4-standard-addition-01&method=independent', {
    headers: { Authorization: 'Bearer valid-token' },
  });
}

describe('MEDHORA practice route serves only readable diagrams', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    execute.mockReset();
    execute
      .mockResolvedValueOnce({ rows: [profileRow] })
      .mockResolvedValueOnce({ rows: [curriculumRow] })
      .mockResolvedValue({ rows: [] });
    vi.mocked(getDb).mockReturnValue(mockDb as unknown as ReturnType<typeof getDb>);
  });

  it('sends the diagram built from the question numbers', async () => {
    vi.mocked(generateQuestion).mockReturnValue(question);

    const response = await worker.fetch(nextRequest(), env);
    expect(response.status).toBe(200);
    const body = await response.json() as { question: Question };
    expect(body.question.diagram).toEqual(question.diagram);
    expect(hasActiveConsent).toHaveBeenCalled();
  });

  it('drops a diagram that is outside the drawing limits', async () => {
    vi.mocked(generateQuestion).mockReturnValue({
      ...question,
      diagram: { kind: 'bar_model', caption: 'Broken', rows: [] },
    } as unknown as Question);

    const response = await worker.fetch(nextRequest(), env);
    expect(response.status).toBe(200);
    const body = await response.json() as { question: Record<string, unknown> };
    expect(body.question.diagram).toBeUndefined();
    expect(body.question.answer).toBe('13');
  });
});
