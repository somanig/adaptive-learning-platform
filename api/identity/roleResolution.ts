import { isIdentityRole, validId } from './profileLookup';
import type { IdentityRole, IdentityStore } from './ports';

/** Resolves roles only from an enabled server-side profile, never from token or request data. */
export async function resolveEnabledRole(store: IdentityStore, userId: string): Promise<IdentityRole | null> {
  if (!validId(userId)) return null;
  const profile = await store.getProfileById(userId);
  if (!profile || profile.enabled === false || !isIdentityRole(profile.role)) return null;
  return profile.role;
}

export async function isEnabledAdmin(store: IdentityStore, userId: string): Promise<boolean> {
  return (await resolveEnabledRole(store, userId)) === 'admin';
}

export async function isEnabledStudent(store: IdentityStore, userId: string): Promise<boolean> {
  return (await resolveEnabledRole(store, userId)) === 'student';
}
