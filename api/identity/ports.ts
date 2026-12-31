export type IdentityRole = 'student' | 'guardian' | 'admin';
export type GuardianConsentScope = 'practice' | 'analytics' | 'all';

export interface IdentityProfile {
  id: string;
  role: IdentityRole | string;
  enabled?: boolean;
  createdAt?: string;
}

export interface GuardianConsent {
  guardianId: string;
  scope: GuardianConsentScope;
  grantedAt: string;
  withdrawnAt: string | null;
}

export interface GuardianLink {
  guardianId: string;
  childId: string;
  linkedAt: string;
  status?: 'pending' | 'active' | 'revoked';
  /** Legacy adapter compatibility; new adapters should supply status. */
  active?: boolean;
  /** Joined consent records, scoped to this guardian and child. */
  consents?: readonly GuardianConsent[];
}

export interface IdentityStore {
  getProfileById(id: string): Promise<IdentityProfile | null>;
  /** Optional guardianId selects the exact owner when a child has multiple guardians. */
  getGuardianLinkByChildId(childId: string, guardianId?: string): Promise<GuardianLink | null>;
}

export interface VerifiedToken {
  subject: string;
  issuedAt: number;
  expiresAt: number;
  authTime: number;
  emailVerified: boolean;
  issuer?: string;
  audience?: string | string[];
}

export interface TokenVerifier {
  verify(token: string): Promise<VerifiedToken>;
}
