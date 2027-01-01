import type { Route } from '../router';

export const healthRoutes: Route[] = [
  {
    id: 'health.get',
    method: 'GET',
    path: '/api/health',
    rateLimit: { bucket: 'health' },
    handler: async () => ({ body: { ok: true } }),
  },
];
