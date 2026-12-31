import { GuardianError } from './errors';

// Small input checks ported from the Medhora guardian handlers.

export function requireText(value: unknown, field: string, maxLength = 128): string {
  if (typeof value !== 'string') {
    throw new GuardianError('invalid_input', 400, field + ' is required.');
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) {
    throw new GuardianError('invalid_input', 400, field + ' is required.');
  }
  return trimmed;
}

export function normalizeLinkCode(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new GuardianError('invalid_input', 400, 'Link code is required.');
  }
  const code = value.trim().toUpperCase();
  if (code.length > 32) {
    throw new GuardianError('invalid_input', 400, 'Link code is required.');
  }
  return code;
}

export function isoNow(clock: () => Date): string {
  const value = clock();
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
    throw new GuardianError('invalid_input', 400, 'Clock returned an invalid date.');
  }
  return value.toISOString();
}
