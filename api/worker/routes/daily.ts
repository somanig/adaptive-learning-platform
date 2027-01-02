import type { GradeLevel } from '../../content/types/domain';
import { AppError } from '../../shared';
import { currentTime } from '../deps';
import { readDailyTask } from '../reads/daily';
import { readMedhoraProfile } from '../reads/profile';
import type { Route } from '../router';

const LEVELS: readonly GradeLevel[] = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];

function levelOf(primaryLevel: number): GradeLevel | null {
  return Number.isInteger(primaryLevel) ? LEVELS[primaryLevel - 1] ?? null : null;
}

// The daily task for the signed-in child. The learner id comes only from the
// verified token, so one child can never read another child's task.
export const dailyRoutes: Route[] = [
  {
    id: 'daily.task.read',
    method: 'GET',
    path: '/api/me/daily',
    auth: { roles: ['student'] },
    rateLimit: { bucket: 'read' },
    handler: async ({ deps, identity }) => {
      if (!identity) throw new AppError('unauthorized', 'A valid sign-in is required.');
      const profile = await readMedhoraProfile(deps.guardianStore, identity.userId);
      const daily = await readDailyTask(
        deps.learningStore,
        deps.practiceStore,
        deps.contentStore,
        identity.userId,
        profile ? levelOf(profile.primaryLevel) : null,
        currentTime(deps),
      );
      return { body: daily };
    },
  },
];
