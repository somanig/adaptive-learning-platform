import { pendingRoutes } from './pending';

// Content routes arrive with TASK-024 and TASK-027. Until then every call is 501.
export const contentRoutes = pendingRoutes('content', [
  { id: 'content.pending.get', method: 'GET', path: '/api/content/*' },
  { id: 'content.pending.post', method: 'POST', path: '/api/content/*' },
]);
