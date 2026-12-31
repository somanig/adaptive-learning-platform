import type { Route } from '../router';

// Public MEDHORA read routes: the Firebase web config and the curriculum
// subject list. Both answer without a sign-in and keep the MEDHORA shapes.
export const publicRoutes: Route[] = [
  {
    id: 'config.read',
    method: 'GET',
    path: '/api/config',
    rateLimit: { bucket: 'read' },
    handler: async ({ deps }) => ({
      body: deps.publicConfig
        ? { configured: true, firebase: deps.publicConfig }
        : { configured: false },
    }),
  },
  {
    id: 'subjects.list',
    method: 'GET',
    path: '/api/subjects',
    rateLimit: { bucket: 'read' },
    handler: async () => ({ body: { subjects: [] } }),
  },
];
