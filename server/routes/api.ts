import { createP6ReviewRouter } from './p6Review';
import type { P6ReviewStore } from '../services/p6CollaborativeReview';
import { isP6ContentReleaseReady } from '../lib/p6ReleaseReadiness';
import express, { type RequestHandler, type Router } from 'express';
import { loadServerEnv, type ServerEnvConfig } from '../lib/env';
import { getAdminFirestore, getFirebaseAdminStatus, type FirebaseAdminStatus } from '../lib/firebaseAdmin';
import { getGeminiFoundationStatus, type GeminiFoundationStatus } from '../lib/geminiClient';
import { type QuestionBankBackingStore } from '../lib/questionBankRepository';
import {
  requireAdmin,
  requireAuth as defaultRequireAuth,
  requireReviewer,
  requireVerifiedEmail,
  type AuthenticatedRequest,
} from '../middleware/auth';
import type { RequestWithMeta } from '../middleware/errorHandler';
import { createQuestionBankRouter } from './questionBank';

export interface ApiRouterOptions {
  env?: ServerEnvConfig;
  authMiddleware?: RequestHandler;
  getAdminStatus?: () => FirebaseAdminStatus;
  getAiStatus?: () => GeminiFoundationStatus;
  /** Injectable read-only dependency probe for production readiness tests. */
  checkFirestore?: () => Promise<boolean>;
  /** Injectable for readiness tests. */
  checkP6Content?: () => boolean;
  questionBankStore?: QuestionBankBackingStore;
  p6ReviewStore?: P6ReviewStore;
}

export function createApiRouter(options: ApiRouterOptions = {}): Router {
  const router = express.Router();
  const env = options.env ?? loadServerEnv();
  const authMiddleware = options.authMiddleware ?? defaultRequireAuth;
  const getAdminStatus = options.getAdminStatus ?? (() => getFirebaseAdminStatus(env));
  const getAiStatus = options.getAiStatus ?? (() => getGeminiFoundationStatus(env));
  const checkFirestore = options.checkFirestore ?? (async () => {
    const db = getAdminFirestore(env);
    if (!db) return false;

    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        db.doc('_system/readiness').get(),
        new Promise<never>((_resolve, reject) => {
          timeout = setTimeout(() => reject(new Error('Firestore readiness probe timed out')), 3_000);
        }),
      ]);
      return true;
    } catch {
      // Readiness reports only availability; never expose project or transport details.
      return false;
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  });

  // Liveness endpoint: confirms the process and HTTP router are responsive.
  // Dependency availability is reported separately by /ready.
  router.get('/health', (_req, res) => {
    const firebaseAdmin = getAdminStatus();
    const gemini = getAiStatus();
    res.status(200).json({
      status: 'ok',
      service: 'making-working-apps-api',
      phase: '0A',
      timestamp: new Date().toISOString(),
      environment: env.isProduction ? 'production' : 'development',
      capabilities: {
        firebaseAdmin: {
          configured: firebaseAdmin.configured,
          mode: firebaseAdmin.mode,
        },
        geminiServer: {
          configured: gemini.configured,
          mode: gemini.mode,
          sdkVersion: gemini.sdkVersion,
        },
      },
    });
  });

  // Readiness endpoint: production traffic is accepted only when Firebase Admin
  // is configured and the target Firestore database answers a read-only probe. AI is optional.
  router.get('/ready', async (_req, res) => {
    const firebaseAdmin = getAdminStatus();
    // Development remains usable without cloud credentials. Production must prove
    // both Admin initialisation and an actual read against the configured database.
    let firestoreAvailable = false;
    if (env.isProduction && firebaseAdmin.configured) {
      try {
        firestoreAvailable = await checkFirestore();
      } catch {
        // Any unexpected probe failure must fail closed without leaking details.
        firestoreAvailable = false;
      }
    }
    let p6ContentReady = false;
    if (env.isProduction) {
      try { p6ContentReady = (options.checkP6Content ?? isP6ContentReleaseReady)(); } catch { p6ContentReady = false; }
    }
    const ready = !env.isProduction || (firebaseAdmin.configured && firestoreAvailable);
    res.setHeader('Cache-Control', 'no-store');
    res.status(ready ? 200 : 503).json({
      status: ready ? 'ready' : 'not_ready',
      service: 'making-working-apps-api',
      dependencies: {
        firebaseAdmin: firebaseAdmin.configured ? 'available' : 'unavailable',
        firestore: !env.isProduction ? 'not_required' : firestoreAvailable ? 'available' : 'unavailable',
        p6Content: !env.isProduction ? 'not_required' : p6ContentReady ? 'fully_reviewed' : 'managed_review',
      },
    });
  });

  // Protected identity check endpoint — verifies Bearer token and server-side role resolution.
  router.get('/auth/whoami', authMiddleware, (req, res) => {
    const auth = (req as AuthenticatedRequest).serverAuth!;
    res.status(200).json({
      ok: true,
      requestId: (req as RequestWithMeta).requestId,
      user: {
        uid: auth.uid,
        role: auth.role,
        emailVerified: auth.emailVerified,
      },
    });
  });

  // Protected reviewer probe endpoint (Phase 0A verification only).
  router.get('/reviewer/ping', authMiddleware, requireVerifiedEmail, requireReviewer, (req, res) => {
    const auth = (req as AuthenticatedRequest).serverAuth!;
    res.status(200).json({
      ok: true,
      scope: 'reviewer',
      role: auth.role,
      requestId: (req as RequestWithMeta).requestId,
      timestamp: new Date().toISOString(),
    });
  });

  // Protected admin probe endpoint (Phase 0A verification only).
  router.get('/admin/ping', authMiddleware, requireVerifiedEmail, requireAdmin, (req, res) => {
    const auth = (req as AuthenticatedRequest).serverAuth!;
    res.status(200).json({
      ok: true,
      scope: 'admin',
      role: auth.role,
      requestId: (req as RequestWithMeta).requestId,
      timestamp: new Date().toISOString(),
    });
  });

  // Protected server-side AI readiness metadata (never exposes secrets or keys).
  router.get('/ai/status', authMiddleware, requireVerifiedEmail, requireAdmin, (req, res) => {
    res.status(200).json({
      ok: true,
      requestId: (req as RequestWithMeta).requestId,
      ai: getAiStatus(),
    });
  });

  router.use('/p6-review', createP6ReviewRouter({ env, auth: authMiddleware, store: options.p6ReviewStore }));

  // Central Question Bank API (public student-safe queries, confidential reviewer endpoints, and migrations).
  router.use(
    '/question-bank',
    createQuestionBankRouter({
      env,
      authMiddleware,
      store: options.questionBankStore,
      p6ReviewStore: options.p6ReviewStore,
    }),
  );

  return router;
}
