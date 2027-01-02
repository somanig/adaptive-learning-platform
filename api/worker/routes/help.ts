import { AppError, WORKSPACES, helpPageFor, requireEnum } from '../../shared';
import type { Route } from '../router';

// TASK-083. The help page is the same for everyone who reads it and holds no
// learner data, so it answers without a sign-in. The workspace must be named:
// there is no default, so a caller cannot show the wrong answers by omission.
// A caller cannot set the support mailbox either; that is owner configuration.
export const helpRoutes: Route[] = [
  {
    id: 'help.read',
    method: 'GET',
    path: '/api/help',
    rateLimit: { bucket: 'read' },
    handler: async ({ url }) => {
      const raw = url.searchParams.get('workspace');
      if (raw === null) {
        throw new AppError(
          'bad_request',
          `workspace is required and must be one of: ${WORKSPACES.join(', ')}.`,
        );
      }
      const workspace = requireEnum(raw, WORKSPACES, 'workspace');
      const page = helpPageFor(workspace);
      if (!page) throw new AppError('not_found', 'That workspace has no help page.');
      return { body: page };
    },
  },
];
