import type { FeatureFlagRecord, SharedStore } from './ports';
import { AppError } from './errors';
import { requireBoolean, requireNonEmptyString } from './validation';

// Every flag is off unless a stored record turns it on. The AI tutor flags
// start off and stay off until Gopal turns them on.
export const DEFAULT_FLAGS: Readonly<Record<string, boolean>> = {
  'tutor.enabled': false,
  'tutor.hints': false,
  'tutor.explanations': false,
};

export function flagDefault(key: string): boolean {
  return DEFAULT_FLAGS[key] ?? false;
}

export function isKnownFlag(key: string): boolean {
  return Object.prototype.hasOwnProperty.call(DEFAULT_FLAGS, key);
}

export async function isFlagEnabled(store: SharedStore, key: string): Promise<boolean> {
  const record = await store.getFlag(key);
  if (record) return record.enabled;
  return flagDefault(key);
}

export async function setFlag(store: SharedStore, key: unknown, enabled: unknown, scope: unknown = null): Promise<FeatureFlagRecord> {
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
  return record;
}

export async function effectiveFlags(store: SharedStore): Promise<Record<string, boolean>> {
  const result: Record<string, boolean> = { ...DEFAULT_FLAGS };
  for (const record of await store.listFlags()) {
    if (isKnownFlag(record.key)) result[record.key] = record.enabled;
  }
  return result;
}
