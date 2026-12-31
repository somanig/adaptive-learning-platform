import type { Express, NextFunction, Request, Response } from 'express';
import { auditView, adminUsers, dashboard, setUserEnabled, setUserRole } from './admin';
import type { Ctx } from './audit';
import {
  SESSION_COOKIE,
  signIn,
  signOut,
  resolveSession,
  studentIdForUser,
  loadStudent,
  requireUser,
  type AuthUser,
  type Role,
} from './auth';
import { evaluatePracticeGate, ensureShareCode, consentSummary, type ConsentScope } from './consent';
import { listObjectives, listTopics, objectiveById, questionById } from './content';
import { ApiError, forbidden, invalidInput, notFound, rateLimited, unauthenticated } from './errors';
import { auditFlagRead, FLAGS, isFlagOn, listFlags, setFlag } from './flags';
import {
  buildExport,
  deleteChild,
  guardianChildren,
  linkChild,
  setConsent,
} from './guardian';
import { progressForStudent } from './learning';
import type { Monitoring } from './monitoring';
import { nextItem, submitAnswer, type SessionType } from './practice';
import { enforceLimit, type RateLimiter } from './rateLimit';
import { REPORT_REASONS, REPORT_REASON_LABELS, reportQuestion } from './reports';
import {
  generatedSamples,
  releaseHistory,
  releaseObjective,
  reportedQuestions,
  reviewQueue,
  signOff,
  withdrawObjective,
} from './review';
import { askTutor } from './tutor';

interface RouteOptions {
  roles?: readonly Role[];
  bucket?: string;
  flag?: string;
}

type Handler = (req: Request, res: Response, user: AuthUser | null) => void;

function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function clientKey(req: Request, user: AuthUser | null): string {
  return user ? `user:${user.id}` : `ip:${req.ip ?? 'unknown'}`;
}

export function registerRoutes(
  app: Express,
  ctx: Ctx,
  limiter: RateLimiter,
  monitoring: Monitoring,
): void {
  app.use((req: Request, res: Response, next: NextFunction) => {
    const started = Date.now();
    res.set('Cache-Control', 'no-store');
    res.locals.user = resolveSession(ctx, readCookie(req, SESSION_COOKIE));
    res.on('finish', () => monitoring.recordRequest(Date.now() - started, res.statusCode));
    next();
  });

  const handler =
    (options: RouteOptions, run: Handler) =>
    (req: Request, res: Response, next: NextFunction): void => {
      const user = (res.locals.user as AuthUser | null) ?? null;
      try {
        if (options.roles) {
          if (!user) throw unauthenticated();
          if (!options.roles.includes(user.role)) throw forbidden();
        }
        if (options.flag && !isFlagOn(ctx, options.flag)) {
          throw new ApiError(403, 'flag_off', 'This part is not open yet.');
        }
        if (options.bucket) {
          const decision = enforceLimit(limiter, options.bucket, [clientKey(req, user)], Date.now());
          if (!decision.allowed) {
            monitoring.recordRateLimited();
            throw rateLimited();
          }
        }
        run(req, res, user);
      } catch (error) {
        next(error);
      }
    };

  // ---- health and sign-in -------------------------------------------------
  app.get(
    '/api/health',
    handler({}, (_req, res) => {
      res.json({ ok: true, app: 'medhora' });
    }),
  );

  app.post(
    '/api/auth/sign-in',
    handler({}, (req, res) => {
      const body = req.body as { username?: unknown; passcode?: unknown };
      const username = typeof body.username === 'string' ? body.username : '';
      const passcode = typeof body.passcode === 'string' ? body.passcode : '';
      const ipDecision = enforceLimit(limiter, 'signIn', [`ip:${req.ip ?? 'unknown'}`], Date.now());
      if (!ipDecision.allowed) {
        monitoring.recordRateLimited();
        throw rateLimited();
      }
      const result = signIn(ctx, username, passcode);
      if (!result) {
        monitoring.recordFailedSignIn();
        throw new ApiError(401, 'unauthenticated', 'That name or passcode did not match.');
      }
      res.cookie(SESSION_COOKIE, result.token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 8 * 60 * 60 * 1000,
      });
      res.json({ user: result.user });
    }),
  );

  app.post(
    '/api/auth/sign-out',
    handler({}, (req, res) => {
      const token = readCookie(req, SESSION_COOKIE);
      if (token) signOut(ctx, token);
      res.clearCookie(SESSION_COOKIE, { path: '/' });
      res.json({ signedOut: true });
    }),
  );

  app.get(
    '/api/auth/me',
    handler({}, (_req, res, user) => {
      res.json({ user });
    }),
  );

  app.get(
    '/api/me/profile',
    handler({ roles: ['student', 'guardian', 'reviewer', 'admin'], bucket: 'read' }, (_req, res, user) => {
      const auth = requireUser(user);
      if (auth.role !== 'student') {
        res.json({ profile: { displayName: auth.displayName, role: auth.role } });
        return;
      }
      const studentId = studentIdForUser(ctx, auth.id);
      const student = studentId ? loadStudent(ctx, studentId) : null;
      res.json({
        profile: {
          displayName: auth.displayName,
          role: auth.role,
          level: student?.level ?? null,
          studentId: student?.id ?? null,
        },
      });
    }),
  );

  // ---- content reads ------------------------------------------------------
  app.get(
    '/api/content/topics',
    handler({ roles: ['student', 'guardian', 'reviewer', 'admin'], bucket: 'read' }, (_req, res) => {
      res.json({ topics: listTopics(ctx) });
    }),
  );

  app.get(
    '/api/content/objectives',
    handler({ roles: ['student', 'guardian', 'reviewer', 'admin'], bucket: 'read' }, (req, res) => {
      const level = typeof req.query.level === 'string' ? req.query.level : undefined;
      res.json({ objectives: listObjectives(ctx, level) });
    }),
  );

  app.get(
    '/api/content/questions/:id',
    handler({ roles: ['reviewer', 'admin'], bucket: 'read' }, (req, res) => {
      const question = questionById(ctx, req.params.id);
      if (!question) throw notFound();
      res.json({ question });
    }),
  );

  // ---- student ------------------------------------------------------------
  const studentOf = (user: AuthUser | null) => {
    const auth = requireUser(user);
    const studentId = studentIdForUser(ctx, auth.id);
    if (!studentId) throw forbidden();
    const student = loadStudent(ctx, studentId);
    if (!student) throw forbidden();
    return student;
  };

  app.get(
    '/api/student/status',
    handler({ roles: ['student'] }, (_req, res, user) => {
      const student = studentOf(user);
      const gate = evaluatePracticeGate(ctx, student);
      if (!gate.allowed) monitoring.recordBlockedByConsent();
      res.json({
        displayName: student.displayName,
        level: student.level,
        gate,
        shareCode: gate.reason === 'no_link' ? ensureShareCode(ctx, student.id) : null,
        consent: consentSummary(ctx, student.id),
        flags: {
          practice: isFlagOn(ctx, FLAGS.studentPractice),
          tutor: isFlagOn(ctx, FLAGS.tutor),
        },
      });
    }),
  );

  app.post(
    '/api/student/link-code',
    handler({ roles: ['student'], bucket: 'write' }, (_req, res, user) => {
      const student = studentOf(user);
      res.json({ code: ensureShareCode(ctx, student.id) });
    }),
  );

  app.get(
    '/api/practice/next',
    handler({ roles: ['student'], bucket: 'answer' }, (req, res, user) => {
      const student = studentOf(user);
      const requested = typeof req.query.session === 'string' ? req.query.session : 'practice';
      const session: SessionType = requested === 'check' ? 'check' : 'practice';
      res.json({ item: nextItem(ctx, student, session) });
    }),
  );

  app.post(
    '/api/practice/answer',
    handler({ roles: ['student'], bucket: 'answer' }, (req, res, user) => {
      const student = studentOf(user);
      const body = req.body as Record<string, unknown>;
      const outcome = submitAnswer(ctx, student, {
        attemptId: typeof body.attemptId === 'string' ? body.attemptId : '',
        questionId: typeof body.questionId === 'string' ? body.questionId : '',
        answer: typeof body.answer === 'string' ? body.answer : '',
        sessionType: body.sessionType === 'check' ? 'check' : 'practice',
        hintsUsed: typeof body.hintsUsed === 'number' ? body.hintsUsed : 0,
      });
      res.json({ outcome });
    }),
  );

  app.get(
    '/api/progress',
    handler({ roles: ['student'], bucket: 'read' }, (_req, res, user) => {
      const student = studentOf(user);
      const items = progressForStudent(ctx, student.id);
      res.json({
        items,
        comeBackTo: items.filter((item) => item.revisitDue).map((item) => ({
          objectiveId: item.objectiveId,
          title: item.title,
          prompt: 'A good day to come back to this one.',
        })),
      });
    }),
  );

  app.get(
    '/api/reports/reasons',
    handler({ roles: ['student'], bucket: 'read' }, (_req, res) => {
      res.json({
        reasons: REPORT_REASONS.map((reason) => ({ reason, label: REPORT_REASON_LABELS[reason] })),
      });
    }),
  );

  app.post(
    '/api/reports',
    handler({ roles: ['student'], bucket: 'report' }, (req, res, user) => {
      const student = studentOf(user);
      const body = req.body as Record<string, unknown>;
      const result = reportQuestion(
        ctx,
        student,
        typeof body.questionId === 'string' ? body.questionId : '',
        typeof body.reason === 'string' ? body.reason : '',
      );
      res.json(result);
    }),
  );

  app.post(
    '/api/tutor/ask',
    handler({ roles: ['student'], bucket: 'tutor' }, (req, res, user) => {
      const student = studentOf(user);
      const body = req.body as Record<string, unknown>;
      const reply = askTutor(
        ctx,
        student,
        typeof body.questionId === 'string' ? body.questionId : '',
        typeof body.message === 'string' ? body.message : '',
      );
      res.json(reply);
    }),
  );

  // ---- guardian -----------------------------------------------------------
  app.get(
    '/api/guardian/children',
    handler({ roles: ['guardian'], bucket: 'read', flag: FLAGS.guardianPortal }, (_req, res, user) => {
      const auth = requireUser(user);
      res.json({ children: guardianChildren(ctx, auth.id) });
    }),
  );

  app.post(
    '/api/guardian/link',
    handler({ roles: ['guardian'], bucket: 'write', flag: FLAGS.guardianPortal }, (req, res, user) => {
      const auth = requireUser(user);
      const body = req.body as Record<string, unknown>;
      const code = typeof body.code === 'string' ? body.code : '';
      const linked = linkChild(ctx, auth.id, code);
      res.json({ studentId: linked.studentId, children: guardianChildren(ctx, auth.id) });
    }),
  );

  app.post(
    '/api/guardian/consent',
    handler({ roles: ['guardian'], bucket: 'write', flag: FLAGS.guardianPortal }, (req, res, user) => {
      const auth = requireUser(user);
      const body = req.body as Record<string, unknown>;
      const studentId = typeof body.studentId === 'string' ? body.studentId : '';
      const scope = (typeof body.scope === 'string' ? body.scope : 'practice') as ConsentScope;
      const action = body.action === 'withdraw' ? 'withdraw' : 'grant';
      res.json(setConsent(ctx, auth.id, studentId, scope, action));
    }),
  );

  app.post(
    '/api/guardian/export',
    handler({ roles: ['guardian'], bucket: 'export', flag: FLAGS.guardianPortal }, (req, res, user) => {
      const auth = requireUser(user);
      const body = req.body as Record<string, unknown>;
      const studentId = typeof body.studentId === 'string' ? body.studentId : '';
      res.json(buildExport(ctx, auth.id, studentId));
    }),
  );

  app.post(
    '/api/guardian/delete',
    handler({ roles: ['guardian'], bucket: 'write', flag: FLAGS.guardianPortal }, (req, res, user) => {
      const auth = requireUser(user);
      const body = req.body as Record<string, unknown>;
      const studentId = typeof body.studentId === 'string' ? body.studentId : '';
      res.json(deleteChild(ctx, auth.id, studentId, body.confirm === true));
    }),
  );

  // ---- reviewer -----------------------------------------------------------
  app.get(
    '/api/review/queue',
    handler({ roles: ['reviewer', 'admin'], bucket: 'read', flag: FLAGS.reviewerScreens }, (req, res) => {
      const limit = Number(req.query.limit ?? 10);
      const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : null;
      res.json(reviewQueue(ctx, Number.isFinite(limit) ? limit : 10, cursor));
    }),
  );

  app.get(
    '/api/review/objectives',
    handler({ roles: ['reviewer', 'admin'], bucket: 'read', flag: FLAGS.reviewerScreens }, (_req, res) => {
      const objectives = listObjectives(ctx).map((objective) => {
        const rows = ctx.db.all(
          `SELECT q.id, d.decision FROM questions q LEFT JOIN review_decisions d ON d.question_id = q.id
            WHERE q.objective_id = ? AND q.source = 'bank'`,
          [objective.id],
        );
        return {
          ...objective,
          total: rows.length,
          signedOff: rows.filter((row) => row.decision !== null).length,
          released: objective.status === 'released',
        };
      });
      res.json({ objectives });
    }),
  );

  app.post(
    '/api/review/decision',
    handler({ roles: ['reviewer', 'admin'], bucket: 'write', flag: FLAGS.reviewerScreens }, (req, res, user) => {
      const auth = requireUser(user);
      const body = req.body as Record<string, unknown>;
      const decision = body.decision === 'rejected' ? 'rejected' : 'approved';
      res.json(
        signOff(
          ctx,
          auth.id,
          typeof body.questionId === 'string' ? body.questionId : '',
          decision,
          typeof body.note === 'string' ? body.note.slice(0, 200) : null,
        ),
      );
    }),
  );

  app.get(
    '/api/review/reports',
    handler({ roles: ['reviewer', 'admin'], bucket: 'read', flag: FLAGS.reviewerScreens }, (req, res) => {
      const limit = Number(req.query.limit ?? 20);
      res.json({ items: reportedQuestions(ctx, Number.isFinite(limit) ? limit : 20) });
    }),
  );

  app.get(
    '/api/review/samples',
    handler({ roles: ['reviewer', 'admin'], bucket: 'read', flag: FLAGS.reviewerScreens }, (req, res) => {
      const limit = Number(req.query.limit ?? 10);
      res.json({ items: generatedSamples(ctx, Number.isFinite(limit) ? limit : 10) });
    }),
  );

  app.post(
    '/api/review/release',
    handler({ roles: ['reviewer', 'admin'], bucket: 'write', flag: FLAGS.reviewerScreens }, (req, res, user) => {
      const auth = requireUser(user);
      const body = req.body as Record<string, unknown>;
      const objectiveId = typeof body.objectiveId === 'string' ? body.objectiveId : '';
      if (!objectiveById(ctx, objectiveId)) throw notFound();
      res.json(releaseObjective(ctx, auth.id, objectiveId));
    }),
  );

  // ---- admin --------------------------------------------------------------
  app.get(
    '/api/admin/users',
    handler({ roles: ['admin'], bucket: 'read' }, (req, res) => {
      const limit = Number(req.query.limit ?? 20);
      const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : null;
      res.json(adminUsers(ctx, Number.isFinite(limit) ? limit : 20, cursor));
    }),
  );

  app.post(
    '/api/admin/users/:id/role',
    handler({ roles: ['admin'], bucket: 'write' }, (req, res, user) => {
      const auth = requireUser(user);
      const body = req.body as Record<string, unknown>;
      const role = typeof body.role === 'string' ? body.role : '';
      setUserRole(ctx, auth.id, req.params.id, role);
      res.json({ updated: true });
    }),
  );

  app.post(
    '/api/admin/users/:id/enabled',
    handler({ roles: ['admin'], bucket: 'write' }, (req, res, user) => {
      const auth = requireUser(user);
      const body = req.body as Record<string, unknown>;
      if (typeof body.enabled !== 'boolean') throw invalidInput('Say whether the account is on.');
      setUserEnabled(ctx, auth.id, req.params.id, body.enabled);
      res.json({ updated: true });
    }),
  );

  app.get(
    '/api/admin/dashboard',
    handler({ roles: ['admin'], bucket: 'read' }, (_req, res) => {
      res.json({ counts: dashboard(ctx), monitoring: monitoring.snapshot() });
    }),
  );

  app.get(
    '/api/admin/releases',
    handler({ roles: ['admin'], bucket: 'read' }, (req, res) => {
      const limit = Number(req.query.limit ?? 50);
      res.json({ releases: releaseHistory(ctx, Number.isFinite(limit) ? limit : 50) });
    }),
  );

  app.post(
    '/api/admin/withdraw',
    handler({ roles: ['admin'], bucket: 'write' }, (req, res, user) => {
      const auth = requireUser(user);
      const body = req.body as Record<string, unknown>;
      const objectiveId = typeof body.objectiveId === 'string' ? body.objectiveId : '';
      if (!objectiveById(ctx, objectiveId)) throw notFound();
      res.json(withdrawObjective(ctx, auth.id, objectiveId));
    }),
  );

  app.get(
    '/api/admin/audit',
    handler({ roles: ['admin'], bucket: 'read' }, (req, res) => {
      const limit = Number(req.query.limit ?? 50);
      res.json({ entries: auditView(ctx, Number.isFinite(limit) ? limit : 50) });
    }),
  );

  app.get(
    '/api/admin/flags',
    handler({ roles: ['admin'], bucket: 'read' }, (_req, res, user) => {
      const auth = requireUser(user);
      auditFlagRead(ctx, auth.id);
      res.json({
        flags: listFlags(ctx),
        known: Object.values(FLAGS),
        objectives: listObjectives(ctx).map((objective) => ({
          id: objective.id,
          code: objective.code,
          title: objective.title,
        })),
      });
    }),
  );

  app.post(
    '/api/admin/flags',
    handler({ roles: ['admin'], bucket: 'write' }, (req, res, user) => {
      const auth = requireUser(user);
      const body = req.body as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name : '';
      if (typeof body.enabled !== 'boolean') throw invalidInput('Say whether the switch is on.');
      const scopeType = body.scopeType === 'objective' ? 'objective' : 'global';
      const scopeId = typeof body.scopeId === 'string' ? body.scopeId : null;
      setFlag(ctx, auth.id, name, body.enabled, scopeType, scopeId);
      res.json({ flags: listFlags(ctx) });
    }),
  );

  app.get(
    '/api/admin/monitoring',
    handler({ roles: ['admin'], bucket: 'read' }, (_req, res) => {
      res.json({ metrics: monitoring.snapshot(), alerts: monitoring.alerts() });
    }),
  );

  app.use('/api', () => {
    throw notFound();
  });
}
