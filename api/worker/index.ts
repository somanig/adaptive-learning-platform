import { createApp } from './app';
import { createDepsFromEnv } from './deps';
import type { WorkerEnv } from './env';
import { createDailyHealthEmailJob } from './healthEmailJob';
import { jsonResponse } from './http';
import { createTursoRetentionJob } from './retentionJob';
import { buildRoutes } from './routes';
import { runScheduledRetention } from './scheduled';
import { runScheduledHealthEmail } from './scheduledHealth';

// Cloudflare Worker entry for the unified API. Stores are wired when the Turso
// adapters from TASK-021 and TASK-022 land. Until then the entry fails closed:
// health answers and every other route gets a safe 503.
export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const deps = createDepsFromEnv(env);
    if (!deps) return unconfiguredResponse(request);
    return createApp(buildRoutes(), deps).fetch(request);
  },

  // Daily tick from the cron trigger in wrangler.jsonc: retention runs behind
  // the guardian safety gate, and the owner health email runs independently.
  async scheduled(
    controller: { scheduledTime: number },
    env: WorkerEnv,
    ctx: { waitUntil(promise: Promise<unknown>): void },
  ): Promise<void> {
    ctx.waitUntil(Promise.all([
      runScheduledRetention(controller, env, { factory: createTursoRetentionJob }),
      runScheduledHealthEmail(controller, env, { factory: createDailyHealthEmailJob }),
    ]));
  },
};

function unconfiguredResponse(request: Request): Response {
  const url = new URL(request.url);
  if (url.pathname === '/api/health') {
    if (request.method === 'GET') return jsonResponse({ ok: true });
    return jsonResponse(
      { error: 'method_not_allowed', message: 'Method not allowed.' },
      405,
      { Allow: 'GET' },
    );
  }
  return jsonResponse(
    { error: 'unavailable', message: 'The API is not configured yet.' },
    503,
  );
}
