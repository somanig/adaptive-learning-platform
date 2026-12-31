import crypto from 'node:crypto';

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(9).toString('hex')}`;
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

/** An opaque reference for audit lines: no names, emails, ages or learner data. */
export function opaqueRef(value: string): string {
  return `ref-${sha256(value).slice(0, 12)}`;
}

export function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

const LINK_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function linkCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 8; i += 1) {
    const index = Math.floor(random() * LINK_CODE_ALPHABET.length);
    code += LINK_CODE_ALPHABET[index] ?? 'A';
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}
