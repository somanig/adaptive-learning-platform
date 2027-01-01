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
import {
  audiencesFor,
  buyPet,
  calmMinutesThisWeek,
  coinsFor,
  calmSessionsFor,
  createAnnouncement,
  donationSummary,
  donationsForAdmin,
  isKnownSubject,
  listAnnouncements,
  listLessons,
  listStories,
  listSubjects,
  listWorkedExamples,
  logCalmSession,
  petShopFor,
  readStory,
  recordDonation,
} from './engage';
import {
  addToClass,
  classFor,
  createRoom,
  friendsFor,
  inviteFriend,
  joinRoom,
  leaveRoom,
  MAX_FRIENDS,
  postRoomMessage,
  removeFriend,
  respondToFriend,
  roomDetail,
  roomsFor,
} from './social';
import {
  ADMIN_EMAILS,
  assertAdminAssignable,
  changeOwnRole,
  changePasscode,
  isTeacherUser,
  profileFor,
  signInAdmin,
  signUp,
  updateProfile,
} from './roles';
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
import { isMethod, METHODS, METHOD_LABELS, nextItem, submitAnswer } from './practice';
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

  const startSession = (res: Response, token: string): void => {
    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 8 * 60 * 60 * 1000,
    });
  };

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
      startSession(res, result.token);
      res.json({ user: result.user });
    }),
  );

  app.post(
    '/api/auth/sign-up',
    handler({}, (req, res) => {
      const body = req.body as Record<string, unknown>;
      const created = signUp(ctx, {
        displayName: typeof body.displayName === 'string' ? body.displayName : '',
        username: typeof body.username === 'string' ? body.username : '',
        passcode: typeof body.passcode === 'string' ? body.passcode : '',
        role: typeof body.role === 'string' ? body.role : '',
        level: typeof body.level === 'string' ? body.level : undefined,
        email: typeof body.email === 'string' ? body.email : undefined,
      });
      const signedIn = signIn(ctx, created.user.username, String(body.passcode));
      if (signedIn) startSession(res, signedIn.token);
      res.status(201).json({ user: created.user });
    }),
  );

  // Admin sign-in: only the two school admin addresses are accepted here.
  app.post(
    '/api/auth/admin-sign-in',
    handler({}, (req, res) => {
      const body = req.body as Record<string, unknown>;
      const email = typeof body.email === 'string' ? body.email : '';
      const passcode = typeof body.passcode === 'string' ? body.passcode : '';
      const ipDecision = enforceLimit(limiter, 'signIn', [`ip:${req.ip ?? 'unknown'}`], Date.now());
      if (!ipDecision.allowed) {
        monitoring.recordRateLimited();
        throw rateLimited();
      }
      const result = signInAdmin(ctx, email, passcode);
      if (!result) {
        monitoring.recordFailedSignIn();
        throw new ApiError(401, 'unauthenticated', 'That admin email or passcode did not match.');
      }
      startSession(res, result.token);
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
      res.json({ profile: profileFor(ctx, auth), adminEmails: ADMIN_EMAILS });
    }),
  );

  app.post(
    '/api/me/profile',
    handler({ roles: ['student', 'guardian', 'reviewer', 'admin'], bucket: 'write' }, (req, res, user) => {
      const auth = requireUser(user);
      const body = req.body as Record<string, unknown>;
      const profile = updateProfile(ctx, auth, {
        displayName: typeof body.displayName === 'string' ? body.displayName : undefined,
        email: typeof body.email === 'string' ? body.email : undefined,
        level: typeof body.level === 'string' ? body.level : undefined,
      });
      res.json({ profile });
    }),
  );

  app.post(
    '/api/me/passcode',
    handler({ roles: ['student', 'guardian', 'reviewer', 'admin'], bucket: 'write' }, (req, res, user) => {
      const auth = requireUser(user);
      const body = req.body as Record<string, unknown>;
      changePasscode(
        ctx,
        auth,
        typeof body.currentPasscode === 'string' ? body.currentPasscode : '',
        typeof body.nextPasscode === 'string' ? body.nextPasscode : '',
      );
      res.json({ updated: true });
    }),
  );

  // The role-lock rule: a student cannot change role, a parent and a teacher may
  // swap, and an admin may pick anything.
  app.post(
    '/api/me/role',
    handler({ roles: ['student', 'guardian', 'reviewer', 'admin'], bucket: 'write' }, (req, res, user) => {
      const auth = requireUser(user);
      const body = req.body as Record<string, unknown>;
      const next = typeof body.role === 'string' ? body.role : '';
      const result = changeOwnRole(ctx, auth, next);
      const refreshed = resolveSession(ctx, readCookie(req, SESSION_COOKIE));
      res.json({ ...result, user: refreshed });
    }),
  );

  // One call for the shell: subjects, the areas that are switched on, and the
  // updates this person should see.
  app.get(
    '/api/features',
    handler({ roles: ['student', 'guardian', 'reviewer', 'admin'], bucket: 'read' }, (_req, res, user) => {
      const auth = requireUser(user);
      const teacher = isTeacherUser(ctx, auth.id);
      res.json({
        role: auth.role,
        isTeacher: teacher,
        subjects: listSubjects(ctx),
        flags: {
          tutor: isFlagOn(ctx, FLAGS.tutor),
          chill: isFlagOn(ctx, FLAGS.chill),
          stories: isFlagOn(ctx, FLAGS.stories),
          petShop: isFlagOn(ctx, FLAGS.petShop),
          studyCircle: isFlagOn(ctx, FLAGS.studyCircle),
          lessons: isFlagOn(ctx, FLAGS.lessons),
          donations: isFlagOn(ctx, FLAGS.donations),
          teacherView: isFlagOn(ctx, FLAGS.teacherView),
        },
        methods: METHODS.map((method) => ({ method, label: METHOD_LABELS[method] })),
        updates: listAnnouncements(ctx, audiencesFor(auth.role, teacher), 10),
        maxFriends: MAX_FRIENDS,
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
        coins: coinsFor(ctx, student.id),
        calmMinutes: calmMinutesThisWeek(ctx, student.id),
        flags: {
          practice: isFlagOn(ctx, FLAGS.studentPractice),
          tutor: isFlagOn(ctx, FLAGS.tutor),
          chill: isFlagOn(ctx, FLAGS.chill),
          stories: isFlagOn(ctx, FLAGS.stories),
          petShop: isFlagOn(ctx, FLAGS.petShop),
          studyCircle: isFlagOn(ctx, FLAGS.studyCircle),
          lessons: isFlagOn(ctx, FLAGS.lessons),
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
      const requested = typeof req.query.method === 'string' ? req.query.method : null;
      const method = isMethod(requested)
        ? requested
        : req.query.session === 'check'
          ? 'check'
          : 'practice';
      const subjectParam = typeof req.query.subject === 'string' ? req.query.subject : null;
      const subject = subjectParam && isKnownSubject(ctx, subjectParam) ? subjectParam : null;
      res.json({ item: nextItem(ctx, student, { method, subject }) });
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
        method: isMethod(body.method) ? body.method : undefined,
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
      // Admin access belongs to the two school addresses only.
      if (role === 'admin') assertAdminAssignable(ctx, req.params.id);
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

  // ---- subjects, video lessons and worked examples ------------------------
  app.get(
    '/api/content/subjects',
    handler({ roles: ['student', 'guardian', 'reviewer', 'admin'], bucket: 'read' }, (_req, res) => {
      res.json({ subjects: listSubjects(ctx) });
    }),
  );

  app.get(
    '/api/lessons',
    handler({ roles: ['student', 'guardian', 'reviewer', 'admin'], bucket: 'read', flag: FLAGS.lessons }, (req, res) => {
      const subject = typeof req.query.subject === 'string' ? req.query.subject : null;
      const level = typeof req.query.level === 'string' ? req.query.level : null;
      res.json({ lessons: listLessons(ctx, subject, level) });
    }),
  );

  app.get(
    '/api/lessons/worked',
    handler({ roles: ['student', 'guardian', 'reviewer', 'admin'], bucket: 'read', flag: FLAGS.lessons }, (req, res) => {
      const subject = typeof req.query.subject === 'string' ? req.query.subject : 'maths';
      const level = typeof req.query.level === 'string' ? req.query.level : 'P6';
      res.json({ examples: listWorkedExamples(ctx, subject, level) });
    }),
  );

  // ---- updates for learners, parents and teachers ------------------------
  app.get(
    '/api/updates',
    handler({ roles: ['student', 'guardian', 'reviewer', 'admin'], bucket: 'read' }, (_req, res, user) => {
      const auth = requireUser(user);
      const teacher = isTeacherUser(ctx, auth.id);
      res.json({ updates: listAnnouncements(ctx, audiencesFor(auth.role, teacher), 20) });
    }),
  );

  app.post(
    '/api/updates',
    handler({ roles: ['guardian', 'admin'], bucket: 'write', flag: FLAGS.teacherView }, (req, res, user) => {
      const auth = requireUser(user);
      if (auth.role !== 'admin' && !isTeacherUser(ctx, auth.id)) throw forbidden();
      const body = req.body as Record<string, unknown>;
      const update = createAnnouncement(ctx, auth, {
        title: typeof body.title === 'string' ? body.title : '',
        body: typeof body.body === 'string' ? body.body : '',
        audience: typeof body.audience === 'string' ? body.audience : 'all',
        kind: typeof body.kind === 'string' ? body.kind : 'update',
        startsAt: typeof body.startsAt === 'string' ? body.startsAt : undefined,
        endsAt: typeof body.endsAt === 'string' ? body.endsAt : undefined,
      });
      res.status(201).json({ update });
    }),
  );

  // ---- chill corner -------------------------------------------------------
  app.post(
    '/api/calm',
    handler({ roles: ['student'], bucket: 'write', flag: FLAGS.chill }, (req, res, user) => {
      const student = studentOf(user);
      const body = req.body as Record<string, unknown>;
      const result = logCalmSession(
        ctx,
        student,
        typeof body.kind === 'string' ? body.kind : 'breathe',
        typeof body.seconds === 'number' ? body.seconds : 60,
      );
      res.json({ ...result, sessions: calmSessionsFor(ctx, student.id) });
    }),
  );

  // ---- stories ------------------------------------------------------------
  app.get(
    '/api/stories',
    handler({ roles: ['student'], bucket: 'read', flag: FLAGS.stories }, (_req, res, user) => {
      const student = studentOf(user);
      res.json({ stories: listStories(ctx, student.id, student.level) });
    }),
  );

  app.post(
    '/api/stories/read',
    handler({ roles: ['student'], bucket: 'answer', flag: FLAGS.stories }, (req, res, user) => {
      const student = studentOf(user);
      const body = req.body as Record<string, unknown>;
      res.json(
        readStory(
          ctx,
          student,
          typeof body.storyId === 'string' ? body.storyId : '',
          typeof body.answer === 'string' ? body.answer : '',
        ),
      );
    }),
  );

  // ---- pet shop -----------------------------------------------------------
  app.get(
    '/api/pets',
    handler({ roles: ['student'], bucket: 'read', flag: FLAGS.petShop }, (_req, res, user) => {
      const student = studentOf(user);
      res.json(petShopFor(ctx, student.id));
    }),
  );

  app.post(
    '/api/pets/buy',
    handler({ roles: ['student'], bucket: 'write', flag: FLAGS.petShop }, (req, res, user) => {
      const student = studentOf(user);
      const body = req.body as Record<string, unknown>;
      res.json(
        buyPet(
          ctx,
          student,
          typeof body.petId === 'string' ? body.petId : '',
          typeof body.nickname === 'string' ? body.nickname : '',
        ),
      );
    }),
  );

  // ---- friends and the study circle --------------------------------------
  app.get(
    '/api/friends',
    handler({ roles: ['student'], bucket: 'read', flag: FLAGS.studyCircle }, (_req, res, user) => {
      const student = studentOf(user);
      res.json({ friends: friendsFor(ctx, student.id), max: MAX_FRIENDS });
    }),
  );

  app.post(
    '/api/friends/invite',
    handler({ roles: ['student'], bucket: 'write', flag: FLAGS.studyCircle }, (req, res, user) => {
      const student = studentOf(user);
      const body = req.body as Record<string, unknown>;
      const result = inviteFriend(ctx, student, typeof body.username === 'string' ? body.username : '');
      res.json({ ...result, friends: friendsFor(ctx, student.id) });
    }),
  );

  app.post(
    '/api/friends/:id/respond',
    handler({ roles: ['student'], bucket: 'write', flag: FLAGS.studyCircle }, (req, res, user) => {
      const student = studentOf(user);
      const body = req.body as Record<string, unknown>;
      const result = respondToFriend(ctx, student, req.params.id, body.accept === true);
      res.json({ ...result, friends: friendsFor(ctx, student.id) });
    }),
  );

  app.post(
    '/api/friends/:id/remove',
    handler({ roles: ['student'], bucket: 'write', flag: FLAGS.studyCircle }, (req, res, user) => {
      const student = studentOf(user);
      const result = removeFriend(ctx, student, req.params.id);
      res.json({ ...result, friends: friendsFor(ctx, student.id) });
    }),
  );

  app.get(
    '/api/circle/rooms',
    handler({ roles: ['student'], bucket: 'read', flag: FLAGS.studyCircle }, (_req, res, user) => {
      const student = studentOf(user);
      res.json({ rooms: roomsFor(ctx, student) });
    }),
  );

  app.post(
    '/api/circle/rooms',
    handler({ roles: ['student'], bucket: 'write', flag: FLAGS.studyCircle }, (req, res, user) => {
      const student = studentOf(user);
      const body = req.body as Record<string, unknown>;
      const room = createRoom(ctx, student, {
        name: typeof body.name === 'string' ? body.name : '',
        subject: typeof body.subject === 'string' ? body.subject : 'maths',
        goal: typeof body.goal === 'string' ? body.goal : '',
      });
      res.status(201).json({ room, rooms: roomsFor(ctx, student) });
    }),
  );

  app.post(
    '/api/circle/join',
    handler({ roles: ['student'], bucket: 'write', flag: FLAGS.studyCircle }, (req, res, user) => {
      const student = studentOf(user);
      const body = req.body as Record<string, unknown>;
      const room = joinRoom(ctx, student, typeof body.code === 'string' ? body.code : '');
      res.json({ room, rooms: roomsFor(ctx, student) });
    }),
  );

  app.get(
    '/api/circle/rooms/:id',
    handler({ roles: ['student'], bucket: 'read', flag: FLAGS.studyCircle }, (req, res, user) => {
      const student = studentOf(user);
      res.json(roomDetail(ctx, student, req.params.id));
    }),
  );

  app.post(
    '/api/circle/rooms/:id/messages',
    handler({ roles: ['student'], bucket: 'write', flag: FLAGS.studyCircle }, (req, res, user) => {
      const student = studentOf(user);
      const body = req.body as Record<string, unknown>;
      res.json(postRoomMessage(ctx, student, req.params.id, typeof body.body === 'string' ? body.body : ''));
    }),
  );

  app.post(
    '/api/circle/rooms/:id/leave',
    handler({ roles: ['student'], bucket: 'write', flag: FLAGS.studyCircle }, (req, res, user) => {
      const student = studentOf(user);
      const result = leaveRoom(ctx, student, req.params.id);
      res.json({ ...result, rooms: roomsFor(ctx, student) });
    }),
  );

  // ---- teacher view -------------------------------------------------------
  app.get(
    '/api/teacher/class',
    handler({ roles: ['guardian', 'admin'], bucket: 'read', flag: FLAGS.teacherView }, (_req, res, user) => {
      const auth = requireUser(user);
      if (auth.role !== 'admin' && !isTeacherUser(ctx, auth.id)) throw forbidden();
      res.json({ members: classFor(ctx, auth.id) });
    }),
  );

  app.post(
    '/api/teacher/class',
    handler({ roles: ['guardian', 'admin'], bucket: 'write', flag: FLAGS.teacherView }, (req, res, user) => {
      const auth = requireUser(user);
      if (auth.role !== 'admin' && !isTeacherUser(ctx, auth.id)) throw forbidden();
      const body = req.body as Record<string, unknown>;
      addToClass(ctx, auth.id, typeof body.code === 'string' ? body.code : '');
      res.json({ members: classFor(ctx, auth.id) });
    }),
  );

  // ---- donations ----------------------------------------------------------
  app.get(
    '/api/donations',
    handler({ roles: ['student', 'guardian', 'reviewer', 'admin'], bucket: 'read', flag: FLAGS.donations }, (_req, res) => {
      res.json({ summary: donationSummary(ctx) });
    }),
  );

  app.post(
    '/api/donations',
    handler({ roles: ['student', 'guardian', 'reviewer', 'admin'], bucket: 'write', flag: FLAGS.donations }, (req, res) => {
      const body = req.body as Record<string, unknown>;
      const amount = Number(body.amountCents);
      const result = recordDonation(ctx, {
        name: typeof body.name === 'string' ? body.name : '',
        email: typeof body.email === 'string' ? body.email : undefined,
        amountCents: Number.isFinite(amount) ? amount : 0,
        message: typeof body.message === 'string' ? body.message : undefined,
      });
      res.status(201).json(result);
    }),
  );

  app.get(
    '/api/admin/donations',
    handler({ roles: ['admin'], bucket: 'read' }, (_req, res) => {
      res.json(donationsForAdmin(ctx, 50));
    }),
  );

  app.use('/api', () => {
    throw notFound();
  });
}
