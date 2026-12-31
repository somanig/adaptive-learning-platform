// Local synthetic server for browser tests. Uses in-memory SQLite and a test-only
// token verifier. It never connects to the live database or to Firebase.
import { createServer } from 'node:http';
import { readdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createOperationalWorker } from '../cloudflare/operations';
import type { D1Database, D1Result, D1Statement } from '../cloudflare/worker';

const root = fileURLToPath(new URL('../cloudflare-dist/', import.meta.url));
const migrations = fileURLToPath(new URL('../cloudflare/migrations/', import.meta.url));
const port = Number(process.env.PORT ?? 4180);

function makeDatabase() {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of readdirSync(migrations).filter((name) => name.endsWith('.sql')).sort()) {
    sqlite.exec(readFileSync(join(migrations, file), 'utf8'));
  }
  const db: D1Database = {
    prepare(sql) {
      let values: (string | number | null)[] = [];
      const statement: D1Statement = {
        bind(...next) { values = next as (string | number | null)[]; return statement; },
        async first<T>() { return (sqlite.prepare(sql).get(...values) ?? null) as T | null; },
        async all<T>(): Promise<D1Result<T>> {
          return { results: sqlite.prepare(sql).all(...values) as T[], meta: { changes: 0, rows_read: 0, rows_written: 0 } };
        },
        async run(): Promise<D1Result> {
          const result = sqlite.prepare(sql).run(...values);
          return { results: [], meta: { changes: Number(result.changes), rows_read: 0, rows_written: Number(result.changes) } };
        },
      };
      return statement;
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results: D1Result[] = [];
        for (const statement of statements) results.push(await statement.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    },
  };
  sqlite.prepare("INSERT INTO users(uid,role,enabled) VALUES('synthetic-student','student',1)").run();
  const objective = {
    title: 'Synthetic fractions',
    pathway: 'P6 Standard',
    summary: 'A synthetic topic for browser testing. No learner data is used.',
    workedExample: {
      problem: 'What is 1/2 + 1/4?',
      steps: [{ title: 'Make the denominators the same', explanation: '1/2 is the same as 2/4.' }],
      finalAnswer: '3/4',
    },
  };
  sqlite.prepare(`INSERT INTO topics(id,objective_id,digest,objective_json,question_count,release_digest,published_by,published_at)
    VALUES('synthetic-topic','synthetic-objective','synthetic-v1',?,1,'synthetic-v1','synthetic-admin','2026-12-30T00:00:00.000Z')`)
    .run(JSON.stringify(objective));
  const evaluator = { evaluatorId: 'synthetic_eval', evaluatorVersion: '1.0.0', evaluatorType: 'deterministic_numeric', canonicalAnswer: '42' };
  sqlite.prepare(`INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example)
    VALUES('synthetic-question','synthetic-topic','synthetic-v1',0,'guided_practice',1,?,?,?,1,0)`).run(
    JSON.stringify({ questionId: 'synthetic-question', stem: 'What is the synthetic answer?', optionsPublic: [], hintsSafe: {}, format: 'numeric' }),
    JSON.stringify({ evaluator, explanation: 'Synthetic explanation.' }),
    JSON.stringify({ prompt: 'What is the synthetic answer?', answer: '42', workedSolution: 'Use 42.', hintLadder: {}, options: [] }),
  );
  return { db, sqlite };
}

async function syntheticVerify(token: string) {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid synthetic token.');
  const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as { sub?: string; email_verified?: boolean };
  if (!payload.sub || payload.email_verified !== true) throw new Error('Invalid synthetic account.');
  sqlite.prepare("INSERT OR IGNORE INTO users(uid,role,enabled) VALUES(?,'student',1)").run(payload.sub);
  return payload.sub;
}

const { db, sqlite } = makeDatabase();
const allow = { limit: async () => ({ success: true }) };
const env = {
  DATABASE: db,
  FIREBASE_PROJECT_ID: 'synthetic-project',
  FIREBASE_WEB_CONFIG: JSON.stringify({
    projectId: 'synthetic-project',
    apiKey: 'synthetic-api-key',
    authDomain: 'synthetic.firebaseapp.com',
    appId: '1:1:web:synthetic',
  }),
  DEPLOYMENT_BUILD_ID: 'synthetic-browser-test-build',
  API_IP_LIMITER: allow,
  USER_API_LIMITER: allow,
  USER_WRITE_LIMITER: allow,
};
const worker = createOperationalWorker(syntheticVerify);

function contentType(file: string) {
  const extension = extname(file);
  if (extension === '.html') return 'text/html; charset=utf-8';
  if (extension === '.js') return 'text/javascript; charset=utf-8';
  if (extension === '.css') return 'text/css; charset=utf-8';
  if (extension === '.svg') return 'image/svg+xml';
  if (extension === '.json') return 'application/json';
  if (extension === '.png') return 'image/png';
  if (extension === '.jpg' || extension === '.jpeg') return 'image/jpeg';
  if (extension === '.webp') return 'image/webp';
  return 'application/octet-stream';
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', `http://127.0.0.1:${port}`);
    if (url.pathname.startsWith('/api/')) {
      const chunks: Buffer[] = [];
      let length = 0;
      for await (const chunk of request) {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        length += buffer.length;
        if (length > 65536) { response.writeHead(413); response.end(); return; }
        chunks.push(buffer);
      }
      const headers = new Headers();
      for (const [key, value] of Object.entries(request.headers)) {
        if (typeof value === 'string') headers.set(key, value);
      }
      const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : Buffer.concat(chunks);
      const webRequest = new Request(url, {
        method: request.method,
        headers,
        ...(body && body.length ? { body } : {}),
      });
      const pending: Promise<unknown>[] = [];
      const webResponse = await worker.fetch(webRequest, env, { waitUntil: (promise) => { pending.push(promise); } });
      await Promise.all(pending);
      response.writeHead(webResponse.status, Object.fromEntries(webResponse.headers.entries()));
      response.end(Buffer.from(await webResponse.arrayBuffer()));
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') { response.writeHead(405); response.end(); return; }
    const relative = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '');
    const file = normalize(join(root, relative));
    if (!file.startsWith(root)) { response.writeHead(403); response.end(); return; }
    let data: Buffer;
    try { data = await readFile(file); } catch { response.writeHead(404); response.end('Not found'); return; }
    response.writeHead(200, { 'Content-Type': contentType(file), 'Cache-Control': 'no-store' });
    response.end(request.method === 'HEAD' ? undefined : data);
  } catch (error) {
    console.error('Synthetic pilot test server error', error instanceof Error ? error.name : 'unknown');
    response.writeHead(500); response.end('Server error');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Synthetic Cloudflare pilot test server listening on http://127.0.0.1:${port}`);
});

function close() { server.close(() => { sqlite.close(); process.exit(0); }); }
process.on('SIGTERM', close);
process.on('SIGINT', close);
