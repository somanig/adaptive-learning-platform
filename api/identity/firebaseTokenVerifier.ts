import { decodeProtectedHeader, importX509, jwtVerify } from 'jose';
import type { TokenVerifier, VerifiedToken } from './ports';
import { TokenVerifierUnavailableError } from './sessionRead';

type CertificateSet = { keys: Record<string, string>; expiresAt: number };
type Fetcher = typeof fetch;

function parseSigningKeys(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid signing key response.');
  }
  const keys: Record<string, string> = {};
  for (const [kid, certificate] of Object.entries(value)) {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(kid) ||
        typeof certificate !== 'string' || !certificate.includes('BEGIN CERTIFICATE')) {
      throw new Error('Invalid signing key response.');
    }
    keys[kid] = certificate;
  }
  if (Object.keys(keys).length === 0) throw new Error('Empty signing key response.');
  return keys;
}

export class FirebaseTokenVerifier implements TokenVerifier {
  private certificates: CertificateSet | undefined;
  private refreshPromise: Promise<void> | undefined;
  private lastRefresh = 0;
  private readonly imported = new Map<string, Awaited<ReturnType<typeof importX509>>>();

  constructor(
    private readonly projectId: string,
    private readonly fetcher: Fetcher = fetch,
    private readonly clock: () => number = Date.now,
  ) {
    if (!projectId.trim()) throw new Error('Firebase project id is required.');
  }

  async verify(token: string): Promise<VerifiedToken> {
    const header = decodeProtectedHeader(token);
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      throw new Error('Invalid token header.');
    }
    const now = this.clock();
    if (!this.certificates || this.certificates.expiresAt <= now ||
        (!this.certificates.keys[header.kid] && now - this.lastRefresh > 60_000)) {
      this.refreshPromise ??= this.refresh().finally(() => { this.refreshPromise = undefined; });
      try {
        await this.refreshPromise;
      } catch {
        throw new TokenVerifierUnavailableError();
      }
    }
    const certificate = this.certificates?.keys[header.kid];
    if (!certificate) throw new Error('Unknown signing key.');
    let key = this.imported.get(header.kid);
    if (!key) {
      key = await importX509(certificate, 'RS256');
      this.imported.set(header.kid, key);
    }
    const { payload } = await jwtVerify(token, key, {
      algorithms: ['RS256'],
      issuer: `https://securetoken.google.com/${this.projectId}`,
      audience: this.projectId,
      requiredClaims: ['exp', 'iat', 'sub', 'auth_time', 'email_verified'],
    });
    const nowSeconds = Math.floor(now / 1000);
    if (payload.aud !== this.projectId || payload.email_verified !== true ||
        typeof payload.sub !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(payload.sub) ||
        typeof payload.iat !== 'number' || payload.iat > nowSeconds ||
        typeof payload.auth_time !== 'number' || payload.auth_time > nowSeconds ||
        typeof payload.exp !== 'number' || payload.exp <= nowSeconds) {
      throw new Error('Invalid Firebase token claims.');
    }
    return {
      subject: payload.sub,
      issuedAt: payload.iat,
      expiresAt: payload.exp,
      authTime: payload.auth_time,
      emailVerified: true,
      issuer: typeof payload.iss === 'string' ? payload.iss : undefined,
      audience: typeof payload.aud === 'string' || Array.isArray(payload.aud) ? payload.aud : undefined,
    };
  }

  private async refresh(): Promise<void> {
    const response = await this.fetcher('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com');
    if (!response.ok) throw new Error('Firebase signing keys unavailable.');
    const keys = parseSigningKeys(await response.json());
    const maxAge = Number(response.headers.get('Cache-Control')?.match(/max-age=(\\d+)/)?.[1] ?? 300);
    const seconds = Number.isFinite(maxAge) ? Math.max(30, Math.min(maxAge, 86_400)) : 300;
    this.certificates = { keys, expiresAt: this.clock() + seconds * 1000 };
    this.lastRefresh = this.clock();
    this.imported.clear();
  }
}
