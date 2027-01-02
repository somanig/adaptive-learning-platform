const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const pattern = /^[A-Z0-9]{6}$/;

export function newJoinCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
}

export function normalizeJoinCode(value: unknown): string | null {
  const code = String(value ?? '').trim().toUpperCase();
  return pattern.test(code) ? code : null;
}
