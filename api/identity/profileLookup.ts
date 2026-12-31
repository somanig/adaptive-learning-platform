import type { IdentityProfile, IdentityStore } from './ports';

export type ProfileLookupResult =
  | { ok: true; profile: IdentityProfile }
  | { ok: false; reason: 'not_found' | 'disabled' | 'forbidden' };

export async function lookupOwnProfile(
  store: IdentityStore,
  callerId: string,
): Promise<ProfileLookupResult> {
  if (!validId(callerId)) return { ok: false, reason: 'not_found' };
  const profile = await store.getProfileById(callerId);
  if (!profile) return { ok: false, reason: 'not_found' };
  if (profile.enabled === false) return { ok: false, reason: 'disabled' };
  return { ok: true, profile };
}

export async function lookupProfileForCaller(
  store: IdentityStore,
  callerId: string,
  targetId: string,
): Promise<ProfileLookupResult> {
  if (!validId(callerId) || !validId(targetId)) return { ok: false, reason: 'not_found' };
  const caller = await store.getProfileById(callerId);
  if (!caller || caller.enabled === false) return { ok: false, reason: 'not_found' };
  if (!isIdentityRole(caller.role)) return { ok: false, reason: 'forbidden' };

  if (caller.role === 'admin') {
    const target = await store.getProfileById(targetId);
    if (!target) return { ok: false, reason: 'not_found' };
    if (target.enabled === false) return { ok: false, reason: 'disabled' };
    return { ok: true, profile: target };
  }

  if (caller.role === 'student') {
    if (callerId !== targetId) return { ok: false, reason: 'forbidden' };
    return { ok: true, profile: caller };
  }

  if (caller.role === 'guardian') {
    const link = await store.getGuardianLinkByChildId(targetId, callerId);
    const active = link?.status === 'active' || (link?.status === undefined && link?.active === true);
    if (!link || !active || link.guardianId !== callerId) return { ok: false, reason: 'forbidden' };
    const child = await store.getProfileById(targetId);
    if (!child) return { ok: false, reason: 'not_found' };
    if (child.enabled === false) return { ok: false, reason: 'disabled' };
    if (child.role !== 'student') return { ok: false, reason: 'forbidden' };
    return { ok: true, profile: child };
  }
  return { ok: false, reason: 'forbidden' };
}

export function validId(value: string): boolean {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

export function isIdentityRole(value: unknown): value is 'student' | 'guardian' | 'admin' {
  return value === 'student' || value === 'guardian' || value === 'admin';
}
