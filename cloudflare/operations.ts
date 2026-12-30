import { createWorker as createPilotWorker, verifyFirebaseToken, type Env } from './worker';
import { databaseFromEnv, type Database } from './database';

export interface WorkerContext { waitUntil(promise: Promise<unknown>): void }

const json = (data: unknown, status = 200, extraHeaders: Record<string, string> = {}) => Response.json(data, {
  status,
  headers: {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    ...extraHeaders,
  },
});

async function healthResponse(env: Env, db: Database): Promise<Response> {
  const now = new Date(), timestamp = now.toISOString(), day = timestamp.slice(0, 10);
  try {
    const [answerState, counters] = await Promise.all([
      db.prepare('SELECT max(created_at) AS last_answer_at FROM attempts').first<{ last_answer_at: string | null }>(),
      db.prepare('SELECT requests,errors FROM ops_daily_counters WHERE day=?').bind(day).first<{ requests: number; errors: number }>(),
    ]);
    const lastAnswerAt = answerState?.last_answer_at ?? null;
    const lastAnswerMs = lastAnswerAt ? Date.parse(lastAnswerAt) : NaN;
    return json({
      ok: true,
      service: 'adaptive-p6-pilot',
      database: 'ok',
      build: env.DEPLOYMENT_BUILD_ID?.trim() || null,
      time: timestamp,
      counters: {
        day,
        requests: counters?.requests ?? 0,
        errors: counters?.errors ?? 0,
        lastAnswerWriteAt: lastAnswerAt,
        lastAnswerWriteAgeSeconds: Number.isFinite(lastAnswerMs)
          ? Math.max(0, Math.floor((now.getTime() - lastAnswerMs) / 1000))
          : null,
      },
    });
  } catch (error) {
    console.error('Health check failed', error instanceof Error ? error.name : 'unknown');
    return json({
      ok: false,
      service: 'adaptive-p6-pilot',
      database: 'unavailable',
      time: timestamp,
    }, 503);
  }
}

/** Record one API request in the background. The health endpoint is read-only and excluded. */
function scheduleOperationalCounter(db: Database, ctx: WorkerContext | undefined, status: number): void {
  if (!ctx?.waitUntil) return;
  const timestamp = new Date().toISOString(), day = timestamp.slice(0, 10);
  const errors = status >= 500 ? 1 : 0;
  const task = db.prepare(`INSERT INTO ops_daily_counters(day,requests,errors,updated_at)
    VALUES(?,1,?,?) ON CONFLICT(day) DO UPDATE SET requests=requests+1,
    errors=errors+excluded.errors,updated_at=excluded.updated_at`)
    .bind(day, errors, timestamp).run().then(() => undefined)
    .catch((error) => {
      console.error('Operational counter update failed', error instanceof Error ? error.name : 'unknown');
    });
  ctx.waitUntil(task);
}

/** Live Worker entry: adds the read-only health check and background operational counters. */
export function createOperationalWorker(verify: (token: string, project: string) => Promise<string> = verifyFirebaseToken) {
  const pilot = createPilotWorker(verify);
  return {
    async fetch(request: Request, env: Env, ctx?: WorkerContext): Promise<Response> {
      const path = new URL(request.url).pathname;
      const db = env.DATABASE ?? databaseFromEnv(env);
      if (path === '/api/health' && request.method === 'GET') return healthResponse(env, db);
      const response = await pilot.fetch(request, env);
      if (path.startsWith('/api/')) scheduleOperationalCounter(db, ctx, response.status);
      return response;
    },
  };
}

export default createOperationalWorker();
