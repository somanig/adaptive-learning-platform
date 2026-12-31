import type { Ctx } from './audit';
import { recordAudit } from './audit';
import { number, optionalText } from './db/database';
import { conflict, invalidInput, notFound } from './errors';
import { newId } from './ids';

export interface QueueItem {
  questionId: string;
  stem: string;
  answer: string;
  status: string;
  level: string;
  strand: string;
  objectiveId: string;
  objectiveTitle: string;
  signedOff: boolean;
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

function encodeCursor(createdAt: string, id: string): string {
  return `${createdAt}|${id}`;
}

function decodeCursor(cursor: string | null): { createdAt: string; id: string } | null {
  if (!cursor) return null;
  const [createdAt, id] = cursor.split('|');
  if (!createdAt || !id) return null;
  return { createdAt, id };
}

/** Keyset pagination so the queue stays stable while rows change underneath it. */
export function reviewQueue(ctx: Ctx, limit: number, cursor: string | null): Page<QueueItem> {
  const size = Math.min(50, Math.max(1, Math.floor(limit)));
  const after = decodeCursor(cursor);
  const rows = after
    ? ctx.db.all(
        `SELECT q.id, q.stem, q.answer, q.status, q.level, q.strand, q.objective_id, q.created_at,
                o.title AS objective_title, d.decision
           FROM questions q
           LEFT JOIN objectives o ON o.id = q.objective_id
           LEFT JOIN review_decisions d ON d.question_id = q.id
          WHERE q.source = 'bank' AND q.status IN ('draft', 'in_review')
            AND (q.created_at < ? OR (q.created_at = ? AND q.id < ?))
          ORDER BY q.created_at DESC, q.id DESC LIMIT ?`,
        [after.createdAt, after.createdAt, after.id, size + 1],
      )
    : ctx.db.all(
        `SELECT q.id, q.stem, q.answer, q.status, q.level, q.strand, q.objective_id, q.created_at,
                o.title AS objective_title, d.decision
           FROM questions q
           LEFT JOIN objectives o ON o.id = q.objective_id
           LEFT JOIN review_decisions d ON d.question_id = q.id
          WHERE q.source = 'bank' AND q.status IN ('draft', 'in_review')
          ORDER BY q.created_at DESC, q.id DESC LIMIT ?`,
        [size + 1],
      );

  const items = rows.slice(0, size).map((row) => ({
    questionId: String(row.id),
    stem: String(row.stem),
    answer: String(row.answer),
    status: String(row.status),
    level: String(row.level),
    strand: String(row.strand),
    objectiveId: String(row.objective_id),
    objectiveTitle: String(row.objective_title ?? ''),
    signedOff: optionalText(row.decision as string | null) !== null,
    createdAt: String(row.created_at),
  }));
  const last = items[items.length - 1];
  return {
    items,
    nextCursor: rows.length > size && last ? encodeCursor(last.createdAt, last.questionId) : null,
  };
}

export interface DecisionResult {
  questionId: string;
  decision: 'approved' | 'rejected';
  at: string;
}

/** One sign-off per question, carrying the reviewer, the decision and the time. */
export function signOff(
  ctx: Ctx,
  reviewerUserId: string,
  questionId: string,
  decision: 'approved' | 'rejected',
  note: string | null,
): DecisionResult {
  if (decision !== 'approved' && decision !== 'rejected') throw invalidInput('Unknown decision.');
  const question = ctx.db.get('SELECT id, source, status FROM questions WHERE id = ?', [questionId]);
  if (!question) throw notFound();
  if (String(question.source) !== 'bank') throw invalidInput('Generated questions are sampled, not signed off.');
  const existing = ctx.db.get('SELECT id FROM review_decisions WHERE question_id = ?', [questionId]);
  if (existing) throw conflict('This question already has its one sign-off.');
  if (String(question.status) === 'released') throw conflict('This question is already released.');

  const at = ctx.clock().toISOString();
  ctx.db.run(
    'INSERT INTO review_decisions (id, question_id, reviewer_user_id, decision, note, at) VALUES (?, ?, ?, ?, ?, ?)',
    [newId('rvd'), questionId, reviewerUserId, decision, note, at],
  );
  ctx.db.run('UPDATE questions SET status = ? WHERE id = ?', [
    decision === 'approved' ? 'approved' : 'withdrawn',
    questionId,
  ]);
  recordAudit(ctx, reviewerUserId, `question.${decision}`, questionId);
  return { questionId, decision, at };
}

export interface ReportItem {
  reportId: string;
  questionId: string;
  reason: string;
  at: string;
  status: string;
  stem: string;
  level: string;
  objectiveTitle: string;
}

/** Reviewer queue of reported questions. Carries no child data at all. */
export function reportedQuestions(ctx: Ctx, limit: number): ReportItem[] {
  const size = Math.min(100, Math.max(1, Math.floor(limit)));
  return ctx.db
    .all(
      `SELECT r.id, r.question_id, r.reason, r.at, r.status, q.stem, q.level, o.title AS objective_title
         FROM question_reports r
         LEFT JOIN questions q ON q.id = r.question_id
         LEFT JOIN objectives o ON o.id = q.objective_id
        ORDER BY r.at DESC LIMIT ?`,
      [size],
    )
    .map((row) => ({
      reportId: String(row.id),
      questionId: String(row.question_id),
      reason: String(row.reason),
      at: String(row.at),
      status: String(row.status),
      stem: String(row.stem ?? ''),
      level: String(row.level ?? ''),
      objectiveTitle: String(row.objective_title ?? ''),
    }));
}

export interface GeneratedSample {
  questionId: string;
  stem: string;
  answer: string;
  templateName: string | null;
  templateVersion: string | null;
  params: string;
  servedCount: number;
  createdAt: string;
}

/** Samples come only from logged generated items, with template and parameters. */
export function generatedSamples(ctx: Ctx, limit: number): GeneratedSample[] {
  const size = Math.min(50, Math.max(1, Math.floor(limit)));
  return ctx.db
    .all(
      `SELECT id, stem, answer, template_name, template_version, params_json, served_count, created_at
         FROM questions WHERE source = 'template'
        ORDER BY created_at DESC, id DESC LIMIT ?`,
      [size],
    )
    .map((row) => ({
      questionId: String(row.id),
      stem: String(row.stem),
      answer: String(row.answer),
      templateName: optionalText(row.template_name as string | null),
      templateVersion: optionalText(row.template_version as string | null),
      params: String(row.params_json ?? '{}'),
      servedCount: number(row.served_count),
      createdAt: String(row.created_at),
    }));
}

export interface ReleaseResult {
  objectiveId: string;
  releasedQuestions: number;
  at: string;
}

/**
 * Release gate: an objective is released only when every bank question in it has
 * exactly one reviewer sign-off and none is rejected.
 */
export function releaseObjective(ctx: Ctx, actorUserId: string, objectiveId: string): ReleaseResult {
  const objective = ctx.db.get('SELECT id, status FROM objectives WHERE id = ?', [objectiveId]);
  if (!objective) throw notFound();
  if (String(objective.status) === 'released') throw conflict('This objective is already released.');

  const rows = ctx.db.all(
    `SELECT q.id, q.status, d.decision FROM questions q
       LEFT JOIN review_decisions d ON d.question_id = q.id
      WHERE q.objective_id = ? AND q.source = 'bank'`,
    [objectiveId],
  );
  if (rows.length === 0) throw conflict('There are no questions to release for this objective.');
  const unsigned = rows.filter((row) => optionalText(row.decision as string | null) === null).length;
  const rejected = rows.filter((row) => String(row.decision ?? '') === 'rejected').length;
  if (unsigned > 0) {
    throw conflict(`${unsigned} question(s) still need one reviewer sign-off before release.`);
  }
  if (rejected > 0) {
    throw conflict(`${rejected} question(s) were rejected. Fix or withdraw them before release.`);
  }

  const at = ctx.clock().toISOString();
  ctx.db.run(
    "INSERT INTO releases (id, target_type, target_id, actor_user_id, status, at) VALUES (?, 'objective', ?, ?, 'released', ?)",
    [newId('rel'), objectiveId, actorUserId, at],
  );
  ctx.db.run("UPDATE questions SET status = 'released' WHERE objective_id = ? AND source = 'bank'", [
    objectiveId,
  ]);
  ctx.db.run("UPDATE objectives SET status = 'released' WHERE id = ?", [objectiveId]);
  ctx.db.run("UPDATE topics SET status = 'released' WHERE id = (SELECT topic_id FROM objectives WHERE id = ?)", [
    objectiveId,
  ]);
  recordAudit(ctx, actorUserId, 'objective.released', objectiveId);
  return { objectiveId, releasedQuestions: rows.length, at };
}

/** Withdrawal is a separate record; nothing released stays visible. */
export function withdrawObjective(ctx: Ctx, actorUserId: string, objectiveId: string): ReleaseResult {
  const objective = ctx.db.get('SELECT id, status FROM objectives WHERE id = ?', [objectiveId]);
  if (!objective) throw notFound();
  if (String(objective.status) !== 'released') throw conflict('This objective is not released.');
  const at = ctx.clock().toISOString();
  ctx.db.run(
    "INSERT INTO releases (id, target_type, target_id, actor_user_id, status, at) VALUES (?, 'objective', ?, ?, 'withdrawn', ?)",
    [newId('rel'), objectiveId, actorUserId, at],
  );
  ctx.db.run("UPDATE questions SET status = 'withdrawn' WHERE objective_id = ? AND source = 'bank'", [
    objectiveId,
  ]);
  ctx.db.run("UPDATE objectives SET status = 'withdrawn' WHERE id = ?", [objectiveId]);
  recordAudit(ctx, actorUserId, 'objective.withdrawn', objectiveId);
  return { objectiveId, releasedQuestions: 0, at };
}

export interface ReleaseRow {
  id: string;
  targetType: string;
  targetId: string;
  actorUserId: string;
  status: string;
  at: string;
}

export function releaseHistory(ctx: Ctx, limit: number): ReleaseRow[] {
  return ctx.db
    .all(
      'SELECT id, target_type, target_id, actor_user_id, status, at FROM releases ORDER BY at DESC, id DESC LIMIT ?',
      [Math.min(100, Math.max(1, limit))],
    )
    .map((row) => ({
      id: String(row.id),
      targetType: String(row.target_type),
      targetId: String(row.target_id),
      actorUserId: String(row.actor_user_id),
      status: String(row.status),
      at: String(row.at),
    }));
}
