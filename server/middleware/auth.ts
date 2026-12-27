import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { loadServerEnv, type ServerEnvConfig } from '../lib/env';
import {
  FirebaseAdminNotConfiguredError,
  getFirebaseAdminStatus,
  resolveServerRole,
  verifyFirebaseIdToken,
  type FirebaseAdminStatus,
  type ServerUserRole,
  type VerifiedServerAuth,
} from '../lib/firebaseAdmin';
import { ApiError } from './errorHandler';

export interface AuthenticatedRequest extends Request {
  serverAuth?: VerifiedServerAuth;
}

export interface AuthMiddlewareDeps {
  env?: ServerEnvConfig;
  getStatus?: () => FirebaseAdminStatus;
  verifyToken?: (idToken: string) => Promise<DecodedIdToken>;
  resolveRole?: (decoded: DecodedIdToken) => Promise<ServerUserRole>;
}

const JWT_SHAPE_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

export function extractBearerToken(authorizationHeader: string | undefined): string | null {
  if (!authorizationHeader || typeof authorizationHeader !== 'string') return null;
  const trimmed = authorizationHeader.trim();
  const match = /^Bearer\s+(\S+)$/i.exec(trimmed);
  if (!match) return null;
  const token = match[1];
  if (!JWT_SHAPE_PATTERN.test(token)) return null;
  return token;
}

export function createAuthMiddleware(deps: AuthMiddlewareDeps = {}) {
  const env = deps.env ?? loadServerEnv();
  const hasCustomVerifier = typeof deps.verifyToken === 'function';
  const getStatus = deps.getStatus ?? (() => getFirebaseAdminStatus(env));
  const verifyToken = deps.verifyToken ?? ((token: string) => verifyFirebaseIdToken(token, env));
  const resolveRole = deps.resolveRole ?? ((decoded: DecodedIdToken) => resolveServerRole(decoded, env));

  return async function requireAuthMiddleware(
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const token = extractBearerToken(req.headers.authorization);
      if (!token) {
        next(new ApiError(401, 'UNAUTHENTICATED', 'Valid Bearer authentication token is required.'));
        return;
      }

      if (!hasCustomVerifier) {
        const status = getStatus();
        if (!status.configured) {
          next(
            new ApiError(
              503,
              'FIREBASE_ADMIN_NOT_CONFIGURED',
              'Server-side Firebase authentication is not configured yet.',
            ),
          );
          return;
        }
      }

      let decoded: DecodedIdToken;
      try {
        decoded = await verifyToken(token);
      } catch (err) {
        if (err instanceof FirebaseAdminNotConfiguredError) {
          next(
            new ApiError(
              503,
              'FIREBASE_ADMIN_NOT_CONFIGURED',
              'Server-side Firebase authentication is not configured yet.',
            ),
          );
          return;
        }
        next(new ApiError(401, 'INVALID_TOKEN', 'Authentication token is invalid, expired, or revoked.'));
        return;
      }

      if (!decoded || typeof decoded.uid !== 'string' || !decoded.uid.trim()) {
        next(new ApiError(401, 'INVALID_TOKEN', 'Authentication token is missing required identity claims.'));
        return;
      }

      // Authoritative role resolution strictly from server state — never trust browser role headers.
      const role = await resolveRole(decoded);
      const email = typeof decoded.email === 'string' ? decoded.email.trim().toLowerCase() : null;
      const emailVerified = decoded.email_verified === true;

      (req as AuthenticatedRequest).serverAuth = {
        uid: decoded.uid,
        email,
        emailVerified,
        role,
        claims: {
          sub: decoded.sub,
          iss: decoded.iss,
          aud: decoded.aud,
          exp: decoded.exp,
          iat: decoded.iat,
        },
      };

      next();
    } catch (err) {
      next(err);
    }
  };
}

export const requireAuth = createAuthMiddleware();

export function requireVerifiedEmail(req: Request, _res: Response, next: NextFunction): void {
  const auth = (req as AuthenticatedRequest).serverAuth;
  if (!auth) {
    next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication required.'));
    return;
  }
  if (!auth.emailVerified) {
    next(new ApiError(403, 'EMAIL_NOT_VERIFIED', 'A verified email address is required for this endpoint.'));
    return;
  }
  next();
}

export function requireRole(allowedRoles: ReadonlyArray<ServerUserRole>) {
  const allowedSet = new Set<ServerUserRole>(allowedRoles);
  return function roleGuard(req: Request, _res: Response, next: NextFunction): void {
    const auth = (req as AuthenticatedRequest).serverAuth;
    if (!auth) {
      next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication required.'));
      return;
    }
    if (!allowedSet.has(auth.role)) {
      next(new ApiError(403, 'FORBIDDEN', 'You do not have permission to access this resource.'));
      return;
    }
    next();
  };
}

export const requireReviewer = requireRole(['reviewer', 'admin']);
export const requireAdmin = requireRole(['admin']);
