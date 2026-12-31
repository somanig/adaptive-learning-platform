import type { TokenVerifier, VerifiedToken } from './ports';

const JWT_SHAPE = /^[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+$/;

export class TokenVerifierUnavailableError extends Error {
  constructor(message = 'Token verification is temporarily unavailable.') {
    super(message);
    this.name = 'TokenVerifierUnavailableError';
  }
}

export type SessionResult =
  | { ok: true; session: { userId: string; token: string; claims: VerifiedToken } }
  | { ok: false; status: 401 | 503; code: 'missing_token' | 'invalid_token' | 'verifier_unavailable' };

export function extractBearerToken(header: string | null | undefined): string | null {
  if (typeof header !== 'string') return null;
  const match = /^Bearer\\s+(\\S+)$/i.exec(header.trim());
  if (!match || !JWT_SHAPE.test(match[1] ?? '')) return null;
  return match[1] ?? null;
}

export async function readSession(
  authorization: string | null | undefined,
  verifier: TokenVerifier,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<SessionResult> {
  const token = extractBearerToken(authorization);
  if (!token) return { ok: false, status: 401, code: 'missing_token' };
  let claims: VerifiedToken;
  try {
    claims = await verifier.verify(token);
  } catch (error) {
    if (error instanceof TokenVerifierUnavailableError) {
      return { ok: false, status: 503, code: 'verifier_unavailable' };
    }
    return { ok: false, status: 401, code: 'invalid_token' };
  }
  if (!claims || typeof claims.subject !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(claims.subject) ||
      !Number.isInteger(claims.issuedAt) || !Number.isInteger(claims.expiresAt) ||
      !Number.isInteger(claims.authTime) || claims.expiresAt <= nowSeconds ||
      claims.issuedAt > nowSeconds || claims.authTime > nowSeconds || claims.emailVerified !== true) {
    return { ok: false, status: 401, code: 'invalid_token' };
  }
  return { ok: true, session: { userId: claims.subject, token, claims } };
}
