import { pendingRoutes } from './pending';

// Admin routes arrive with TASK-024 and TASK-031. Until then every call is 501.
export const adminRoutes = pendingRoutes('admin', [
  { id: 'admin.pending.get', method: 'GET', path: '/api/admin/*' },
  { id: 'admin.pending.post', method: 'POST', path: '/api/admin/*' },
  { id: 'admin.pending.patch', method: 'PATCH', path: '/api/admin/*' },
]);
