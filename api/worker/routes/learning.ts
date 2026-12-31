import { pendingRoutes } from './pending';

// Learning routes arrive with TASK-030. Until then every call is 501.
export const learningRoutes = pendingRoutes('learning', [
  { id: 'learning.pending.get', method: 'GET', path: '/api/learning/*' },
  { id: 'learning.pending.post', method: 'POST', path: '/api/learning/*' },
]);
