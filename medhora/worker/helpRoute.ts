import { WORKSPACES, helpPageFor } from '../../api/shared/help';
import { jsonResponse } from './points';
import type { Env } from './env';

// TASK-083. The help page holds no learner data, so the app can read it before a
// child signs in. The workspace has to be named: with no default, a caller cannot
// show the wrong answers by leaving it out. The support mailbox is owner
// configuration from the environment, never request input.
export function handleHelpRoute(request: Request, url: URL, env: Env): Response | null {
  if (url.pathname !== '/api/help') return null;
  if (request.method !== 'GET') return jsonResponse({ error: 'Method not allowed.' }, 405);

  const workspace = url.searchParams.get('workspace');
  if (!workspace) {
    return jsonResponse(
      { error: `workspace is required and must be one of: ${WORKSPACES.join(', ')}.` },
      400,
    );
  }

  const page = helpPageFor(workspace, { supportEmail: env.SUPPORT_EMAIL });
  if (!page) return jsonResponse({ error: 'That workspace has no help page.' }, 400);
  return jsonResponse(page);
}
