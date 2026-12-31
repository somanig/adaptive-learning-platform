import { guardRequest, type GuardResult, type IdentityRole } from '../identity';
import type { WorkerDeps } from './deps';

// Auth middleware over api/identity. A missing or bad token gives 401 and a
// wrong role gives 403. The identity comes only from the verified token.
export async function guardRoute(
  request: Request,
  deps: WorkerDeps,
  roles: readonly IdentityRole[],
): Promise<GuardResult> {
  return guardRequest(request, deps.verifier, deps.identityStore, roles, deps.nowSeconds?.());
}
