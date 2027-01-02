import { buildStudyPlan, parseStudyFocus, type StudyFocus } from '../../learning';
import { AppError, requireEnum, requireNonEmptyString } from '../../shared';
import { currentTime } from '../deps';
import type { Route } from '../router';
import { pendingRoutes } from './pending';

const FOCUS_KINDS = ['strand', 'objective'] as const;

// The plan is built for the signed-in child only: the learner id comes from the
// verified token, so a query string can never ask for another child's plan.
const studyPlanRoute: Route = {
  id: 'learning.studyPlan.read',
  method: 'GET',
  path: '/api/learning/study-plan',
  auth: { roles: ['student'] },
  rateLimit: { bucket: 'read' },
  handler: async ({ deps, identity, url }) => {
    if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
    const kind = requireEnum(url.searchParams.get('focusKind'), FOCUS_KINDS, 'focusKind');
    const id = requireNonEmptyString(url.searchParams.get('focusId'), 'focusId');
    let focus: StudyFocus;
    try {
      focus = parseStudyFocus({ kind, id });
    } catch (error) {
      throw new AppError(
        'bad_request',
        error instanceof Error ? error.message : 'That focus is not available.',
      );
    }
    const records = await deps.learningStore.listMasteryByLearner(identity.userId);
    return {
      body: buildStudyPlan({
        requesterLearnerId: identity.userId,
        learnerId: identity.userId,
        focus,
        records,
        nowIso: currentTime(deps).toISOString(),
      }),
    };
  },
};

// Learning routes arrive with TASK-030. Until then every other call is 501.
export const learningRoutes: Route[] = [
  studyPlanRoute,
  ...pendingRoutes('learning', [
    { id: 'learning.pending.get', method: 'GET', path: '/api/learning/*' },
    { id: 'learning.pending.post', method: 'POST', path: '/api/learning/*' },
  ]),
];
