import { AppError } from './errors';

export function asRecord(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new AppError('bad_request', `${field} must be an object.`);
  }
  return value as Record<string, unknown>;
}

export function requireNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new AppError('bad_request', `${field} is required.`);
  }
  return value.trim();
}

export function optionalString(value: unknown, field: string): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new AppError('bad_request', `${field} must be text.`);
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function requireEnum<T extends string>(value: unknown, allowed: readonly T[], field: string): T {
  if (typeof value !== 'string' || !(allowed as readonly string[]).includes(value)) {
    throw new AppError('bad_request', `${field} must be one of: ${allowed.join(', ')}.`);
  }
  return value as T;
}

export function requireBoolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') {
    throw new AppError('bad_request', `${field} must be true or false.`);
  }
  return value;
}

export function requireFiniteNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new AppError('bad_request', `${field} must be a number.`);
  }
  return value;
}

export function optionalPositiveInt(value: unknown, field: string, fallback: number, max: number): number {
  if (value === undefined || value === null) return fallback;
  const numberValue = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof numberValue !== 'number' || !Number.isInteger(numberValue) || numberValue < 1) {
    throw new AppError('bad_request', `${field} must be a whole number of 1 or more.`);
  }
  return Math.min(numberValue, max);
}
