export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const MAX_ID_LENGTH = 128;
export const MAX_OBJ_ID_LENGTH = 80;
export const MAX_ALIAS_LENGTH = 80;
export const MAX_NOTE_LENGTH = 600;
export const MAX_REVIEW_NOTE_LENGTH = 1000;
export const MAX_EMAIL_LENGTH = 200;
export const MAX_AUDIT_SUMMARY_LENGTH = 400;

export function sanitizeId(input: string, fallback = 'item'): string {
  const cleaned = input.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, MAX_ID_LENGTH);
  return cleaned.length > 0 && ID_PATTERN.test(cleaned) ? cleaned : fallback;
}

export function clampText(input: string, maxLength: number): string {
  return input.trim().slice(0, maxLength);
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}
