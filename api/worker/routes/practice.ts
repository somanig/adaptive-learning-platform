import { recordAttempt, startSession } from '../../practice';
import { AppError } from '../../shared';
import { readJsonObject } from '../requestBody';
import type { Route } from '../router';
import { parseAttemptBody, parseStartSessionBody } from './practiceInput';

export const practiceRoutes: Route[] = [
  {
    id: 'practice.sessions.create',
    method: 'POST',
    path: '/api/practice/sessions',
    auth: { roles: ['student'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      const input = parseStartSessionBody(body, identity.userId);
      const session = await startSession(deps.practiceStore, input);
      return { status: 201, body: { session } };
    },
  },
  {
    id: 'practice.attempts.create',
    method: 'POST',
    path: '/api/practice/attempts',
    auth: { roles: ['student'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      const input = parseAttemptBody(body, identity.userId);
      const result = await recordAttempt(deps.practiceStore, deps.answerChecker, input);
      return { body: result };
    },
  },
];
