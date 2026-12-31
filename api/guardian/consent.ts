import { GuardianError } from './errors';
import type {
  AuditSink,
  ConsentRecord,
  ConsentScope,
  GuardianActor,
  GuardianClock,
  GuardianStore,
} from './ports';
import { assertGuardianRole } from './roles';
import { isoNow, requireText } from './validation';

// Consent flow ported from medhora/worker/guardian.ts and the pilot's
// consent_records rules. A child may practise only with an active link and an
// active consent whose scope is practice or all.

export const VALID_SCOPES: readonly ConsentScope[] = ['practice', 'analytics', 'all'];
const PRACTICE_SCOPES: readonly ConsentScope[] = ['practice', 'all'];

export function isConsentScope(value: unknown): value is ConsentScope {
  return typeof value === 'string' && (VALID_SCOPES as readonly string[]).includes(value);
}

export interface ConsentChangeInput {
  learnerId?: unknown;
  scope?: unknown;
  granted?: unknown;
}

export interface ConsentChangeResult {
  ok: true;
  learnerId: string;
  scope: ConsentScope;
  granted: boolean;
}

async function requireActiveLink(
  store: GuardianStore,
  guardianId: string,
  learnerId: string,
): Promise<void> {
  const link = await store.getActiveLink(guardianId, learnerId);
  if (!link) {
    throw new GuardianError('link_required', 403, 'No active guardian link for this child.');
  }
}

export async function grantOrWithdrawConsent(
  store: GuardianStore,
  audit: AuditSink,
  actor: GuardianActor,
  input: ConsentChangeInput,
  clock: GuardianClock = () => new Date(),
): Promise<ConsentChangeResult> {
  assertGuardianRole(actor);
  const learnerId = typeof input.learnerId === 'string' ? input.learnerId.trim() : '';
  const scope = input.scope;
  const granted = input.granted;
  if (!learnerId || !isConsentScope(scope) || typeof granted !== 'boolean') {
    throw new GuardianError(
      'invalid_input',
      400,
      'learnerId, valid scope, and boolean granted are required.',
    );
  }
  await requireActiveLink(store, actor.userId, learnerId);
  const now = isoNow(clock);
  if (granted) {
    const existing = await store.findActiveConsent(learnerId, actor.userId, scope);
    if (!existing) {
      const record: ConsentRecord = {
        id: crypto.randomUUID(),
        learnerId,
        guardianId: actor.userId,
        scope,
        version: 'v1',
        grantedAt: now,
        withdrawnAt: null,
      };
      await store.createConsent(record);
    }
  } else {
    const scopesToWithdraw: readonly ConsentScope[] =
      scope === 'all' ? ['all', 'practice', 'analytics'] : [scope];
    const withdrawn = await store.withdrawConsents(
      learnerId,
      actor.userId,
      scopesToWithdraw,
      now,
    );
    // Audit line carries the actor, the action, the scope and a count only.
    await audit.record({
      id: crypto.randomUUID(),
      actor: actor.userId,
      action: 'guardian.consent_withdrawn',
      target: null,
      at: now,
      counts: { withdrawn, scopes: scopesToWithdraw.length },
    });
  }
  return { ok: true, learnerId, scope, granted };
}

export async function isConsentActive(store: GuardianStore, learnerId: string): Promise<boolean> {
  const links = await store.listActiveLinksByLearner(learnerId);
  if (links.length === 0) return false;
  const consents = await store.listActiveConsentsByLearner(learnerId);
  return consents.some(
    (consent) =>
      consent.withdrawnAt === null &&
      PRACTICE_SCOPES.includes(consent.scope) &&
      links.some((link) => link.guardianId === consent.guardianId && link.status === 'active'),
  );
}

// Practice guard: a student without an active link and active practice or all
// consent is refused.
export async function requirePracticeConsent(
  store: GuardianStore,
  learnerId: string,
): Promise<void> {
  requireText(learnerId, 'learnerId');
  if (!(await isConsentActive(store, learnerId))) {
    throw new GuardianError(
      'consent_required',
      403,
      'Guardian consent is required before practising.',
    );
  }
}
