import type {
  AdminActor,
  AdminDashboardSource,
  AdminStore,
  LearnerActivityCounts,
} from './ports';
import { requireAdminActor } from './roles';

export interface AdminDashboardCounts extends LearnerActivityCounts {
  enabledUsers: number;
  students: number;
}

export interface AdminDashboardResult {
  ok: boolean;
  status: 200 | 403;
  error?: string;
  counts?: AdminDashboardCounts;
}

function countEnabledStudents(users: readonly { role: string; enabled: boolean }[]): number {
  return users.filter((user) => user.enabled && user.role === 'student').length;
}

/**
 * Ported from medhora getAdminSummary and the admin dashboard cards. Counts
 * come from the user store and the learner activity port, never raw tables.
 */
export async function getAdminDashboard(
  store: AdminStore,
  source: AdminDashboardSource,
  actor: AdminActor | null | undefined,
): Promise<AdminDashboardResult> {
  const guard = requireAdminActor(actor);
  if (!guard.ok) return { ok: false, status: 403, error: guard.error };

  const [users, activity] = await Promise.all([
    store.listUsers(),
    source.readLearnerActivityCounts(),
  ]);
  return {
    ok: true,
    status: 200,
    counts: {
      students: countEnabledStudents(users),
      enabledUsers: users.filter((user) => user.enabled).length,
      attempts: activity.attempts,
      correct: activity.correct,
      incorrect: activity.incorrect,
      activeDaysLast7: activity.activeDaysLast7,
      objectivesPractised: activity.objectivesPractised,
      curriculumObjectives: activity.curriculumObjectives,
    },
  };
}
