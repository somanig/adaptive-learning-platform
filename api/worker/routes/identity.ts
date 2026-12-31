import { AppError } from '../../shared';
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
];
