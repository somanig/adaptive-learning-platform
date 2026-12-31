export type IdentityRole = 'student' | 'guardian' | 'admin';

export interface IdentityProfile {
  id: string;
  role: IdentityRole | string;
  enabled?: boolean;
  createdAt?: string;
}

export interface GuardianLink {
  guardianId: string;
  childId: string;
  linkedAt: string;
  active: boolean;
}

export interface IdentityStore {
  getProfileById(id: string): Promise<IdentityProfile | null>;
  getGuardianLinkByChildId(childId: string): Promise<GuardianLink | null>;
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
