import { releasedP6Topics } from '../services/p6ManagedDelivery';
import express, { type RequestHandler, type Router } from 'express';
import type { ServerEnvConfig } from '../lib/env';
import { getAdminFirestore } from '../lib/firebaseAdmin';
import { requireAdmin, requireReviewer, requireVerifiedEmail, type AuthenticatedRequest } from '../middleware/auth';
import { ApiError } from '../middleware/errorHandler';
import {
  FirestoreP6ReviewStore, getP6ReviewCatalog, isCurrentRelease, REVIEW_DIMENSIONS,
  type P6ReviewStore, type ReviewDimension, type Decision,
} from '../services/p6CollaborativeReview';

export function createP6ReviewRouter(options: { env: ServerEnvConfig; auth: RequestHandler; store?: P6ReviewStore }): Router {
  const router = express.Router();
  const store = () => {
    if (options.store) return options.store;
    const db = getAdminFirestore(options.env);
    if (!db) throw new ApiError(503, 'REVIEW_STORE_UNAVAILABLE', 'Review storage is unavailable.');
    return new FirestoreP6ReviewStore(db);
  };
  const topic = (id: string) => {
    const found = getP6ReviewCatalog().get(id);
    if (!found) throw new ApiError(404, 'TOPIC_NOT_FOUND', 'P6 topic not found.');
    return found;
  };
  const actor = (req: express.Request) => (req as AuthenticatedRequest).serverAuth!.uid;
  // Only released teaching metadata is visible to learners.
  router.get('/published-objectives', async (_req, res, next) => {
    try {
      if (!options.env.isProduction) { res.json({ managed: false, objectives: [] }); return; }
      const topics = await releasedP6Topics(store());
      res.json({ managed: true, objectives: topics.map((t) => t.objective) });
    } catch (e) { next(e); }
  });
  router.use(options.auth, requireVerifiedEmail, requireReviewer);
  router.get('/topics', async (req, res, next) => {
    try {
      const topics = [...getP6ReviewCatalog().values()].sort((a,b) => a.id.localeCompare(b.id));
      const states = await store().getProgress(topics.map((t) => t.id));
      res.json({ role: (req as AuthenticatedRequest).serverAuth!.role, topics: topics.map((t,i) => {
        const state = states[i], current = state?.digest === t.digest;
        return { id: t.id, title: t.objective.title, pathway: t.objective.pathway, total: t.questions.length,
          digest: t.digest, complete: current ? state.completeCount ?? 0 : 0,
          flagged: current ? state.flaggedCount ?? 0 : 0, published: isCurrentRelease(t, state?.release ?? undefined) };
      }) });
    } catch (e) { next(e); }
  });
  router.get('/topics/:id/activity', async (req, res, next) => {
    try {
      const t = topic(req.params.id);
      res.json({ events: await store().getActivity(t.id) });
    } catch (e) { next(e); }
  });
  router.get('/topics/:id', async (req, res, next) => {
    try {
      const t = topic(req.params.id);
      const offset = Number(req.query.offset ?? 0);
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > t.questions.length) throw new ApiError(400, 'INVALID_OFFSET', 'Invalid page.');
      const questions = t.questions.slice(offset, offset + 20);
      const reviews = await store().getReviews(t.id, questions.map((q) => q.questionId));
      res.json({ id: t.id, digest: t.digest, example: t.objective.workedExample,
        teaching: { summary: t.objective.summary, conceptSteps: t.objective.conceptSteps,
          visual: t.objective.visual, scopeNote: t.objective.scopeNote, officialSyllabusRef: t.objective.officialSyllabusRef,
          commonMisconceptions: t.objective.commonMisconceptions, parentHomeActivity: t.objective.parentHomeActivity }, total: t.questions.length,
        questions: questions.map((q,i) => ({ ...q, review: reviews[i]?.topicDigest === t.digest ? reviews[i] : null })) });
    } catch (e) { next(e); }
  });
  router.post('/topics/:id/questions/:qid/review', async (req, res, next) => {
    try {
      const t = topic(req.params.id), body = req.body ?? {};
      if (!t.questions.some((q) => q.questionId === req.params.qid)) throw new ApiError(404, 'QUESTION_NOT_FOUND', 'Question not found.');
      if (body.digest !== t.digest) throw new ApiError(409, 'STALE_CONTENT', 'Content changed. Reload before reviewing.');
      if (!REVIEW_DIMENSIONS.includes(body.dimension) || !['approve','changes_requested'].includes(body.decision) ||
          typeof body.note !== 'string' || body.note.length > 1000 ||
          (body.decision === 'changes_requested' && !body.note.trim())) throw new ApiError(400, 'INVALID_REVIEW', 'Invalid review or missing reason.');
      const review = await store().decide(t, req.params.qid, body.dimension as ReviewDimension, {
        uid: actor(req), decision: body.decision as Decision, note: body.note.trim(), at: new Date().toISOString(),
      });
      res.json({ review });
    } catch (e) { next(e); }
  });
  router.post('/topics/:id/publish', requireAdmin, async (req, res, next) => {
    try {
      const t = topic(req.params.id);
      if (req.body?.digest !== t.digest) throw new ApiError(409, 'STALE_CONTENT', 'Content changed. Reload before publishing.');
      let release;
      try { release = await store().publish(t, actor(req)); }
      catch (e) { if (e instanceof Error && e.message.startsWith('All questions')) throw new ApiError(409, 'REVIEW_INCOMPLETE', e.message); throw e; }
      res.json({ release });
    } catch (e) { next(e); }
  });
  router.post('/topics/:id/withdraw', requireAdmin, async (req, res, next) => {
    try {
      const t = topic(req.params.id), note = req.body?.note;
      if (typeof note !== 'string' || !note.trim() || note.length > 1000) throw new ApiError(400, 'INVALID_NOTE', 'A reason is required.');
      await store().withdraw(t, actor(req), note.trim());
      res.json({ withdrawn: true });
    } catch (e) { next(e); }
  });
  return router;
}
