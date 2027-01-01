import { AppError } from '../../shared';
import { readMedhoraProfile } from '../reads/profile';
import type { Route } from '../router';

export const identityRoutes: Route[] = [
  {
    id: 'identity.me',
    method: 'GET',
    path: '/api/me',
    auth: { roles: ['student', 'guardian', 'admin'] },
    rateLimit: { bucket: 'read' },
    handler: async ({ identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      return { body: { user: { id: identity.userId, role: identity.role } } };
    },
  },
  {
    id: 'identity.profile.read',
    method: 'GET',
    path: '/api/me/profile',
    auth: { roles: ['student', 'guardian', 'admin'] },
    rateLimit: { bucket: 'read' },
    handler: async ({ deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const profile = await readMedhoraProfile(deps.guardianStore, identity.userId);
      return { body: { profile } };
    },
  },
];
