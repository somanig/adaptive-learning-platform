import { readAuditTrail, type AuditFamilyFilter } from '../../admin';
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
  {
    id: 'admin.audit.read',
    method: 'GET',
    path: '/api/admin/audit',
    auth: { roles: ['admin'] },
    rateLimit: { bucket: 'read' },
    handler: async ({ deps, url, identity }) => {
      const family = parseAuditFamily(url.searchParams.get('family'));
      if (family === undefined) throw new AppError('bad_request', 'Family must be all, role, link, release or report.');
      const limit = parseAuditLimit(url.searchParams.get('limit'));
      if (limit === undefined) throw new AppError('bad_request', 'Limit must be a whole number from 1 to 200.');
      const trail = await readAuditTrail(
        deps.sharedStore,
        identity ? { id: identity.userId, role: identity.role } : null,
        { family, limit },
      );
      if (!trail.ok) throw new AppError(trail.status === 403 ? 'forbidden' : 'bad_request', trail.error ?? 'Request refused.');
      return { body: { changes: trail.changes } };
    },
  },
  ...pendingRoutes('admin', [
    { id: 'admin.pending.post', method: 'POST', path: '/api/admin/*' },
    { id: 'admin.pending.put', method: 'PUT', path: '/api/admin/*' },
    { id: 'admin.pending.patch', method: 'PATCH', path: '/api/admin/*' },
    { id: 'admin.pending.delete', method: 'DELETE', path: '/api/admin/*' },
  ]),
];

// Absent means "use the default"; an unusable value means the whole request is
// refused rather than quietly falling back to a filter the admin did not ask for.
function parseAuditFamily(raw: string | null): AuditFamilyFilter | undefined {
  if (raw === null || raw === '') return 'all';
  if (raw === 'all' || raw === 'role' || raw === 'link' || raw === 'release' || raw === 'report') return raw;
  return undefined;
}

function parseAuditLimit(raw: string | null): number | undefined {
  if (raw === null || raw === '') return 50;
  if (!/^[0-9]{1,3}$/.test(raw)) return undefined;
  const value = Number(raw);
  return value >= 1 && value <= 200 ? value : undefined;
}
