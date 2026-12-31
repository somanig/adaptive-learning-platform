import { GuardianError } from './errors';
import type { GuardianActor } from './ports';

// Ported from the pilot's guardian(user) role guard. Only the guardian role
// may use guardian routes; an unknown role is refused.
export function assertGuardianRole(actor: GuardianActor): void {
  if (!actor || typeof actor.userId !== 'string' || !actor.userId.trim()) {
    throw new GuardianError('forbidden', 403, 'Guardian access required.');
  }
  if (actor.role !== 'guardian') {
    throw new GuardianError('forbidden', 403, 'Guardian access required.');
  }
}
