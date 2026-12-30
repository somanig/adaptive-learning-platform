import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { RequestHandler } from 'express';
import { createServerApp } from '../server/app';
import { loadServerEnv } from '../server/lib/env';
import type { AuthenticatedRequest } from '../server/middleware/auth';
import {
  getP6ReviewCatalog, updateQuestionReview, reviewIsComplete, canReleaseTopic,
  type P6ReviewStore, type QuestionReview, type ReviewTopic, type ReviewDimension, type ReviewDecision, type TopicRelease,
} from '../server/services/p6CollaborativeReview';

class MemoryStore implements P6ReviewStore {
  reviews = new Map<string, QuestionReview>();
  releases = new Map<string, TopicRelease>();
  async getActivity(_id: string) { return []; }
  async getRelease(id: string) { return this.releases.get(id); }
  async getProgress(ids: string[]) { return ids.map((id) => ({ release: this.releases.get(id) })); }
  async getReviews(_id: string, ids: string[]) { return ids.map((id) => this.reviews.get(id)); }
  async decide(t: ReviewTopic, id: string, dimension: ReviewDimension, decision: ReviewDecision) {
    const next = updateQuestionReview(this.reviews.get(id), t.digest, dimension, decision);
    this.reviews.set(id,next); this.releases.delete(t.id); return next;
  }
  async publish(t: ReviewTopic, uid: string) {
    if (!canReleaseTopic(t,t.questions.map((q) => this.reviews.get(q.questionId)))) throw new Error('All questions need independent reviews and passing validation.');
    const release = { digest: t.digest, publishedBy: uid, publishedAt: new Date().toISOString() };
    this.releases.set(t.id,release); return release;
  }
  async withdraw(t: ReviewTopic) { this.releases.delete(t.id); }
}

test('independent decisions merge, reject conflicts and expire on revision changes', () => {
  const decision = (uid: string): ReviewDecision => ({ uid, decision: 'approve', note: '', at: '2026-12-29T00:00:00Z' });
  let review = updateQuestionReview(undefined,'v1','curriculum',decision('a'));
  review = updateQuestionReview(review,'v1','mathematics',decision('a'));
  review = updateQuestionReview(review,'v1','hintSafety',decision('a'));
  assert.equal(reviewIsComplete(review,'v1'),false);
  assert.throws(() => updateQuestionReview(review,'v1','curriculum',decision('b')));
  review = updateQuestionReview(undefined,'v1','curriculum',decision('a'));
  review = updateQuestionReview(review,'v1','mathematics',decision('b'));
  review = updateQuestionReview(review,'v1','hintSafety',decision('a'));
  assert.equal(reviewIsComplete(review,'v1'),true);
  assert.equal(reviewIsComplete(review,'v2'),false);
  assert.equal(reviewIsComplete(updateQuestionReview(review,'v2','curriculum',decision('a')),'v2'),false);
});

test('production delivery requires completed reviews and explicit administrator release', async () => {
  const store = new MemoryStore();
  const topic = [...getP6ReviewCatalog().values()].find((t) => t.questions.length === 160)!;
  assert.ok(topic);
  const auth: RequestHandler = (req,_res,next) => {
    const token = req.headers.authorization;
    if (!token) { next(); return; }
    const role = token === 'Bearer admin' ? 'admin' : token === 'Bearer reviewer' ? 'reviewer' : 'student';
    (req as AuthenticatedRequest).serverAuth = { uid: role, email: null, emailVerified: true, role, claims: {} };
    next();
  };
  const env = loadServerEnv({ NODE_ENV: 'production', APP_URL: 'https://example.test',
    FIREBASE_PROJECT_ID: 'test-project', FIREBASE_DATABASE_ID: 'test-db',
    VITE_FIREBASE_PROJECT_ID: 'test-project', VITE_FIRESTORE_DATABASE_ID: 'test-db' });
  const server = http.createServer(createServerApp({ env, apiOptions: { authMiddleware: auth, p6ReviewStore: store } }));
  await new Promise<void>((resolve) => server.listen(0,'127.0.0.1',resolve));
  const address = server.address(); assert.ok(address && typeof address === 'object');
  const base = 'http://127.0.0.1:' + address.port;
  const post = (path: string, token: string, body: object) => fetch(base+path, {
    method:'POST', headers: { Authorization:'Bearer '+token, 'Content-Type':'application/json' }, body:JSON.stringify(body),
  });
  try {
    assert.equal((await fetch(base+'/api/p6-review/topics', {headers:{Authorization:'Bearer student'}})).status,403);
    const query = '/api/question-bank/public?level=P6&objectiveId='+topic.objective.id+'&limit=1';
    assert.equal((await (await fetch(base+query)).json() as {items: unknown[]}).items.length,0);
    const publish = '/api/p6-review/topics/'+topic.id+'/publish';
    assert.equal((await post(publish,'reviewer',{digest:topic.digest})).status,403);
    assert.equal((await post(publish,'admin',{digest:topic.digest})).status,409);
    const d = (uid:string): ReviewDecision => ({uid,decision:'approve',note:'',at:'2026-12-29T00:00:00Z'});
    for (const q of topic.questions) store.reviews.set(q.questionId,{topicDigest:topic.digest,
      decisions:{curriculum:d('teacher-a'), mathematics:d('teacher-b'), hintSafety:d('teacher-a')}});
    assert.equal((await post(publish,'admin',{digest:'stale'})).status,409);
    assert.equal((await post(publish,'admin',{digest:topic.digest})).status,200);
    const publicBody = await (await fetch(base+query)).json() as {items: Array<Record<string,unknown>>};
    assert.equal(publicBody.items.length,1);
    assert.equal('canonicalAnswer' in publicBody.items[0],false);
    assert.equal('internalDifficultyLevel' in publicBody.items[0],false);
    const id = String(publicBody.items[0].questionId);
    assert.equal((await post('/api/question-bank/evaluate','student',{questionId:id,rawInput:topic.questions.find(q=>q.questionId===id)!.answer})).status,200);
    assert.equal((await post('/api/p6-review/topics/'+topic.id+'/withdraw','admin',{note:'Review required'})).status,200);
    assert.equal((await (await fetch(base+query)).json() as {items:unknown[]}).items.length,0);
    assert.equal((await fetch(base+'/api/question-bank/public/'+id)).status,404);
  } finally { await new Promise<void>((resolve,reject) => server.close((e) => e ? reject(e) : resolve())); }
});
