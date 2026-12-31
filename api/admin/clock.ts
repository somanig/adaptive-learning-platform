const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export interface AdminWriteOptions {
  now?: () => Date;
  createId?: () => string;
}

export function isValidId(value: unknown): value is string {
  return typeof value === 'string' && ID_PATTERN.test(value);
}

export function nowIso(options: AdminWriteOptions = {}): string {
  const value = (options.now ?? (() => new Date()))();
  if (!Number.isFinite(value.getTime())) throw new Error('Invalid clock value.');
  return value.toISOString();
}

export function newId(options: AdminWriteOptions = {}): string {
  const value = (options.createId ?? (() => crypto.randomUUID()))();
  if (!isValidId(value)) throw new Error('Generated identifier is invalid.');
  return value;
}
