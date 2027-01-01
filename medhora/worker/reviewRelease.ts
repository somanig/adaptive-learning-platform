import type { Client } from '@libsql/client/web';
import { evaluateDeterministicAnswer, type EvaluatorSpec } from './evaluator';
import { reviewQuestion } from './reviewHelper';

export type ContentDatabase = Pick<Client, 'execute' | 'batch'>;

export const REVIEW_DIMENSIONS = ['curriculum', 'mathematics', 'hintSafety'] as const;
export type ReviewDimension = typeof REVIEW_DIMENSIONS[number];
export type SignoffDecision = 'approved' | 'rejected';

export interface QuestionRow {
  id: string;
  topic_id: string;
  digest: string;
  ordinal: number;
  purpose: string;
  difficulty: number;
  public_json: string;
  private_json: string;
  review_json: string;
  valid: number;
  example: number;
  content_review_pass: number;
}

export interface TopicRow {
  id: string;
  digest: string;
  objective_json: string;
  question_count: number;
  release_digest: string | null;
  published_by: string | null;
  published_at: string | null;
}

export interface SignoffRow {
  question_id: string;
  topic_id: string;
  review_pass: number;
  content_hash: string;
  decision: SignoffDecision;
  comment: string;
  reviewer_uid: string;
  created_at: string;
}

export interface QuestionCheck {
  code: string;
  label: string;
  passed: boolean;
  message: string;
}

export interface ReleaseGateIssue {
  code: string;
  message: string;
  questionId?: string;
  ordinal?: number;
}

export interface TopicReleaseGate {
  topicId: string;
  topicExists: boolean;
  canRelease: boolean;
  reasons: string[];
  issues: ReleaseGateIssue[];
  questionCount: number;
  approvedCount: number;
  digest: string | null;
  released: boolean;
}

export interface QueueQuestion {
  id: string;
  ordinal: number;
  purpose: string;
  text: string;
  answer: string;
  dimensions: readonly string[];
  checks: QuestionCheck[];
  contentHash: string;
  reviewPass: number;
  signoff: SignoffRow | null;
  flags: string[];
  flagReasons: string[];
}

export interface ReviewQueue {
  topic: { id: string; title: string; digest: string; released: boolean };
  gate: TopicReleaseGate;
  summary: { total: number; approved: number; rejected: number; missing: number };
  questions: QueueQuestion[];
}

export interface RefusedTopic {
  topicId: string;
  reasons: string[];
}

export interface BatchReleaseResult {
  ok: boolean;
  batchId: string | null;
  released: string[];
  withdrawn: string[];
  refused: RefusedTopic[];
  error?: string;
}

interface SqlStatement {
  sql: string;
  args: unknown[];
}

function statement(sql: string, args: unknown[] = []): SqlStatement {
  return { sql, args };
}

async function allRows<T>(db: ContentDatabase, sql: string, args: unknown[] = []): Promise<T[]> {
  const result = await db.execute({ sql, args: args as never });
  return result.rows as unknown as T[];
}

async function oneRow<T>(db: ContentDatabase, sql: string, args: unknown[] = []): Promise<T | null> {
  const rows = await allRows<T>(db, sql, args);
  return rows[0] ?? null;
}

async function runBatch(db: ContentDatabase, statements: SqlStatement[]): Promise<void> {
  if (!statements.length) return;
  await db.batch(statements as never, 'write');
}

function parseJsonObject(value: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

function nonEmptyString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Hash the exact question content a reviewer sees. Any content edit changes it. */
export async function computeQuestionContentHash(
  question: Pick<QuestionRow, 'id' | 'topic_id' | 'public_json' | 'private_json' | 'review_json'>,
): Promise<string> {
  const input = JSON.stringify([
    question.id,
    question.topic_id,
    question.public_json,
    question.private_json,
    question.review_json,
  ]);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function evaluateQuestionChecks(question: QuestionRow) {
  const publicData = parseJsonObject(question.public_json) ?? {};
  const privateData = parseJsonObject(question.private_json) ?? {};
  const reviewData = parseJsonObject(question.review_json) ?? {};
  const checks: QuestionCheck[] = [];

  checks.push({
    code: 'question_valid',
    label: 'Stored validation marks the question valid',
    passed: question.valid === 1,
    message: question.valid === 1
      ? 'Stored validation marks the question valid.'
      : 'Stored validation marks the question invalid.',
  });

  const publicationStatus = publicData.publicationStatus;
  checks.push({
    code: 'publication_status',
    label: 'Publication status is published',
    passed: publicationStatus === 'published',
    message: publicationStatus === 'published'
      ? 'Publication status is published.'
      : `Publication status must be published (got ${String(publicationStatus)}).`,
  });

  const quarantineStatus = publicData.quarantineStatus;
  checks.push({
    code: 'quarantine_clear',
    label: 'Question is not quarantined',
    passed: quarantineStatus === 'none',
    message: quarantineStatus === 'none'
      ? 'Question is not quarantined.'
      : `Quarantine status must be none (got ${String(quarantineStatus)}).`,
  });

  const requiresHumanReview = publicData.requiresHumanReview === true;
  checks.push({
    code: 'human_review_clear',
    label: 'Question does not require an additional human-review flag',
    passed: !requiresHumanReview,
    message: !requiresHumanReview
      ? 'No extra human-review flag is set.'
      : 'Question is flagged as requiring additional human review.',
  });

  const rawEvaluator = privateData.evaluator;
  const evaluatorObject = rawEvaluator && typeof rawEvaluator === 'object' && !Array.isArray(rawEvaluator)
    ? rawEvaluator as Partial<EvaluatorSpec>
    : null;
  const canonicalAnswer = nonEmptyString(evaluatorObject?.canonicalAnswer);
  const normalizedEvaluator = evaluatorObject
    ? {
        ...evaluatorObject,
        acceptedEquivalents: Array.isArray(evaluatorObject.acceptedEquivalents)
          ? evaluatorObject.acceptedEquivalents
              .filter((value) => value !== null && value !== undefined)
              .map((value) => (typeof value === 'string' ? value : String(value)))
          : evaluatorObject.acceptedEquivalents,
      }
    : null;
  const answerText = nonEmptyString(reviewData.answer);
  let answerPassed = false;
  let answerMessage = '';
  if (!answerText) {
    answerMessage = 'The question review record has no answer.';
  } else if (!canonicalAnswer) {
    answerMessage = 'The evaluator has no canonical answer.';
  } else if (!normalizedEvaluator || typeof normalizedEvaluator.evaluatorType !== 'string') {
    answerMessage = 'The evaluator specification is missing or invalid.';
  } else {
    try {
      const outcome = evaluateDeterministicAnswer(canonicalAnswer, normalizedEvaluator as EvaluatorSpec, false);
      answerPassed = outcome.outcome === 'correct' && outcome.score === 1;
      answerMessage = answerPassed
        ? 'Canonical answer passes the deterministic evaluator self-check.'
        : `Evaluator self-check failed with outcome ${outcome.outcome}.`;
    } catch (error) {
      answerPassed = false;
      answerMessage = `Evaluator self-check threw: ${error instanceof Error ? error.message : String(error)}.`;
    }
  }
  checks.push({
    code: 'valid_answer',
    label: 'Answer is valid',
    passed: answerPassed,
    message: answerMessage,
  });

  return { checks, publicData, privateData, reviewData };
}

function questionText(publicData: Record<string, unknown>, reviewData: Record<string, unknown>): string {
  return nonEmptyString(reviewData.prompt)
    || nonEmptyString(reviewData.stem)
    || nonEmptyString(publicData.stem);
}

function questionAnswer(reviewData: Record<string, unknown>, privateData: Record<string, unknown>): string {
  const answer = nonEmptyString(reviewData.answer);
  if (answer) return answer;
  const evaluator = privateData.evaluator;
  if (evaluator && typeof evaluator === 'object' && !Array.isArray(evaluator)) {
    return nonEmptyString((evaluator as Record<string, unknown>).canonicalAnswer);
  }
  return '';
}

async function loadTopic(db: ContentDatabase, topicId: string): Promise<TopicRow | null> {
  return oneRow<TopicRow>(db, `SELECT id,digest,objective_json,question_count,release_digest,published_by,published_at
    FROM topics WHERE id=?`, [topicId]);
}

async function loadQuestions(db: ContentDatabase, topicId: string): Promise<QuestionRow[]> {
  return allRows<QuestionRow>(db, `SELECT id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,
    review_json,valid,example,content_review_pass FROM questions WHERE topic_id=? ORDER BY ordinal, id`, [topicId]);
}

async function loadSignoffs(db: ContentDatabase, topicId: string): Promise<SignoffRow[]> {
  return allRows<SignoffRow>(db, `SELECT question_id,topic_id,review_pass,content_hash,decision,comment,
    reviewer_uid,created_at FROM question_signoffs WHERE topic_id=? ORDER BY question_id, review_pass DESC`, [topicId]);
}

function indexSignoffs(signoffs: SignoffRow[]) {
  const current = new Map<string, SignoffRow>();
  const latest = new Map<string, SignoffRow>();
  for (const signoff of signoffs) {
    const key = `${signoff.question_id}:${signoff.review_pass}`;
    if (!current.has(key)) current.set(key, signoff);
    if (!latest.has(signoff.question_id)) latest.set(signoff.question_id, signoff);
  }
  return { current, latest };
}

async function buildGate(
  topic: TopicRow | null,
  topicId: string,
  questions: QuestionRow[],
  signoffs: SignoffRow[],
): Promise<TopicReleaseGate> {
  if (!topic) {
    return {
      topicId, topicExists: false, canRelease: false,
      reasons: [`Topic "${topicId}" was not found.`],
      issues: [{ code: 'topic_not_found', message: `Topic "${topicId}" was not found.` }],
      questionCount: 0, approvedCount: 0, digest: null, released: false,
    };
  }

  const issues: ReleaseGateIssue[] = [];
  let approvedCount = 0;
  if (!questions.length) {
    issues.push({ code: 'topic_has_no_questions', message: `Topic "${topicId}" has no questions.` });
  }

  const { current, latest } = indexSignoffs(signoffs);
  for (const question of questions) {
    const label = `Question "${question.id}" (ordinal ${question.ordinal})`;
    if (question.digest !== topic.digest) {
      issues.push({
        code: `question:${question.id}:topic_digest_mismatch`,
        message: `${label} does not match the current topic content digest.`,
        questionId: question.id, ordinal: question.ordinal,
      });
    }
    let checks: QuestionCheck[];
    try {
      checks = evaluateQuestionChecks(question).checks;
    } catch (error) {
      checks = [{
        code: 'question_evaluation_failed',
        label: 'Question checks could not be evaluated',
        passed: false,
        message: `Question checks could not be evaluated: ${error instanceof Error ? error.message : String(error)}.`,
      }];
    }
    for (const check of checks.filter((item) => !item.passed)) {
      issues.push({
        code: `question:${question.id}:${check.code}`,
        message: `${label} failed check "${check.label}": ${check.message}`,
        questionId: question.id, ordinal: question.ordinal,
      });
    }

    const contentHash = await computeQuestionContentHash(question);
    const signoff = current.get(`${question.id}:${question.content_review_pass}`);
    const previous = latest.get(question.id);
    if (!signoff) {
      issues.push({
        code: `question:${question.id}:missing_signoff`,
        message: previous
          ? `${label} has no sign-off for review pass ${question.content_review_pass}; its content changed after the last sign-off.`
          : `${label} has no sign-off for review pass ${question.content_review_pass}.`,
        questionId: question.id, ordinal: question.ordinal,
      });
    } else if (signoff.content_hash !== contentHash) {
      issues.push({
        code: `question:${question.id}:stale_signoff`,
        message: `${label} has a sign-off for a different content hash; its content changed after sign-off.`,
        questionId: question.id, ordinal: question.ordinal,
      });
    } else if (signoff.decision !== 'approved') {
      issues.push({
        code: `question:${question.id}:rejected_signoff`,
        message: `${label} was rejected by reviewer "${signoff.reviewer_uid}": ${signoff.comment}`,
        questionId: question.id, ordinal: question.ordinal,
      });
    } else {
      approvedCount += 1;
    }
  }

  return {
    topicId, topicExists: true,
    canRelease: issues.length === 0 && questions.length > 0,
    reasons: issues.map((issue) => issue.message),
    issues, questionCount: questions.length, approvedCount,
    digest: topic.digest,
    released: Boolean(topic.release_digest && topic.release_digest === topic.digest),
  };
}

/** Server-side answer to "can this topic be released" with exact reasons. */
export async function evaluateTopicReleaseGate(db: ContentDatabase, topicId: string): Promise<TopicReleaseGate> {
  const [topic, questions, signoffs] = await Promise.all([
    loadTopic(db, topicId),
    loadQuestions(db, topicId),
    loadSignoffs(db, topicId),
  ]);
  return buildGate(topic, topicId, questions, signoffs);
}

export async function getReviewQueue(db: ContentDatabase, topicId: string): Promise<ReviewQueue | null> {
  const [topic, questions, signoffs] = await Promise.all([
    loadTopic(db, topicId),
    loadQuestions(db, topicId),
    loadSignoffs(db, topicId),
  ]);
  if (!topic) return null;
  const gate = await buildGate(topic, topicId, questions, signoffs);
  const { current } = indexSignoffs(signoffs);
  const objective = parseJsonObject(topic.objective_json) ?? {};
  let approved = 0;
  let rejected = 0;
  let missing = 0;
  const queueQuestions: QueueQuestion[] = [];
  for (const question of questions) {
    try {
      const { checks, publicData, privateData, reviewData } = evaluateQuestionChecks(question);
      const contentHash = await computeQuestionContentHash(question);
      const signoff = current.get(`${question.id}:${question.content_review_pass}`) ?? null;
      if (!signoff || signoff.content_hash !== contentHash) missing += 1;
      else if (signoff.decision === 'approved') approved += 1;
      else rejected += 1;
      const reviewFlags = reviewQuestion(question, questions);
      queueQuestions.push({
        id: question.id, ordinal: question.ordinal, purpose: question.purpose,
        text: questionText(publicData, reviewData),
        answer: questionAnswer(reviewData, privateData),
        dimensions: REVIEW_DIMENSIONS, checks, contentHash,
        reviewPass: question.content_review_pass, signoff,
        flags: reviewFlags.map((flag) => flag.flag),
        flagReasons: reviewFlags.map((flag) => flag.reason),
      });
    } catch (error) {
      const message = `Question could not be loaded: ${error instanceof Error ? error.message : String(error)}.`;
      const contentHash = await computeQuestionContentHash(question).catch(() => '');
      const signoff = current.get(`${question.id}:${question.content_review_pass}`) ?? null;
      if (!signoff || signoff.content_hash !== contentHash) missing += 1;
      else if (signoff.decision === 'approved') approved += 1;
      else rejected += 1;
      const reviewFlags = reviewQuestion(question, questions);
      queueQuestions.push({
        id: question.id, ordinal: question.ordinal, purpose: question.purpose,
        text: question.id, answer: '', dimensions: REVIEW_DIMENSIONS,
        checks: [{
          code: 'question_load_failed',
          label: 'Question could not be loaded for review',
          passed: false, message,
        }],
        contentHash, reviewPass: question.content_review_pass, signoff,
        flags: reviewFlags.map((flag) => flag.flag),
        flagReasons: reviewFlags.map((flag) => flag.reason),
      });
    }
  }
  return {
    topic: {
      id: topic.id,
      title: nonEmptyString(objective.title) || topic.id,
      digest: topic.digest,
      released: gate.released,
    },
    gate,
    summary: { total: questions.length, approved, rejected, missing },
    questions: queueQuestions.sort((left, right) =>
      right.flags.length - left.flags.length || left.ordinal - right.ordinal),
  };
}

export interface SaveSignoffResult {
  ok: boolean;
  status: number;
  error?: string;
  signoff?: SignoffRow;
  contentHash?: string;
  reviewPass?: number;
}

export async function saveQuestionSignoff(
  db: ContentDatabase,
  params: {
    topicId: string;
    questionId: string;
    reviewerUid: string;
    decision: string;
    comment: string;
    expectedContentHash?: string;
  },
): Promise<SaveSignoffResult> {
  const decision = params.decision;
  if (decision !== 'approved' && decision !== 'rejected') {
    return { ok: false, status: 400, error: 'Decision must be approved or rejected.' };
  }
  const comment = params.comment.trim();
  if (!comment || comment.length > 500) {
    return { ok: false, status: 400, error: 'A short comment of 1 to 500 characters is required.' };
  }
  const row = await oneRow<QuestionRow>(db, `SELECT q.id,q.topic_id,q.digest,q.ordinal,q.purpose,q.difficulty,
    q.public_json,q.private_json,q.review_json,q.valid,q.example,q.content_review_pass
    FROM questions q WHERE q.id=? AND q.topic_id=?`, [params.questionId, params.topicId]);
  if (!row) return { ok: false, status: 404, error: 'Question not found in this topic.' };
  const contentHash = await computeQuestionContentHash(row);
  if (params.expectedContentHash && params.expectedContentHash !== contentHash) {
    return { ok: false, status: 409, error: 'Question content changed. Reload and review the current text.' };
  }
  const now = new Date().toISOString();
  const signoff: SignoffRow = {
    question_id: params.questionId,
    topic_id: params.topicId,
    review_pass: row.content_review_pass,
    content_hash: contentHash,
    decision,
    comment,
    reviewer_uid: params.reviewerUid,
    created_at: now,
  };
  try {
    await runBatch(db, [
      statement(`INSERT INTO question_signoffs(
          id,topic_id,question_id,review_pass,content_hash,decision,comment,reviewer_uid,created_at)
        VALUES(?,?,?,?,?,?,?,?,?)
        ON CONFLICT(question_id,review_pass) DO UPDATE SET
          content_hash=excluded.content_hash,
          decision=excluded.decision,
          comment=excluded.comment,
          reviewer_uid=excluded.reviewer_uid,
          created_at=excluded.created_at`,
        [crypto.randomUUID(), params.topicId, params.questionId, row.content_review_pass,
          contentHash, decision, comment, params.reviewerUid, now]),
      statement(`INSERT INTO review_events(id,topic_id,question_id,uid,action,details,at)
        VALUES(?,?,?,?,?,?,?)`,
        [crypto.randomUUID(), params.topicId, params.questionId, params.reviewerUid, 'signoff',
          JSON.stringify({ decision, comment, contentHash, reviewPass: row.content_review_pass }), now]),
      statement(`UPDATE topics SET release_digest=NULL,published_by=NULL,published_at=NULL WHERE id=?`,
        [params.topicId]),
    ]);
  } catch {
    return { ok: false, status: 503, error: 'Sign-off could not be saved.' };
  }
  return { ok: true, status: 200, signoff, contentHash, reviewPass: row.content_review_pass };
}

export interface BatchSignoffResult {
  ok: boolean;
  status: number;
  error?: string;
  approved: number;
  skipped: number;
}

/** Sign off every question in a topic that passes all reviewer checks, in one write batch. */
export async function signOffPassingQuestions(
  db: ContentDatabase,
  params: { topicId: string; reviewerUid: string; comment: string },
): Promise<BatchSignoffResult> {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(params.topicId) || !/^[A-Za-z0-9_-]{1,128}$/.test(params.reviewerUid)) {
    return { ok: false, status: 400, error: 'A valid topic and reviewer are required.', approved: 0, skipped: 0 };
  }
  const comment = params.comment.trim();
  if (!comment || comment.length > 500) {
    return { ok: false, status: 400, error: 'A short comment of 1 to 500 characters is required.', approved: 0, skipped: 0 };
  }
  const queue = await getReviewQueue(db, params.topicId);
  if (!queue) return { ok: false, status: 404, error: 'Topic not found.', approved: 0, skipped: 0 };
  const passing = queue.questions.filter((question) => {
    if (!question.checks.every((check) => check.passed)) return false;
    const signed = question.signoff;
    return !(signed && signed.decision === 'approved' && signed.content_hash === question.contentHash);
  });
  const skipped = queue.questions.length - passing.length;
  if (!passing.length) return { ok: true, status: 200, approved: 0, skipped };
  const now = new Date().toISOString();
  const batchId = crypto.randomUUID();
  const chunkSize = 100;
  const statements: SqlStatement[] = [];
  for (let start = 0; start < passing.length; start += chunkSize) {
    const chunk = passing.slice(start, start + chunkSize);
    statements.push(statement(`INSERT INTO question_signoffs(
        id,topic_id,question_id,review_pass,content_hash,decision,comment,reviewer_uid,created_at)
      VALUES ${chunk.map(() => '(?,?,?,?,?,?,?,?,?)').join(',')}
      ON CONFLICT(question_id,review_pass) DO UPDATE SET
        content_hash=excluded.content_hash,
        decision=excluded.decision,
        comment=excluded.comment,
        reviewer_uid=excluded.reviewer_uid,
        created_at=excluded.created_at`,
      chunk.flatMap((question) => [
        crypto.randomUUID(), params.topicId, question.id, question.reviewPass, question.contentHash,
        'approved', comment, params.reviewerUid, now,
      ])));
    statements.push(statement(`INSERT INTO review_events(id,topic_id,question_id,uid,action,details,at)
      VALUES ${chunk.map(() => '(?,?,?,?,?,?,?)').join(',')}`,
      chunk.flatMap((question) => [
        crypto.randomUUID(), params.topicId, question.id, params.reviewerUid, 'signoff',
        JSON.stringify({ batchId, decision: 'approved', comment, contentHash: question.contentHash, reviewPass: question.reviewPass, batch: true }),
        now,
      ])));
  }
  statements.push(statement(`UPDATE topics SET release_digest=NULL,published_by=NULL,published_at=NULL WHERE id=?`,
    [params.topicId]));
  try {
    await runBatch(db, statements);
  } catch {
    return { ok: false, status: 503, error: 'Batch sign-off could not be saved.', approved: 0, skipped };
  }
  return { ok: true, status: 200, approved: passing.length, skipped };
}

async function actorIsAdmin(db: ContentDatabase, actorUid: string): Promise<boolean> {
  const actor = await oneRow<{ role: string; enabled: number }>(db,
    'SELECT role,enabled FROM users WHERE uid=?', [actorUid]);
  return Boolean(actor && actor.role === 'admin' && Number(actor.enabled) === 1);
}

/** Release one topic or a set of topics atomically. Any failed gate refuses the whole batch. */
export async function releaseTopics(
  db: ContentDatabase,
  topicIds: string[],
  actorUid: string,
): Promise<BatchReleaseResult> {
  const ids = [...new Set(topicIds)];
  if (!ids.length) {
    return { ok: false, batchId: null, released: [], withdrawn: [], refused: [], error: 'At least one topic is required.' };
  }
  if (!(await actorIsAdmin(db, actorUid))) {
    return { ok: false, batchId: null, released: [], withdrawn: [], refused: [], error: 'Administrator access required.' };
  }
  const refused: RefusedTopic[] = [];
  const gates: TopicReleaseGate[] = [];
  for (const topicId of ids) {
    const gate = await evaluateTopicReleaseGate(db, topicId);
    if (!gate.canRelease || !gate.digest) refused.push({ topicId, reasons: gate.reasons });
    else gates.push(gate);
  }
  if (refused.length) {
    return { ok: false, batchId: null, released: [], withdrawn: [], refused };
  }
  const batchId = crypto.randomUUID();
  const now = new Date().toISOString();
  const statements: SqlStatement[] = [];
  for (const gate of gates) {
    statements.push(statement(`UPDATE topics SET release_digest=?, published_by=?, published_at=?
      WHERE id=? AND digest=?`, [gate.digest, actorUid, now, gate.topicId, gate.digest]));
    statements.push(statement(`INSERT INTO release_audit(
        id,batch_id,action,topic_id,digest,actor_uid,acted_at,note,details_json)
      VALUES(?,?,?,?,?,?,?,?,?)`, [
      crypto.randomUUID(), batchId, 'release', gate.topicId, gate.digest, actorUid, now, null,
      JSON.stringify({ questionCount: gate.questionCount, approvedCount: gate.approvedCount }),
    ]));
  }
  await runBatch(db, statements);
  return { ok: true, batchId, released: gates.map((gate) => gate.topicId), withdrawn: [], refused: [] };
}

/** Withdraw one or more released topics atomically, with an audit record. */
export async function withdrawTopics(
  db: ContentDatabase,
  topicIds: string[],
  actorUid: string,
  note: string,
): Promise<BatchReleaseResult> {
  const ids = [...new Set(topicIds)];
  if (!ids.length) {
    return { ok: false, batchId: null, released: [], withdrawn: [], refused: [], error: 'At least one topic is required.' };
  }
  if (!note.trim() || note.trim().length > 1000) {
    return { ok: false, batchId: null, released: [], withdrawn: [], refused: [],
      error: 'A reason of 1 to 1000 characters is required.' };
  }
  if (!(await actorIsAdmin(db, actorUid))) {
    return { ok: false, batchId: null, released: [], withdrawn: [], refused: [], error: 'Administrator access required.' };
  }
  const refused: RefusedTopic[] = [];
  const topics: TopicRow[] = [];
  for (const topicId of ids) {
    const topic = await loadTopic(db, topicId);
    if (!topic) refused.push({ topicId, reasons: [`Topic "${topicId}" was not found.`] });
    else if (!topic.release_digest || topic.release_digest !== topic.digest) {
      refused.push({ topicId, reasons: [`Topic "${topicId}" is not released.`] });
    } else topics.push(topic);
  }
  if (refused.length) {
    return { ok: false, batchId: null, released: [], withdrawn: [], refused };
  }
  const batchId = crypto.randomUUID();
  const now = new Date().toISOString();
  const statements: SqlStatement[] = [];
  for (const topic of topics) {
    statements.push(statement(`UPDATE topics SET release_digest=NULL, published_by=NULL, published_at=NULL
      WHERE id=?`, [topic.id]));
    statements.push(statement(`INSERT INTO release_audit(
        id,batch_id,action,topic_id,digest,actor_uid,acted_at,note,details_json)
      VALUES(?,?,?,?,?,?,?,?,?)`, [
      crypto.randomUUID(), batchId, 'withdraw', topic.id, topic.release_digest, actorUid, now,
      note.trim(), JSON.stringify({}),
    ]));
    statements.push(statement(`INSERT INTO review_events(id,topic_id,question_id,uid,action,details,at)
      VALUES(?,?,NULL,?,'withdraw',?,?)`, [
      crypto.randomUUID(), topic.id, actorUid,
      JSON.stringify({ note: note.trim(), source: 'batch_withdraw' }), now,
    ]));
  }
  await runBatch(db, statements);
  return { ok: true, batchId, released: [], withdrawn: topics.map((topic) => topic.id), refused: [] };
}

export interface TopicReleaseGateSummary {
  id: string;
  title: string;
  pathway: string;
  questionCount: number;
  released: boolean;
  gate: TopicReleaseGate;
}

interface TopicGateStats {
  topic_id: string;
  total: number;
  digest_mismatch: number;
  invalid: number;
  not_published: number;
  quarantined: number;
  needs_human_review: number;
  missing_signoff: number;
  rejected_signoff: number;
  approved_signoff: number;
}

const GATE_STATS_SQL = `SELECT q.topic_id AS topic_id, COUNT(*) AS total,
  SUM(CASE WHEN q.digest <> t.digest THEN 1 ELSE 0 END) AS digest_mismatch,
  SUM(CASE WHEN q.valid <> 1 THEN 1 ELSE 0 END) AS invalid,
  SUM(CASE WHEN json_extract(CASE WHEN json_valid(q.public_json) THEN q.public_json ELSE '{}' END,'$.publicationStatus') IS NOT 'published' THEN 1 ELSE 0 END) AS not_published,
  SUM(CASE WHEN json_extract(CASE WHEN json_valid(q.public_json) THEN q.public_json ELSE '{}' END,'$.quarantineStatus') IS NOT 'none' THEN 1 ELSE 0 END) AS quarantined,
  SUM(CASE WHEN json_extract(CASE WHEN json_valid(q.public_json) THEN q.public_json ELSE '{}' END,'$.requiresHumanReview') = 1 THEN 1 ELSE 0 END) AS needs_human_review,
  SUM(CASE WHEN s.question_id IS NULL THEN 1 ELSE 0 END) AS missing_signoff,
  SUM(CASE WHEN s.question_id IS NOT NULL AND s.decision <> 'approved' THEN 1 ELSE 0 END) AS rejected_signoff,
  SUM(CASE WHEN s.decision = 'approved' THEN 1 ELSE 0 END) AS approved_signoff
  FROM questions q JOIN topics t ON t.id = q.topic_id
  LEFT JOIN question_signoffs s ON s.question_id = q.id AND s.review_pass = q.content_review_pass
  GROUP BY q.topic_id`;

function statsIssues(topicId: string, stats: TopicGateStats): ReleaseGateIssue[] {
  const issues: ReleaseGateIssue[] = [];
  const add = (count: number, code: string, message: string) => {
    if (Number(count) > 0) issues.push({ code: `summary:${code}`, message });
  };
  add(stats.digest_mismatch, 'topic_digest_mismatch',
    `${Number(stats.digest_mismatch)} question(s) in topic "${topicId}" do not match the current topic content digest.`);
  add(stats.invalid, 'question_invalid',
    `${Number(stats.invalid)} question(s) in topic "${topicId}" failed stored validation.`);
  add(stats.not_published, 'publication_status',
    `${Number(stats.not_published)} question(s) in topic "${topicId}" are not marked published.`);
  add(stats.quarantined, 'quarantine_clear',
    `${Number(stats.quarantined)} question(s) in topic "${topicId}" are quarantined.`);
  add(stats.needs_human_review, 'human_review_clear',
    `${Number(stats.needs_human_review)} question(s) in topic "${topicId}" still require additional human review.`);
  add(stats.missing_signoff, 'missing_signoff',
    `${Number(stats.missing_signoff)} question(s) in topic "${topicId}" have no sign-off for the current review pass.`);
  add(stats.rejected_signoff, 'rejected_signoff',
    `${Number(stats.rejected_signoff)} question(s) in topic "${topicId}" were not approved by a reviewer.`);
  return issues;
}

/** Lists every topic with a release-gate summary for the reviewer/admin screen. */
export async function listTopicReleaseGates(db: ContentDatabase): Promise<TopicReleaseGateSummary[]> {
  const [topics, stats] = await Promise.all([
    allRows<TopicRow>(db, `SELECT id,digest,objective_json,question_count,release_digest,
      published_by,published_at FROM topics ORDER BY id`),
    allRows<TopicGateStats>(db, GATE_STATS_SQL),
  ]);
  const statsByTopic = new Map(stats.map((row) => [row.topic_id, row]));
  const result: TopicReleaseGateSummary[] = [];
  for (const topic of topics) {
    const objective = parseJsonObject(topic.objective_json) ?? {};
    const row = statsByTopic.get(topic.id);
    const total = row ? Number(row.total) : 0;
    const released = Boolean(topic.release_digest && topic.release_digest === topic.digest);
    let gate: TopicReleaseGate;
    if (!row || total === 0) {
      const message = `Topic "${topic.id}" has no questions.`;
      gate = {
        topicId: topic.id, topicExists: true, canRelease: false,
        reasons: [message], issues: [{ code: 'topic_has_no_questions', message }],
        questionCount: 0, approvedCount: 0, digest: topic.digest, released,
      };
    } else {
      const issues = statsIssues(topic.id, row);
      gate = issues.length
        ? {
            topicId: topic.id, topicExists: true, canRelease: false,
            reasons: issues.map((issue) => issue.message), issues,
            questionCount: total, approvedCount: Number(row.approved_signoff),
            digest: topic.digest, released,
          }
        : await evaluateTopicReleaseGate(db, topic.id);
    }
    result.push({
      id: topic.id,
      title: nonEmptyString(objective.title) || topic.id,
      pathway: nonEmptyString(objective.pathway),
      questionCount: gate.questionCount,
      released: gate.released,
      gate,
    });
  }
  return result;
}

// ----- Reviewer queue and review decisions (old reviewer workspace) -----

export interface ReviewerQueueStatus {
  nextOrdinal: number | null;
  remaining: number;
}

export async function getReviewerQueueStatus(
  db: ContentDatabase,
  topicId: string,
  dimension: ReviewDimension,
  reviewerUid: string,
): Promise<ReviewerQueueStatus> {
  const remaining = await oneRow<{ count: number }>(db, `SELECT count(*) AS count FROM questions q JOIN topics t ON t.id=q.topic_id
    WHERE t.id=? AND q.digest=t.digest AND q.valid=1
      AND NOT EXISTS(SELECT 1 FROM reviews r WHERE r.question_id=q.id AND r.digest=t.digest
        AND r.dimension=? AND r.uid=?)`, [topicId, dimension, reviewerUid]);
  const next = await oneRow<{ ordinal: number }>(db, `SELECT q.ordinal FROM questions q JOIN topics t ON t.id=q.topic_id
    WHERE t.id=? AND q.digest=t.digest AND q.valid=1
      AND NOT EXISTS(SELECT 1 FROM reviews r WHERE r.question_id=q.id AND r.digest=t.digest
        AND r.dimension=? AND r.uid=?) ORDER BY q.ordinal LIMIT 1`, [topicId, dimension, reviewerUid]);
  return { nextOrdinal: next?.ordinal ?? null, remaining: Number(remaining?.count ?? 0) };
}

export interface ReviewPage {
  question: unknown;
  objective: unknown;
  digest: string;
  total: number;
  released: boolean;
  decisions: Array<{ dimension: string; uid: string; decision: string; note: string }>;
}

export async function getReviewPage(
  db: ContentDatabase,
  topicId: string,
  ordinal: number,
): Promise<ReviewPage | null> {
  const row = await oneRow<{
    id: string; review_json: string; digest: string; objective_json: string;
    question_count: number; release_digest: string | null;
  }>(db, `SELECT q.id,q.review_json,t.digest,t.objective_json,t.question_count,t.release_digest
    FROM questions q JOIN topics t ON t.id=q.topic_id WHERE t.id=? AND q.ordinal=? AND q.digest=t.digest`,
  [topicId, ordinal]);
  if (!row) return null;
  const decisions = await allRows<{ dimension: string; uid: string; decision: string; note: string }>(db,
    'SELECT dimension,uid,decision,note FROM reviews WHERE question_id=? AND digest=?',
    [row.id, row.digest]);
  return {
    question: JSON.parse(row.review_json),
    objective: JSON.parse(row.objective_json),
    digest: row.digest,
    total: row.question_count,
    released: row.release_digest === row.digest,
    decisions,
  };
}

export interface SaveReviewResult {
  ok: boolean;
  status: number;
  error?: string;
}

export async function saveReviewDecision(
  db: ContentDatabase,
  params: {
    topicId: string;
    questionId: string;
    dimension: string;
    decision: string;
    note: string;
    digest: string;
    reviewerUid: string;
  },
): Promise<SaveReviewResult> {
  const saved = await allRows<{ question_id: string }>(db, `INSERT INTO reviews(question_id,dimension,digest,uid,decision,note,updated_at)
    SELECT q.id,?,?,?,?,?,? FROM questions q JOIN topics t ON t.id=q.topic_id
    WHERE q.id=? AND t.id=? AND q.digest=t.digest AND t.digest=?
    AND EXISTS(SELECT 1 FROM users WHERE uid=? AND enabled=1 AND role IN ('reviewer','admin'))
    ON CONFLICT(question_id,dimension,uid) DO UPDATE SET digest=excluded.digest,
    decision=excluded.decision,note=excluded.note,updated_at=excluded.updated_at
    WHERE reviews.digest<>excluded.digest OR reviews.uid=excluded.uid RETURNING question_id`, [
    params.dimension, params.digest, params.reviewerUid, params.decision, params.note.trim(),
    new Date().toISOString(), params.questionId, params.topicId, params.digest, params.reviewerUid,
  ]);
  if (!saved.length) return { ok: false, status: 409, error: 'Review belongs to another reviewer or content changed.' };
  // Keep the same outcome as the live pilot trigger even on a database without triggers.
  await db.execute({
    sql: 'UPDATE topics SET release_digest=NULL,published_by=NULL,published_at=NULL WHERE id=?',
    args: [params.topicId],
  });
  return { ok: true, status: 200 };
}

export async function releaseSingleTopic(
  db: ContentDatabase,
  topicId: string,
  digest: string,
  actorUid: string,
): Promise<SaveReviewResult> {
  const now = new Date().toISOString();
  const released = await allRows<{ id: string }>(db, `UPDATE topics SET release_digest=digest,published_by=?,published_at=?
    WHERE id=? AND digest=? AND EXISTS(SELECT 1 FROM users WHERE uid=? AND enabled=1 AND role='admin')
    AND question_count=(SELECT count(*) FROM questions q WHERE q.topic_id=topics.id AND q.digest=topics.digest AND q.valid=1)
    AND NOT EXISTS(SELECT 1 FROM questions q WHERE q.topic_id=topics.id AND q.digest=topics.digest AND
      EXISTS(
        SELECT 1 FROM (
          SELECT 'curriculum' AS dimension UNION ALL
          SELECT 'mathematics' UNION ALL
          SELECT 'hintSafety'
        ) required_areas
        WHERE (SELECT count(DISTINCT r.uid) FROM reviews r
          WHERE r.question_id=q.id AND r.digest=topics.digest
            AND r.dimension=required_areas.dimension AND r.decision='approve') < 2
      ))
    AND NOT EXISTS(SELECT 1 FROM reviews r JOIN questions q ON q.id=r.question_id
      WHERE q.topic_id=topics.id AND q.digest=topics.digest
        AND r.digest=topics.digest AND r.decision='changes_requested')
    RETURNING id`, [actorUid, now, topicId, digest, actorUid]);
  if (!released.length) return { ok: false, status: 409, error: 'All questions need valid independent reviews for this revision.' };
  return { ok: true, status: 200, error: undefined };
}

export async function withdrawSingleTopic(
  db: ContentDatabase,
  topicId: string,
  note: string,
  actorUid: string,
): Promise<SaveReviewResult> {
  const now = new Date().toISOString();
  const statements: SqlStatement[] = [
    statement(`INSERT INTO review_events SELECT lower(hex(randomblob(16))),id,NULL,?,'withdraw',?,? FROM topics
      WHERE id=? AND release_digest IS NOT NULL AND EXISTS(SELECT 1 FROM users WHERE uid=? AND enabled=1 AND role='admin')`,
    [actorUid, JSON.stringify({ note }), now, topicId, actorUid]),
    statement(`UPDATE topics SET release_digest=NULL,published_by=NULL,published_at=NULL WHERE id=?
      AND EXISTS(SELECT 1 FROM users WHERE uid=? AND enabled=1 AND role='admin')`, [topicId, actorUid]),
  ];
  await runBatch(db, statements);
  return { ok: true, status: 200 };
}
export interface EditQuestionResult {
  ok: boolean;
  status: number;
  error?: string;
  questionId?: string;
  topicId?: string;
  reviewPass?: number;
  released?: boolean;
}

/** Admin edit of one question's text fields. Saves the row, starts a new review
 *  pass (via the content-review trigger) and withdraws its topic, in one batch. */
export async function editQuestion(
  db: ContentDatabase,
  params: {
    questionId: string;
    actorUid: string;
    stem?: unknown;
    options?: unknown;
    correctAnswer?: unknown;
    hint?: unknown;
  },
): Promise<EditQuestionResult> {
  if (!(await actorIsAdmin(db, params.actorUid))) {
    return { ok: false, status: 403, error: 'Administrator access required.' };
  }
  const row = await oneRow<QuestionRow>(db, `SELECT id,topic_id,digest,ordinal,purpose,difficulty,
    public_json,private_json,review_json,valid,example,content_review_pass FROM questions WHERE id=?`,
    [params.questionId]);
  if (!row) return { ok: false, status: 404, error: 'Question not found.' };

  const publicData = parseJsonObject(row.public_json) ?? {};
  const privateData = parseJsonObject(row.private_json) ?? {};
  const reviewData = parseJsonObject(row.review_json) ?? {};

  if (params.stem !== undefined) {
    const value = String(params.stem);
    reviewData.prompt = value;
    reviewData.stem = value;
    publicData.stem = value;
  }
  if (Array.isArray(params.options)) {
    reviewData.options = params.options;
    publicData.options = params.options;
    publicData.optionsPublic = params.options;
  }
  if (params.correctAnswer !== undefined) {
    const value = String(params.correctAnswer);
    reviewData.answer = value;
    const evaluator = privateData.evaluator;
    if (evaluator && typeof evaluator === 'object' && !Array.isArray(evaluator)) {
      (evaluator as Record<string, unknown>).canonicalAnswer = value;
    } else {
      privateData.evaluator = { canonicalAnswer: value };
    }
  }
  if (params.hint !== undefined) {
    const value = params.hint;
    reviewData.hints = value;
    reviewData.hintLadder = typeof value === 'string' ? { L0: value } : value;
    publicData.hints = value;
    publicData.hintsSafe = typeof value === 'string' ? { L0: value } : value;
  }

  const now = new Date().toISOString();
  try {
    await runBatch(db, [
      statement(`UPDATE questions SET public_json=?,private_json=?,review_json=? WHERE id=?`,
        [JSON.stringify(publicData), JSON.stringify(privateData), JSON.stringify(reviewData), params.questionId]),
      statement(`INSERT INTO review_events(id,topic_id,question_id,uid,action,details,at) VALUES(?,?,?,?,?,?,?)`,
        [crypto.randomUUID(), row.topic_id, params.questionId, params.actorUid, 'admin_edit',
          JSON.stringify({ stem: params.stem, options: params.options, correctAnswer: params.correctAnswer, hint: params.hint }), now]),
    ]);
  } catch {
    return { ok: false, status: 503, error: 'Question could not be saved.' };
  }

  const updated = await oneRow<{ content_review_pass: number }>(db,
    'SELECT content_review_pass FROM questions WHERE id=?', [params.questionId]);
  const topic = await oneRow<{ release_digest: string | null; digest: string }>(db,
    'SELECT release_digest,digest FROM topics WHERE id=?', [row.topic_id]);
  return {
    ok: true,
    status: 200,
    questionId: params.questionId,
    topicId: row.topic_id,
    reviewPass: Number(updated?.content_review_pass ?? row.content_review_pass),
    released: Boolean(topic?.release_digest && topic.release_digest === topic.digest),
  };
}
