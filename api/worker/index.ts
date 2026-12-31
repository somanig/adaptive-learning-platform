import { createApp } from './app';
import { createDepsFromEnv } from './deps';
import type { WorkerEnv } from './env';
import { jsonResponse } from './http';
import { buildRoutes } from './routes';

// Cloudflare Worker entry for the unified API. Stores are wired when the Turso
// adapters from TASK-021 and TASK-022 land. Until then the entry fails closed:
// health answers and every other route gets a safe 503.
export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const deps = createDepsFromEnv(env);
    if (!deps) return unconfiguredResponse(request);
    return createApp(buildRoutes(), deps).fetch(request);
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
