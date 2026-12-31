import type { Env } from './env';
import { getDb } from './db';
import { generateQuestion, checkAnswer } from '../shared/questionGenerator';
import type { Question, CurriculumRow } from '../shared/questionGenerator';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-User-Id',
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

function getUid(request: Request, url: URL): string | null {
  const header = request.headers.get('X-User-Id');
  if (header && header.trim()) return header.trim();
  const q = url.searchParams.get('uid');
  if (q && q.trim()) return q.trim();
  const auth = request.headers.get('Authorization');
  if (auth && auth.toLowerCase().startsWith('bearer ')) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }
  return null;
}

async function handleNext(request: Request, env: Env, url: URL): Promise<Response> {
  const uid = getUid(request, url);
  if (!uid) return jsonResponse({ error: 'Sign-in required.' }, 401);

  const curriculumId = url.searchParams.get('curriculumId');
  if (!curriculumId) return jsonResponse({ error: 'curriculumId is required.' }, 400);

  const db = getDb(env);
  if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);

  try {
    const rowResult = await db.execute({
      sql: `SELECT id, subject, level, pathway, content_strand, sub_strand, topic, objective_code, objective_text, notes
            FROM curriculum WHERE id = ?`,
      args: [curriculumId],
    });
    if (rowResult.rows.length === 0) {
      return jsonResponse({ error: 'Curriculum item not found.' }, 404);
    }
    const r = rowResult.rows[0]!;
    const curriculumRow: CurriculumRow = {
      id: String(r.id),
      subject: String(r.subject),
      level: Number(r.level),
      pathway: String(r.pathway),
      content_strand: String(r.content_strand),
      sub_strand: r.sub_strand === null ? null : String(r.sub_strand),
      topic: String(r.topic),
      objective_code: String(r.objective_code),
      objective_text: String(r.objective_text),
      notes: r.notes === null ? null : String(r.notes),
    };

    const question = generateQuestion(curriculumRow);
    if (!question) {
      return jsonResponse({ error: 'No question template for this topic yet.' }, 404);
    }

    const attemptId = crypto.randomUUID();
    const curriculumTitle = curriculumRow.topic;

    return jsonResponse({
      attemptId,
      curriculumTitle,
      curriculumId: curriculumRow.id,
      question,
    });
  } finally {
    db.close();
  }
}

async function handleAnswer(request: Request, env: Env, url: URL): Promise<Response> {
  const uid = getUid(request, url);
  if (!uid) return jsonResponse({ error: 'Sign-in required.' }, 401);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }

  const attemptId = body?.attemptId;
  const curriculumId = body?.curriculumId;
  const answer = body?.answer;
  const question = body?.question as Question | undefined;

  if (!attemptId || typeof attemptId !== 'string') {
    return jsonResponse({ error: 'attemptId is required.' }, 400);
  }
  if (!curriculumId || typeof curriculumId !== 'string') {
    return jsonResponse({ error: 'curriculumId is required.' }, 400);
  }
  if (typeof answer !== 'string') {
    return jsonResponse({ error: 'answer is required.' }, 400);
  }
  if (!question || typeof question.text !== 'string' || typeof question.answer !== 'string') {
    return jsonResponse({ error: 'question is required.' }, 400);
  }

  const db = getDb(env);
  if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);

  try {
    // Dedup: if this attempt was already recorded, return the stored outcome.
    const existing = await db.execute({
      sql: `SELECT outcome, answer_text FROM practice_attempts WHERE id = ?`,
      args: [attemptId],
    });
    if (existing.rows.length > 0) {
      const row = existing.rows[0]!;
      return jsonResponse({
        outcome: String(row.outcome),
        correctAnswer: question.answer,
        steps: question.steps,
        duplicate: true,
      });
    }

    const outcome = checkAnswer(question, answer) ? 'correct' : 'incorrect';
    await db.execute({
      sql: `INSERT INTO practice_attempts
            (id, uid, curriculum_id, question_json, difficulty, answer_text, outcome)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [
        attemptId,
        uid,
        curriculumId,
        JSON.stringify(question),
        question.difficulty,
        answer,
        outcome,
      ],
    });

    return jsonResponse({
      outcome,
      correctAnswer: question.answer,
      steps: question.steps,
      duplicate: false,
    });
  } finally {
    db.close();
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === '/api/health') {
      // keep lightweight
      return jsonResponse({ ok: true, service: 'medhora-worker' });
    }

    if (url.pathname === '/api/subjects') {
      return jsonResponse({ subjects: [] });
    }

    if (url.pathname === '/api/practice/next' && request.method === 'GET') {
      return handleNext(request, env, url);
    }

    if (url.pathname === '/api/practice/answer' && request.method === 'POST') {
      return handleAnswer(request, env, url);
    }

    return jsonResponse({ error: 'Not found' }, 404);
  },
};
