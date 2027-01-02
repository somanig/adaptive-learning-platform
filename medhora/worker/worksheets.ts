import type { Client } from '@libsql/client/web';
import { jsonResponse } from './points';

// TASK-088. A parent picks a released topic and prints a paper, with an answer
// sheet. The paper is HTML so the browser's own print dialog does the work, and
// every piece of question text is escaped: a stem is content, not markup.

export type WorksheetDb = Pick<Client, 'execute'>;

const DEFAULT_COUNT = 10;
const MAX_COUNT = 20;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseJson(value: unknown): Record<string, unknown> {
  if (typeof value !== 'string' || !value.trim()) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
}

function firstString(source: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function optionsOf(...sources: Record<string, unknown>[]): string[] {
  for (const source of sources) {
    for (const key of ['options', 'optionsPublic', 'answerOptions']) {
      const value = source[key];
      if (Array.isArray(value)) {
        const options = value.filter((entry): entry is string => typeof entry === 'string' && entry.trim() !== '');
        if (options.length) return options;
      }
    }
  }
  return [];
}

function answerOf(privateData: Record<string, unknown>, reviewData: Record<string, unknown>): string {
  const evaluator = privateData.evaluator && typeof privateData.evaluator === 'object' && !Array.isArray(privateData.evaluator)
    ? privateData.evaluator as Record<string, unknown>
    : {};
  return firstString(privateData, ['answer', 'canonicalAnswer'])
    || firstString(evaluator, ['canonicalAnswer', 'answer'])
    || firstString(reviewData, ['answer', 'canonicalAnswer']);
}

function html(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}

async function isAdult(db: WorksheetDb, uid: string): Promise<boolean> {
  const result = await db.execute({
    sql: 'SELECT persona FROM medhora_profiles WHERE uid = ?',
    args: [uid],
  });
  if (!result.rows.length) return false;
  const persona = String(result.rows[0]?.persona);
  return persona === 'parent' || persona === 'teacher';
}

async function isAdmin(db: WorksheetDb, uid: string): Promise<boolean> {
  const result = await db.execute({ sql: 'SELECT role FROM users WHERE uid = ?', args: [uid] });
  return result.rows.length > 0 && String(result.rows[0]?.role) === 'admin';
}

export async function listPrintableTopics(db: WorksheetDb, uid: string): Promise<Response> {
  if (!(await isAdult(db, uid)) && !(await isAdmin(db, uid))) {
    return jsonResponse({ error: 'A parent or teacher account is required to print papers.' }, 403);
  }
  const result = await db.execute({
    sql: `SELECT t.id, t.objective_id, t.question_count, t.published_at,
            (SELECT COUNT(*) FROM questions q WHERE q.topic_id = t.id AND q.valid = 1) AS available
          FROM topics t
          WHERE t.published_at IS NOT NULL
          ORDER BY t.published_at DESC`,
    args: [],
  });
  return jsonResponse({
    topics: result.rows.map((row) => ({
      id: String(row.id),
      objectiveId: String(row.objective_id),
      publishedAt: String(row.published_at),
      questions: Number(row.available ?? 0),
      printUrl: `/api/worksheets/${String(row.id)}`,
    })),
  });
}

export async function printWorksheet(
  db: WorksheetDb,
  uid: string,
  topicId: string,
  url: URL,
): Promise<Response> {
  if (!(await isAdult(db, uid)) && !(await isAdmin(db, uid))) {
    return jsonResponse({ error: 'A parent or teacher account is required to print papers.' }, 403);
  }

  const requested = Number(url.searchParams.get('count') ?? DEFAULT_COUNT);
  const count = Number.isFinite(requested) ? Math.min(Math.max(Math.trunc(requested), 1), MAX_COUNT) : DEFAULT_COUNT;
  const withAnswers = url.searchParams.get('answers') === '1';

  const topic = await db.execute({
    sql: `SELECT id, objective_id, objective_json, published_at FROM topics
          WHERE id = ? AND published_at IS NOT NULL`,
    args: [topicId],
  });
  if (!topic.rows.length) return html('<p>That topic is not released.</p>', 404);
  const topicRow = topic.rows[0]!;
  const objective = parseJson(topicRow.objective_json);
  const title = firstString(objective, ['title', 'objective', 'name']) || String(topicRow.objective_id);

  const questions = await db.execute({
    sql: `SELECT id, ordinal, public_json, private_json, review_json FROM questions
          WHERE topic_id = ? AND valid = 1 ORDER BY ordinal LIMIT ?`,
    args: [topicId, count],
  });

  const paper = questions.rows.map((row, index) => {
    const publicData = parseJson(row.public_json);
    const privateData = parseJson(row.private_json);
    const reviewData = parseJson(row.review_json);
    return {
      number: index + 1,
      stem: firstString(publicData, ['stem', 'prompt', 'text']) || firstString(reviewData, ['prompt', 'stem']),
      options: optionsOf(publicData, reviewData),
      answer: answerOf(privateData, reviewData),
    };
  });

  const questionBlocks = paper.map((entry) => {
    const options = entry.options.length
      ? `<ol class="options">${entry.options.map((option) => `<li>${escapeHtml(option)}</li>`).join('')}</ol>`
      : '<p class="lines">Answer: ______________________________</p>';
    return `<li class="question"><p class="stem">${escapeHtml(entry.stem || 'Question text is missing.')}</p>${options}</li>`;
  }).join('\n');

  const answerBlocks = paper.map((entry) => {
    const answer = entry.answer ? escapeHtml(entry.answer) : 'Not recorded';
    return `<li>${entry.number}. ${answer}</li>`;
  }).join('\n');

  const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: Georgia, serif; color: #111; margin: 2rem auto; max-width: 46rem; line-height: 1.5; }
  h1 { font-size: 1.4rem; margin-bottom: 0.25rem; }
  .meta { color: #555; font-size: 0.9rem; margin-bottom: 1.5rem; }
  ol.questions { padding-left: 1.5rem; }
  li.question { margin-bottom: 1.1rem; break-inside: avoid; }
  .stem { margin: 0 0 0.35rem; }
  ol.options { margin: 0; padding-left: 1.2rem; }
  .answers { break-before: page; }
  @media print { body { margin: 0; max-width: none; } .answers { break-before: page; } }
</style>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
<p class="meta">Practice paper &middot; ${paper.length} question${paper.length === 1 ? '' : 's'} &middot; Name: ______________________</p>
<ol class="questions">
${questionBlocks || '<li>No released questions are ready for this topic.</li>'}
</ol>
${withAnswers ? `<section class="answers">
<h2>Answer sheet</h2>
<ol class="answers-list">
${answerBlocks || '<li>No answers recorded.</li>'}
</ol>
</section>` : ''}
</body>
</html>`;

  return html(body);
}

export async function handleWorksheetRoute(
  db: WorksheetDb,
  uid: string,
  url: URL,
  request: Request,
): Promise<Response | null> {
  if (!url.pathname.startsWith('/api/worksheets')) return null;
  if (request.method !== 'GET') return jsonResponse({ error: 'Not found.' }, 404);

  const path = url.pathname.slice('/api/worksheets'.length) || '/';
  if (path === '/' || path === '') return listPrintableTopics(db, uid);

  const one = path.match(/^\/([A-Za-z0-9_-]{8,64})$/);
  if (!one) return jsonResponse({ error: 'Not found.' }, 404);
  return printWorksheet(db, uid, one[1]!, url);
}
