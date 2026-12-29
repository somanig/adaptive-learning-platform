import type { UserRole } from '../types/domain';

const ALL_WORKSPACES: UserRole[] = ['student', 'parent', 'reviewer', 'admin'];

/** Anonymous local demo can preview every workspace; signed-in accounts see only their assigned workspace. */
export function getVisibleWorkspaceIds(isAuthenticated: boolean, role: UserRole): UserRole[] {
  if (!isAuthenticated || role === 'admin') return [...ALL_WORKSPACES];
  return [role];
}
