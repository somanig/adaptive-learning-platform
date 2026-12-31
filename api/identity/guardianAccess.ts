import type { GuardianConsentScope, GuardianLink, IdentityStore } from './ports';
import { isIdentityRole, validId } from './profileLookup';

export type GuardianAccessResult =
  | { ok: true; link: GuardianLink }
  | { ok: false; reason: 'invalid_id' | 'not_guardian' | 'link_missing' | 'link_inactive' | 'not_owner' };

export async function isGuardianUser(store: IdentityStore, userId: string): Promise<boolean> {
  if (!validId(userId)) return false;
  const profile = await store.getProfileById(userId);
  return Boolean(profile && profile.enabled !== false && profile.role === 'guardian');
}

export function isActiveGuardianLink(link: GuardianLink): boolean {
  return link.status === 'active' || (link.status === undefined && link.active === true);
}

export async function getGuardianChildLink(
  store: IdentityStore,
  guardianId: string,
  childId: string,
): Promise<GuardianAccessResult> {
  if (!validId(guardianId) || !validId(childId)) return { ok: false, reason: 'invalid_id' };
  const guardian = await store.getProfileById(guardianId);
  if (!guardian || guardian.enabled === false || !isIdentityRole(guardian.role) || guardian.role !== 'guardian') {
    return { ok: false, reason: 'not_guardian' };
  }
  const link = await store.getGuardianLinkByChildId(childId, guardianId);
  if (!link) return { ok: false, reason: 'link_missing' };
  if (link.guardianId !== guardianId) return { ok: false, reason: 'not_owner' };
  if (!isActiveGuardianLink(link)) return { ok: false, reason: 'link_inactive' };
  return { ok: true, link };
}

export async function verifyActiveGuardianLink(
  store: IdentityStore,
  guardianId: string,
  childId: string,
): Promise<boolean> {
  return (await getGuardianChildLink(store, guardianId, childId)).ok;
}

export async function hasActiveGuardianConsent(
  store: IdentityStore,
  guardianId: string,
  childId: string,
  requiredScope: GuardianConsentScope = 'practice',
): Promise<boolean> {
  const access = await getGuardianChildLink(store, guardianId, childId);
  if (!access.ok) return false;
  return (access.link.consents ?? []).some((consent) =>
    consent.guardianId === guardianId &&
    consent.withdrawnAt === null &&
    (consent.scope === requiredScope || consent.scope === 'all'));
}
