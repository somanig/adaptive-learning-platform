import { recordAttempt, startSession } from '../../practice';
import { AppError } from '../../shared';
import { currentTime } from '../deps';
import { readMedhoraProfile } from '../reads/profile';
import { readMedhoraSummary } from '../reads/summary';
import { readJsonObject } from '../requestBody';
import type { Route } from '../router';
import { answerPracticeQuestion } from '../writes/practiceAnswer';
import { parseAttemptBody, parseStartSessionBody } from './practiceInput';

export const practiceRoutes: Route[] = [
  {
    id: 'practice.answer.create',
    method: 'POST',
    path: '/api/practice/answer',
    auth: { roles: ['student'] },
    rateLimit: { bucket: 'write' },
    handler: async ({ request, deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const body = await readJsonObject(request);
      return { body: await answerPracticeQuestion(deps, identity.userId, body) };
    },
  },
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
  {
    id: 'practice.summary.read',
    method: 'GET',
    path: '/api/me/summary',
    auth: { roles: ['student', 'guardian', 'admin'] },
    rateLimit: { bucket: 'read' },
    handler: async ({ deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const profile = await readMedhoraProfile(deps.guardianStore, identity.userId);
      if (!profile || (profile.persona !== 'student' && !profile.practiseAsStudent)) {
        throw new AppError('forbidden', 'A student practice profile is required to view this summary.');
      }
      const summary = await readMedhoraSummary(
        deps.practiceStore,
        deps.contentStore,
        identity.userId,
        currentTime(deps),
      );
      return { body: summary };
    },
  },
];
