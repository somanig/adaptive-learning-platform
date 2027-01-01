import { AppError } from '../../shared';
import { currentTime } from '../deps';
import { readAdminStudentDetail } from '../reads/adminReads';
import type { Route } from '../router';
import { pendingRoutes } from './pending';

// MEDHORA read routes for the admin screen. Only GET routes are moved here;
// every admin write path stays pending (501) until TASK-031.
export const adminRoutes: Route[] = [
  {
    id: 'admin.summary.read',
    method: 'GET',
    path: '/api/admin/summary',
    auth: { roles: ['admin'] },
    rateLimit: { bucket: 'read' },
    handler: async ({ deps }) => ({ body: await deps.adminReads.summary() }),
  },
  {
    id: 'admin.students.list',
    method: 'GET',
    path: '/api/admin/students',
    auth: { roles: ['admin'] },
    rateLimit: { bucket: 'read' },
    handler: async ({ deps, url }) => {
      const search = (url.searchParams.get('search') ?? '').slice(0, 100);
      return { body: { students: await deps.adminReads.listStudents(search) } };
    },
  },
  {
    id: 'admin.students.read',
    method: 'GET',
    path: '/api/admin/students/:uid',
    auth: { roles: ['admin'] },
    rateLimit: { bucket: 'read' },
    handler: async ({ deps, params }) => {
      const uid = params.uid ?? '';
      const detail = await readAdminStudentDetail(
        deps.adminReads,
        deps.practiceStore,
        deps.contentStore,
        uid,
        currentTime(deps),
      );
      if (!detail) throw new AppError('not_found', 'Student not found.');
      return { body: detail };
    },
  },
  ...pendingRoutes('admin', [
    { id: 'admin.pending.post', method: 'POST', path: '/api/admin/*' },
    { id: 'admin.pending.put', method: 'PUT', path: '/api/admin/*' },
    { id: 'admin.pending.patch', method: 'PATCH', path: '/api/admin/*' },
    { id: 'admin.pending.delete', method: 'DELETE', path: '/api/admin/*' },
  ]),
];
