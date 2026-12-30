import { evaluateDeterministicAnswer } from '../src/lib/mathEvaluator';
import type { EvaluatorSpec } from '../src/types/domain';
import type { D1Database, D1Statement } from './worker';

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

export interface TopicSignoffBatchSkipped {
  questionId: string;
  checkCode: string;
}

export interface TopicSignoffBatchResult {
  ok: boolean;
  status: number;
  error?: string;
  approved: number;
  skipped: number;
  approvedQuestionIds: string[];
  skippedQuestions: TopicSignoffBatchSkipped[];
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

  const evaluator = privateData.evaluator;
  const evaluatorObject = evaluator && typeof evaluator === 'object' && !Array.isArray(evaluator)
    ? evaluator as Partial<EvaluatorSpec>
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

async function loadTopic(db: D1Database, topicId: string): Promise<TopicRow | null> {
  return db.prepare(`SELECT id,digest,objective_json,question_count,release_digest,published_by,published_at
    FROM topics WHERE id=?`).bind(topicId).first<TopicRow>();
}

async function loadQuestions(db: D1Database, topicId: string): Promise<QuestionRow[]> {
  const rows = await db.prepare(`SELECT id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,
    review_json,valid,example,content_review_pass FROM questions WHERE topic_id=? ORDER BY ordinal, id`)
    .bind(topicId).all<QuestionRow>();
  return rows.results;
}

async function loadSignoffs(db: D1Database, topicId: string): Promise<SignoffRow[]> {
  const rows = await db.prepare(`SELECT question_id,topic_id,review_pass,content_hash,decision,comment,
    reviewer_uid,created_at FROM question_signoffs WHERE topic_id=? ORDER BY question_id, review_pass DESC`)
    .bind(topicId).all<SignoffRow>();
  return rows.results;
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
      topicId,
      topicExists: false,
      canRelease: false,
      reasons: [`Topic "${topicId}" was not found.`],
      issues: [{ code: 'topic_not_found', message: `Topic "${topicId}" was not found.` }],
      questionCount: 0,
      approvedCount: 0,
      digest: null,
      released: false,
    };
  }

  const issues: ReleaseGateIssue[] = [];
  let approvedCount = 0;
  if (!questions.length) {
    issues.push({
      code: 'topic_has_no_questions',
      message: `Topic "${topicId}" has no questions.`,
    });
  }

  const { current, latest } = indexSignoffs(signoffs);
  for (const question of questions) {
    const label = `Question "${question.id}" (ordinal ${question.ordinal})`;
    if (question.digest !== topic.digest) {
      issues.push({
        code: `question:${question.id}:topic_digest_mismatch`,
        message: `${label} does not match the current topic content digest.`,
        questionId: question.id,
        ordinal: question.ordinal,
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
        questionId: question.id,
        ordinal: question.ordinal,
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
        questionId: question.id,
        ordinal: question.ordinal,
      });
    } else if (signoff.content_hash !== contentHash) {
      issues.push({
        code: `question:${question.id}:stale_signoff`,
        message: `${label} has a sign-off for a different content hash; its content changed after sign-off.`,
        questionId: question.id,
        ordinal: question.ordinal,
      });
    } else if (signoff.decision !== 'approved') {
      issues.push({
        code: `question:${question.id}:rejected_signoff`,
        message: `${label} was rejected by reviewer "${signoff.reviewer_uid}": ${signoff.comment}`,
        questionId: question.id,
        ordinal: question.ordinal,
      });
    } else {
      approvedCount += 1;
    }
  }

  return {
    topicId,
    topicExists: true,
    canRelease: issues.length === 0 && questions.length > 0,
    reasons: issues.map((issue) => issue.message),
    issues,
    questionCount: questions.length,
    approvedCount,
    digest: topic.digest,
    released: Boolean(topic.release_digest && topic.release_digest === topic.digest),
  };
}

/** Server-side answer to "can this topic be released" with exact reasons. */
export async function evaluateTopicReleaseGate(db: D1Database, topicId: string): Promise<TopicReleaseGate> {
  const [topic, questions, signoffs] = await Promise.all([
    loadTopic(db, topicId),
    loadQuestions(db, topicId),
    loadSignoffs(db, topicId),
  ]);
  return buildGate(topic, topicId, questions, signoffs);
}

export async function getReviewQueue(db: D1Database, topicId: string): Promise<ReviewQueue | null> {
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
      queueQuestions.push({
        id: question.id,
        ordinal: question.ordinal,
        purpose: question.purpose,
        text: questionText(publicData, reviewData),
        answer: questionAnswer(reviewData, privateData),
        dimensions: REVIEW_DIMENSIONS,
        checks,
        contentHash,
        reviewPass: question.content_review_pass,
        signoff,
      });
    } catch (error) {
      const message = `Question could not be loaded: ${error instanceof Error ? error.message : String(error)}.`;
      const contentHash = await computeQuestionContentHash(question).catch(() => '');
      const signoff = current.get(`${question.id}:${question.content_review_pass}`) ?? null;
      if (!signoff || signoff.content_hash !== contentHash) missing += 1;
      else if (signoff.decision === 'approved') approved += 1;
      else rejected += 1;
      queueQuestions.push({
        id: question.id,
        ordinal: question.ordinal,
        purpose: question.purpose,
        text: question.id,
        answer: '',
        dimensions: REVIEW_DIMENSIONS,
        checks: [{
          code: 'question_load_failed',
          label: 'Question could not be loaded for review',
          passed: false,
          message,
        }],
        contentHash,
        reviewPass: question.content_review_pass,
        signoff,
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
    questions: queueQuestions,
  };
}

export async function saveQuestionSignoff(
  db: D1Database,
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
  const row = await db.prepare(`SELECT q.id,q.topic_id,q.digest,q.ordinal,q.purpose,q.difficulty,
    q.public_json,q.private_json,q.review_json,q.valid,q.example,q.content_review_pass
    FROM questions q WHERE q.id=? AND q.topic_id=?`)
    .bind(params.questionId, params.topicId).first<QuestionRow>();
  if (!row) return { ok: false, status: 404, error: 'Question not found in this topic.' };
  const contentHash = await computeQuestionContentHash(row);
  if (params.expectedContentHash && params.expectedContentHash !== contentHash) {
    return { ok: false, status: 409, error: 'Question content changed. Reload and review the current text.' };
  }
  const now = new Date().toISOString();
  const saved = await db.prepare(`INSERT INTO question_signoffs(
      id,topic_id,question_id,review_pass,content_hash,decision,comment,reviewer_uid,created_at)
    VALUES(?,?,?,?,?,?,?,?,?)
    ON CONFLICT(question_id,review_pass) DO UPDATE SET
      content_hash=excluded.content_hash,
      decision=excluded.decision,
      comment=excluded.comment,
      reviewer_uid=excluded.reviewer_uid,
      created_at=excluded.created_at
    RETURNING question_id,topic_id,review_pass,content_hash,decision,comment,reviewer_uid,created_at`)
    .bind(
      crypto.randomUUID(),
      params.topicId,
      params.questionId,
      row.content_review_pass,
      contentHash,
      decision,
      comment,
      params.reviewerUid,
      now,
    ).first<SignoffRow>();
  if (!saved) return { ok: false, status: 503, error: 'Sign-off could not be saved.' };
  await db.prepare(`INSERT INTO review_events(id,topic_id,question_id,uid,action,details,at)
    VALUES(?,?,?,?,?,?,?)`).bind(
    crypto.randomUUID(),
    params.topicId,
    params.questionId,
    params.reviewerUid,
    'signoff',
    JSON.stringify({ decision, comment, contentHash, reviewPass: row.content_review_pass }),
    now,
  ).run();
  return { ok: true, status: 200, signoff: saved, contentHash, reviewPass: row.content_review_pass };
}

export async function saveTopicSignoffs(
  db: D1Database,
  params: { topicId: string; reviewerUid: string; comment: string },
): Promise<TopicSignoffBatchResult> {
  const comment = params.comment.trim();
  if (!comment || comment.length > 500) {
    return {
      ok: false, status: 400, error: 'A short comment of 1 to 500 characters is required.',
      approved: 0, skipped: 0, approvedQuestionIds: [], skippedQuestions: [],
    };
  }
  const actor = await db.prepare('SELECT role,enabled FROM users WHERE uid=?')
    .bind(params.reviewerUid).first<{ role: string; enabled: number }>();
  if (!actor || actor.enabled !== 1 || (actor.role !== 'reviewer' && actor.role !== 'admin')) {
    return {
      ok: false, status: 403, error: 'Reviewer access required.',
      approved: 0, skipped: 0, approvedQuestionIds: [], skippedQuestions: [],
    };
  }
  const topic = await loadTopic(db, params.topicId);
  if (!topic) {
    return {
      ok: false, status: 404, error: 'Topic not found.',
      approved: 0, skipped: 0, approvedQuestionIds: [], skippedQuestions: [],
    };
  }
  const questions = await loadQuestions(db, params.topicId);
  if (!questions.length) {
    return {
      ok: false, status: 400, error: 'Topic has no questions.',
      approved: 0, skipped: 0, approvedQuestionIds: [], skippedQuestions: [],
    };
  }

  const skippedQuestions: TopicSignoffBatchSkipped[] = [];
  const approvedQuestionIds: string[] = [];
  const statements: D1Statement[] = [];
  const now = new Date().toISOString();
  for (const question of questions) {
    if (question.digest !== topic.digest) {
      skippedQuestions.push({ questionId: question.id, checkCode: 'topic_digest_mismatch' });
      continue;
    }
    let checks: QuestionCheck[];
    try {
      checks = evaluateQuestionChecks(question).checks;
    } catch (error) {
      skippedQuestions.push({ questionId: question.id, checkCode: 'question_evaluation_failed' });
      continue;
    }
    const failed = checks.find((check) => !check.passed);
    if (failed) {
      skippedQuestions.push({ questionId: question.id, checkCode: failed.code });
      continue;
    }
    const contentHash = await computeQuestionContentHash(question);
    approvedQuestionIds.push(question.id);
    statements.push(db.prepare(`INSERT INTO question_signoffs(
        id,topic_id,question_id,review_pass,content_hash,decision,comment,reviewer_uid,created_at)
      VALUES(?,?,?,?,?,?,?,?,?)
      ON CONFLICT(question_id,review_pass) DO UPDATE SET
        content_hash=excluded.content_hash,
        decision=excluded.decision,
        comment=excluded.comment,
        reviewer_uid=excluded.reviewer_uid,
        created_at=excluded.created_at`)
      .bind(
        crypto.randomUUID(),
        params.topicId,
        question.id,
        question.content_review_pass,
        contentHash,
        'approved',
        comment,
        params.reviewerUid,
        now,
      ));
  }
  if (statements.length) await db.batch(statements);
  return {
    ok: true,
    status: 200,
    approved: approvedQuestionIds.length,
    skipped: skippedQuestions.length,
    approvedQuestionIds,
    skippedQuestions,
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

async function actorIsAdmin(db: D1Database, actorUid: string): Promise<boolean> {
  const actor = await db.prepare('SELECT role,enabled FROM users WHERE uid=?')
    .bind(actorUid).first<{ role: string; enabled: number }>();
  return Boolean(actor && actor.role === 'admin' && actor.enabled === 1);
}

export async function listTopicReleaseGates(db: D1Database): Promise<Array<{
  id: string;
  title: string;
  pathway: string;
  questionCount: number;
  released: boolean;
  gate: TopicReleaseGate;
}>> {
  const topics = await db.prepare(`SELECT id,digest,objective_json,question_count,release_digest,
    published_by,published_at FROM topics ORDER BY id`).all<TopicRow>();
  const questions = await db.prepare(`SELECT id,topic_id,digest,ordinal,purpose,difficulty,public_json,
    private_json,review_json,valid,example,content_review_pass FROM questions ORDER BY topic_id,ordinal,id`)
    .all<QuestionRow>();
  const signoffs = await db.prepare(`SELECT question_id,topic_id,review_pass,content_hash,decision,comment,
    reviewer_uid,created_at FROM question_signoffs ORDER BY topic_id,question_id,review_pass DESC`)
    .all<SignoffRow>();
  const questionsByTopic = new Map<string, QuestionRow[]>();
  for (const question of questions.results) {
    const list = questionsByTopic.get(question.topic_id) ?? [];
    list.push(question);
    questionsByTopic.set(question.topic_id, list);
  }
  const signoffsByTopic = new Map<string, SignoffRow[]>();
  for (const signoff of signoffs.results) {
    const list = signoffsByTopic.get(signoff.topic_id) ?? [];
    list.push(signoff);
    signoffsByTopic.set(signoff.topic_id, list);
  }
  const result = [];
  for (const topic of topics.results) {
    const objective = parseJsonObject(topic.objective_json) ?? {};
    const gate = await buildGate(
      topic,
      topic.id,
      questionsByTopic.get(topic.id) ?? [],
      signoffsByTopic.get(topic.id) ?? [],
    );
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

/** Release one topic or a set of topics atomically. Any failed gate refuses the whole batch. */
export async function releaseTopics(
  db: D1Database,
  topicIds: string[],
  actorUid: string,
): Promise<BatchReleaseResult> {
  const ids = [...new Set(topicIds)];
  if (!ids.length) {
    return { ok: false, batchId: null, released: [], withdrawn: [], refused: [], error: 'At least one topic is required.' };
  }
  if (!(await actorIsAdmin(db, actorUid))) {
    return { ok: false, batchId: null, released: [], withdrawn: [], refused: [],
      error: 'Administrator access required.' };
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
  const statements: D1Statement[] = [];
  for (const gate of gates) {
    statements.push(db.prepare(`UPDATE topics SET release_digest=?, published_by=?, published_at=?
      WHERE id=? AND digest=?`).bind(gate.digest, actorUid, now, gate.topicId, gate.digest));
    statements.push(db.prepare(`INSERT INTO release_audit(
        id,batch_id,action,topic_id,digest,actor_uid,acted_at,note,details_json)
      VALUES(?,?,?,?,?,?,?,?,?)`).bind(
      crypto.randomUUID(),
      batchId,
      'release',
      gate.topicId,
      gate.digest,
      actorUid,
      now,
      null,
      JSON.stringify({ questionCount: gate.questionCount, approvedCount: gate.approvedCount }),
    ));
  }
  await db.batch(statements);
  return { ok: true, batchId, released: gates.map((gate) => gate.topicId), withdrawn: [], refused: [] };
}

/** Withdraw one or more released topics atomically, with an audit record. */
export async function withdrawTopics(
  db: D1Database,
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
    return { ok: false, batchId: null, released: [], withdrawn: [], refused: [],
      error: 'Administrator access required.' };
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
  const statements: D1Statement[] = [];
  for (const topic of topics) {
    statements.push(db.prepare(`UPDATE topics SET release_digest=NULL, published_by=NULL, published_at=NULL
      WHERE id=?`).bind(topic.id));
    statements.push(db.prepare(`INSERT INTO release_audit(
        id,batch_id,action,topic_id,digest,actor_uid,acted_at,note,details_json)
      VALUES(?,?,?,?,?,?,?,?,?)`).bind(
      crypto.randomUUID(),
      batchId,
      'withdraw',
      topic.id,
      topic.release_digest,
      actorUid,
      now,
      note.trim(),
      JSON.stringify({}),
    ));
    statements.push(db.prepare(`INSERT INTO review_events(id,topic_id,question_id,uid,action,details,at)
      VALUES(?,?,NULL,?,'withdraw',?,?)`).bind(
      crypto.randomUUID(),
      topic.id,
      actorUid,
      JSON.stringify({ note: note.trim(), source: 'batch_withdraw' }),
      now,
    ));
  }
  await db.batch(statements);
  return { ok: true, batchId, released: [], withdrawn: topics.map((topic) => topic.id), refused: [] };
}
