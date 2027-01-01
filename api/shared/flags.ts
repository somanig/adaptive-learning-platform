import type { FeatureFlagRecord, SharedStore } from './ports';
import { AppError } from './errors';
import { requireBoolean, requireNonEmptyString } from './validation';
import { writeAudit } from './audit';

// Every flag is off unless a stored record turns it on. The AI tutor flags
// start off and stay off until Gopal turns them on. New module flags follow
// the same rule: off by default, on for admins first.
export const DEFAULT_FLAGS: Readonly<Record<string, boolean>> = {
  'tutor.enabled': false,
  'tutor.hints': false,
  'tutor.explanations': false,
  'worker.routes': false,
  'student.screens': false,
  'reviewer.screens': false,
  'admin.screens': false,
  'generator.enabled': false,
  // The daily retention job counts and audits with this off; it deletes only with it on.
  'retention.apply': false,
};

export type FlagAudience = string | { role?: unknown; actor?: unknown } | null | undefined;

export function flagDefault(key: string): boolean {
  return DEFAULT_FLAGS[key] ?? false;
}

export function isKnownFlag(key: string): boolean {
  return Object.prototype.hasOwnProperty.call(DEFAULT_FLAGS, key);
}

function audienceRole(audience: FlagAudience): string | null {
  if (typeof audience === 'string') return audience.trim() || null;
  if (audience && typeof audience === 'object') {
    const role = audience.role;
    return typeof role === 'string' && role.trim() !== '' ? role.trim() : null;
  }
  return null;
}

function audienceActor(audience: FlagAudience): string | null {
  if (audience && typeof audience === 'object') {
    const actor = audience.actor;
    return typeof actor === 'string' && actor.trim() !== '' ? actor.trim() : null;
  }
  return null;
}

// A scope of "admin" (or "admins") means the flag is on for admins only.
// Any other scope is treated as a normal rollout scope.
export function scopeAllows(scope: string | null, audience: FlagAudience): boolean {
  if (scope === null || scope === undefined || scope.trim() === '') return true;
  const normalized = scope.trim().toLowerCase();
  if (normalized === 'global' || normalized === 'all') return true;
  if (normalized === 'admin' || normalized === 'admins') {
    return audienceRole(audience) === 'admin';
  }
  return true;
}

export async function isFlagEnabled(
  store: SharedStore,
  key: string,
  audience: FlagAudience = null,
): Promise<boolean> {
  try {
    if (!isKnownFlag(key)) return false;

    const record = await store.getFlag(key);
    const enabled = record
      ? record.enabled && scopeAllows(record.scope, audience)
      : flagDefault(key);

    // Reading a flag is audited. Fail closed if the audit write fails.
    await writeAudit(store, {
      actor: audienceActor(audience),
      action: 'flag.read',
      target: key,
      at: new Date().toISOString(),
    });
    return enabled;
  } catch {
    return false;
  }
}

// Alias for callers that want the read to be explicit.
export async function readFlag(
  store: SharedStore,
  key: string,
  audience: FlagAudience = null,
): Promise<boolean> {
  if (!isKnownFlag(key)) {
    throw new AppError('bad_request', 'Unknown feature flag.');
  }
  return isFlagEnabled(store, key, audience);
}

export async function setFlag(
  store: SharedStore,
  key: unknown,
  enabled: unknown,
  scope: unknown = null,
): Promise<FeatureFlagRecord> {
  const flagKey = requireNonEmptyString(key, 'key');
  if (!isKnownFlag(flagKey)) {
    throw new AppError('bad_request', 'Unknown feature flag.');
  }
  const record: FeatureFlagRecord = {
    key: flagKey,
    enabled: requireBoolean(enabled, 'enabled'),
    scope: typeof scope === 'string' && scope.trim() !== '' ? scope.trim() : null,
  };
  await store.putFlag(record);
  await writeAudit(store, {
    actor: null,
    action: 'flag.set',
    target: flagKey,
    at: new Date().toISOString(),
  });
  return record;
}

export async function effectiveFlags(
  store: SharedStore,
  audience: FlagAudience = null,
): Promise<Record<string, boolean>> {
  const result: Record<string, boolean> = { ...DEFAULT_FLAGS };
  try {
    for (const record of await store.listFlags()) {
      if (isKnownFlag(record.key) && scopeAllows(record.scope, audience)) {
        result[record.key] = record.enabled;
      }
    }
  } catch {
    // Fail closed: leave defaults (all off).
  }
  return result;
}
