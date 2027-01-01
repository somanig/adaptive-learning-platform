import { pendingRoutes } from './pending';

// Question report placeholder (TASK-036). It gets the tighter report bucket so
// the route cannot ship without it.
export const reportRoutes = pendingRoutes('report', [
  { id: 'report.create', method: 'POST', path: '/api/report', rateLimit: { bucket: 'report' } },
]);
