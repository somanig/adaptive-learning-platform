import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { MOE_SYLLABUS_TOPICS } from '../../src/data/moeSyllabus2025';
import { SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG } from '../../src/data/mathTopicCatalog';
import type { LearningObjective } from '../../src/types/domain';
import { makeP6Item, makeP6Objective, type DraftQuestion } from './p6DraftConversion';
import { buildCanonicalQuestionBundle } from '../lib/questionBankValidator';

export const REVIEW_DIMENSIONS = ['curriculum', 'mathematics', 'hintSafety'] as const;
export type ReviewDimension = typeof REVIEW_DIMENSIONS[number];
export type Decision = 'approve' | 'changes_requested';
export interface ReviewDecision { uid: string; decision: Decision; note: string; at: string }
export interface QuestionReview {
  topicDigest: string;
  decisions: Partial<Record<ReviewDimension, ReviewDecision>>;
}
export interface TopicProgress { digest?: string; completeCount?: number; flaggedCount?: number; release?: TopicRelease | null }
export interface TopicRelease { digest: string; publishedBy: string; publishedAt: string }
export interface ReviewTopic {
  id: string; digest: string; objective: LearningObjective; questions: DraftQuestion[];
}
const topicMap = new Map(MOE_SYLLABUS_TOPICS.map((topic) => [topic.id, topic]));
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
let cached: Map<string, ReviewTopic> | undefined;

/** Source drafts are server-only. Include content and teaching metadata in the revision. */
export function getP6ReviewCatalog(): Map<string, ReviewTopic> {
  if (cached) return cached;
  const root = join(process.cwd(), 'content', 'drafts', 'question-bank');
  const groups = new Map<string, Array<{ level: number; questions: DraftQuestion[]; source: unknown }>>();
  for (const dir of readdirSync(root, { withFileTypes: true })) {
    if (!dir.isDirectory() || !/^(p6-|p6s-|p6f-|sg-math-p6)/.test(dir.name)) continue;
    for (const file of readdirSync(join(root, dir.name)).filter((f) => f.endsWith('.json')).sort()) {
      const source = JSON.parse(readFileSync(join(root, dir.name, file), 'utf8')) as {
        target: { microTopicId: string; internalDifficultyLevel: number }; questions: DraftQuestion[];
      };
      const raw = source.target.microTopicId;
      const id = raw.startsWith('sg-math-') ? raw : 'sg-math-' + raw;
      const group = groups.get(id) ?? [];
      group.push({ level: source.target.internalDifficultyLevel, questions: source.questions, source });
      groups.set(id, group);
    }
  }
  const result = new Map<string, ReviewTopic>();
  const ids = new Set<string>();
  for (const [id, batches] of groups) {
    const official = SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.find((t) => t.id === id && t.grade === 'P6' && t.scope === 'moe_official');
    if (!official || batches.length !== 10 || new Set(batches.map((b) => b.level)).size !== 10) throw new Error('Invalid P6 review source: ' + id);
    batches.sort((a,b) => a.level-b.level);
    const questions = batches.flatMap((b) => b.questions.map((q) => ({ ...q, microTopicId: id, internalDifficultyLevel: b.level })));
    for (const q of questions) {
      if (ids.has(q.questionId)) throw new Error('Duplicate P6 review question');
      ids.add(q.questionId);
    }
    const objective = makeP6Objective(id, questions);
    const example = questions.find((q) => q.purpose === 'guided_practice');
    if (!example) throw new Error('Missing P6 worked example');
    objective.workedExample = {
      problem: example.prompt.replace(/^(guided practice)\s*[—-]\s*/i, ''),
      steps: [{ title: 'Worked solution', expression: '', explanation: example.workedSolution }],
      finalAnswer: example.answer,
    };
    result.set(id, { id, objective, questions, digest: hash({ sources: batches.map((b) => b.source), objective }) });
  }
  cached = result;
  return result;
}

export function reviewIsComplete(review: QuestionReview | undefined, digest: string): boolean {
  if (!review || !review.decisions || review.topicDigest !== digest) return false;
  const decisions = REVIEW_DIMENSIONS.map((dimension) => review.decisions[dimension]);
  return decisions.every((d) => d?.decision === 'approve' && Boolean(d.uid)) &&
    new Set(decisions.map((d) => d?.uid)).size >= 2;
}

export function updateQuestionReview(
  previous: QuestionReview | undefined, digest: string, dimension: ReviewDimension, decision: ReviewDecision,
): QuestionReview {
  const decisions = previous?.topicDigest === digest ? { ...previous.decisions } : {};
  const existing = decisions[dimension];
  if (existing && existing.uid !== decision.uid) throw new Error('This review belongs to another reviewer.');
  decisions[dimension] = decision;
  return { topicDigest: digest, decisions };
}

export function buildReviewedBundle(topic: ReviewTopic, question: DraftQuestion) {
  return buildCanonicalQuestionBundle({
    questionId: question.questionId, objective: topic.objective, item: makeP6Item(question, topic.objective),
    topicMap, collidingSourceItemId: false, collisionGroupQuestionIds: [question.questionId],
    timestampIso: '2026-12-29T00:00:00.000Z',
  });
}

export function canReleaseTopic(topic: ReviewTopic, reviews: Array<QuestionReview | undefined>): boolean {
  return reviews.length === topic.questions.length && reviews.every((r) => reviewIsComplete(r, topic.digest)) &&
    topic.questions.every((q) => {
      const b = buildReviewedBundle(topic, q);
      return b.validationRecord.isValid && b.validationRecord.evaluatorSmokePassed &&
        b.publicRecord.publicationStatus === 'published' && b.publicRecord.quarantineStatus === 'none' &&
        !b.publicRecord.requiresHumanReview;
    });
}

export interface P6ReviewStore {
  getRelease(topicId: string): Promise<TopicRelease | undefined>;
  getProgress(ids: string[]): Promise<TopicProgress[]>;
  getActivity(id: string): Promise<Array<Record<string, unknown>>>;
  getReviews(topicId: string, ids: string[]): Promise<Array<QuestionReview | undefined>>;
  decide(topic: ReviewTopic, questionId: string, dimension: ReviewDimension, decision: ReviewDecision): Promise<QuestionReview>;
  publish(topic: ReviewTopic, uid: string): Promise<TopicRelease>;
  withdraw(topic: ReviewTopic, uid: string, note: string): Promise<void>;
}

/** All mutations serialize through the topic document. Any new review withdraws its release. */
export class FirestoreP6ReviewStore implements P6ReviewStore {
  constructor(private db: Firestore) {}
  private topicRef(id: string) { return this.db.collection('p6ReviewTopics').doc(id); }
  async getActivity(id: string) {
    const events = await this.topicRef(id).collection('events').orderBy('at', 'desc').limit(50).get();
    return events.docs.map((doc) => doc.data());
  }
  async getProgress(ids: string[]) {
    if (!ids.length) return [];
    const snaps = await this.db.getAll(...ids.map((id) => this.topicRef(id)));
    return snaps.map((s) => (s.data() ?? {}) as TopicProgress);
  }
  async getRelease(id: string) {
    return (await this.topicRef(id).get()).data()?.release as TopicRelease | undefined;
  }
  async getReviews(id: string, ids: string[]) {
    if (!ids.length) return [];
    const snaps = await this.db.getAll(...ids.map((q) => this.topicRef(id).collection('questions').doc(q)));
    return snaps.map((s) => s.exists ? s.data() as QuestionReview : undefined);
  }
  private audit(tx: Transaction, id: string, event: Record<string, unknown>) {
    tx.create(this.topicRef(id).collection('events').doc(randomUUID()), { at: new Date().toISOString(), ...event });
  }
  async decide(topic: ReviewTopic, questionId: string, dimension: ReviewDimension, decision: ReviewDecision) {
    const ref = this.topicRef(topic.id), qref = ref.collection('questions').doc(questionId);
    return this.db.runTransaction(async (tx) => {
      const [topicSnap, snap] = await tx.getAll(ref, qref);
      const next = updateQuestionReview(snap.exists ? snap.data() as QuestionReview : undefined, topic.digest, dimension, decision);
      const progress = topicSnap.data() as TopicProgress | undefined;
      const previous = snap.exists ? snap.data() as QuestionReview : undefined;
      const sameRevision = progress?.digest === topic.digest;
      const completeCount = (sameRevision ? progress?.completeCount ?? 0 : 0)
        - (sameRevision && reviewIsComplete(previous, topic.digest) ? 1 : 0)
        + (reviewIsComplete(next, topic.digest) ? 1 : 0);
      const flagged = (r: QuestionReview | undefined) => r?.topicDigest === topic.digest &&
        REVIEW_DIMENSIONS.some((d) => r.decisions[d]?.decision === 'changes_requested');
      const flaggedCount = (sameRevision ? progress?.flaggedCount ?? 0 : 0)
        - (sameRevision && flagged(previous) ? 1 : 0) + (flagged(next) ? 1 : 0);
      tx.set(qref, next);
      tx.set(ref, { digest: topic.digest, completeCount, flaggedCount, release: null, updatedAt: decision.at }, { merge: true });
      this.audit(tx, topic.id, { action: 'review', questionId, dimension, ...decision, digest: topic.digest });
      return next;
    });
  }
  async publish(topic: ReviewTopic, uid: string) {
    const ref = this.topicRef(topic.id);
    return this.db.runTransaction(async (tx) => {
      await tx.get(ref);
      const snaps = await tx.getAll(...topic.questions.map((q) => ref.collection('questions').doc(q.questionId)));
      const reviews = snaps.map((s) => s.exists ? s.data() as QuestionReview : undefined);
      if (!canReleaseTopic(topic, reviews)) throw new Error('All questions need independent reviews and passing validation.');
      const release = { digest: topic.digest, publishedBy: uid, publishedAt: new Date().toISOString() };
      tx.set(ref, { release }, { merge: true });
      this.audit(tx, topic.id, { action: 'publish', ...release });
      return release;
    });
  }
  async withdraw(topic: ReviewTopic, uid: string, note: string) {
    const ref = this.topicRef(topic.id);
    await this.db.runTransaction(async (tx) => {
      await tx.get(ref);
      tx.set(ref, { release: null, updatedAt: new Date().toISOString() }, { merge: true });
      this.audit(tx, topic.id, { action: 'withdraw', uid, note, digest: topic.digest, at: new Date().toISOString() });
    });
  }
}

export function isCurrentRelease(topic: ReviewTopic, release: TopicRelease | undefined): boolean {
  return Boolean(release && release.digest === topic.digest && release.publishedBy);
}

export function findManagedQuestion(id: string): { topic: ReviewTopic; question: DraftQuestion } | undefined {
  for (const topic of getP6ReviewCatalog().values()) {
    const question = topic.questions.find((q) => q.questionId === id);
    if (question) return { topic, question };
  }
  return undefined;
}
