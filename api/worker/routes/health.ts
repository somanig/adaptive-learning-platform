import type { Route } from '../router';

export const healthRoutes: Route[] = [
  {
    id: 'health.get',
    method: 'GET',
    path: '/api/health',
    handler: async () => ({ body: { ok: true } }),
  },
];
