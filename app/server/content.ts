import type { Ctx } from './audit';
import { number, optionalText } from './db/database';
import { generationAllowed } from './flags';
import { newId } from './ids';
import { seededRandom, type QuestionTemplate } from './templates';
import { checkGeneratedQuestion } from './validation';

export type QuestionStatus =
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'released'
  | 'withdrawn'
  | 'generated';

export interface TopicRow {
  id: string;
  subject: string;
  level: string;
  strand: string;
  name: string;
  status: string;
}

export interface ObjectiveRow {
  id: string;
  topicId: string;
  code: string;
  title: string;
  level: string;
  strand: string;
  status: string;
}

export interface QuestionView {
  id: string;
  objectiveId: string;
  objectiveTitle: string;
  level: string;
  strand: string;
  stem: string;
  answer: string;
  distractors: string[];
  status: QuestionStatus;
  source: 'bank' | 'template';
  templateName: string | null;
  templateVersion: string | null;
  params: Record<string, number> | null;
  servedCount: number;
  createdAt: string;
}

function toQuestionView(row: Record<string, unknown>): QuestionView {
  const rawParams = optionalText(row.params_json as string | null);
  let params: Record<string, number> | null = null;
  if (rawParams) {
    try {
      params = JSON.parse(rawParams) as Record<string, number>;
    } catch {
      params = null;
    }
  }
  let distractors: string[] = [];
  try {
    distractors = JSON.parse(String(row.distractors_json ?? '[]')) as string[];
  } catch {
    distractors = [];
  }
  return {
    id: String(row.id),
    objectiveId: String(row.objective_id),
    objectiveTitle: String(row.objective_title ?? ''),
    level: String(row.level),
    strand: String(row.strand),
    stem: String(row.stem),
    answer: String(row.answer),
    distractors,
    status: String(row.status) as QuestionStatus,
    source: String(row.source) === 'template' ? 'template' : 'bank',
    templateName: optionalText(row.template_name as string | null),
    templateVersion: optionalText(row.template_version as string | null),
    params,
    servedCount: number(row.served_count as number),
    createdAt: String(row.created_at),
  };
}

const QUESTION_SELECT = `SELECT q.*, o.title AS objective_title
  FROM questions q LEFT JOIN objectives o ON o.id = q.objective_id`;

export function listTopics(ctx: Ctx): TopicRow[] {
  return ctx.db
    .all('SELECT id, subject, level, strand, name, status FROM topics ORDER BY level, name')
    .map((row) => ({
      id: String(row.id),
      subject: String(row.subject),
      level: String(row.level),
      strand: String(row.strand),
      name: String(row.name),
      status: String(row.status),
    }));
}

export function listObjectives(ctx: Ctx, level?: string): ObjectiveRow[] {
  const rows = level
    ? ctx.db.all(
        'SELECT id, topic_id, code, title, level, strand, status FROM objectives WHERE level = ? ORDER BY code',
        [level],
      )
    : ctx.db.all(
        'SELECT id, topic_id, code, title, level, strand, status FROM objectives ORDER BY level, code',
      );
  return rows.map((row) => ({
    id: String(row.id),
    topicId: String(row.topic_id),
    code: String(row.code),
    title: String(row.title),
    level: String(row.level),
    strand: String(row.strand),
    status: String(row.status),
  }));
}

export function objectiveById(ctx: Ctx, objectiveId: string): ObjectiveRow | null {
  const row = ctx.db.get(
    'SELECT id, topic_id, code, title, level, strand, status FROM objectives WHERE id = ?',
    [objectiveId],
  );
  if (!row) return null;
  return {
    id: String(row.id),
    topicId: String(row.topic_id),
    code: String(row.code),
    title: String(row.title),
    level: String(row.level),
    strand: String(row.strand),
    status: String(row.status),
  };
}

export function objectiveByCode(ctx: Ctx, code: string): ObjectiveRow | null {
  const row = ctx.db.get(
    'SELECT id, topic_id, code, title, level, strand, status FROM objectives WHERE code = ?',
    [code],
  );
  if (!row) return null;
  return {
    id: String(row.id),
    topicId: String(row.topic_id),
    code: String(row.code),
    title: String(row.title),
    level: String(row.level),
    strand: String(row.strand),
    status: String(row.status),
  };
}

export function questionById(ctx: Ctx, questionId: string): QuestionView | null {
  const row = ctx.db.get(`${QUESTION_SELECT} WHERE q.id = ?`, [questionId]);
  return row ? toQuestionView(row as Record<string, unknown>) : null;
}

export function questionsForObjective(ctx: Ctx, objectiveId: string): QuestionView[] {
  return ctx.db
    .all(`${QUESTION_SELECT} WHERE q.objective_id = ? ORDER BY q.created_at`, [objectiveId])
    .map((row) => toQuestionView(row as Record<string, unknown>));
}

interface ApprovedTemplate {
  template: QuestionTemplate;
  objectiveId: string;
}

function approvedTemplatesForLevel(ctx: Ctx, level: string, subject?: string): ApprovedTemplate[] {
  const rows = ctx.db.all(
    `SELECT t.name, t.objective_id FROM templates t
       JOIN objectives o ON o.id = t.objective_id
       JOIN topics tp ON tp.id = o.topic_id
      WHERE t.status = 'approved' AND o.level = ? AND (? IS NULL OR tp.subject = ?)
      ORDER BY t.name`,
    [level, subject ?? null, subject ?? null],
  );
  const result: ApprovedTemplate[] = [];
  for (const row of rows) {
    const name = String(row.name);
    const objectiveId = String(row.objective_id);
    const template = templateRegistry.find((candidate) => candidate.name === name);
    if (template && generationAllowed(ctx, objectiveId)) {
      result.push({ template, objectiveId });
    }
  }
  return result;
}

let templateRegistry: QuestionTemplate[] = [];

/** Wired once at start-up so content does not import the registry statically. */
export function registerTemplates(templates: readonly QuestionTemplate[]): void {
  templateRegistry = [...templates];
}

export interface GeneratedQuestion {
  question: QuestionView;
  objectiveId: string;
}

/**
 * Builds one practice question from an approved template, checks it, logs it and
 * serves it. Generated questions never confirm mastery.
 */
export function generatePracticeQuestion(
  ctx: Ctx,
  level: string,
  subject?: string,
): GeneratedQuestion | null {
  const candidates = approvedTemplatesForLevel(ctx, level, subject);
  if (candidates.length === 0) return null;
  const chosen = candidates[Math.floor(Math.random() * candidates.length)] as ApprovedTemplate;
  const seed = Math.floor(Math.random() * 2 ** 31);
  const built = chosen.template.build(seededRandom(seed));
  const check = checkGeneratedQuestion(built);
  if (!check.ok) return null;

  const objective = objectiveById(ctx, chosen.objectiveId);
  const id = newId('q');
  ctx.db.run(
    `INSERT INTO questions (id, topic_id, objective_id, level, strand, stem, answer, distractors_json,
      status, source, template_name, template_version, params_json, served_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'generated', 'template', ?, ?, ?, 1, ?)`,
    [
      id,
      objective?.topicId ?? null,
      chosen.objectiveId,
      chosen.template.level,
      chosen.template.strand,
      built.stem,
      built.answer,
      JSON.stringify(built.distractors),
      chosen.template.name,
      chosen.template.version,
      JSON.stringify({ ...built.params, seed, difficulty: built.difficulty }),
      ctx.clock().toISOString(),
    ],
  );
  const question = questionById(ctx, id);
  return question ? { question, objectiveId: chosen.objectiveId } : null;
}

/** Checks use released bank questions only, least-attempted first. */
export function pickCheckQuestion(
  ctx: Ctx,
  studentId: string,
  level: string,
  subject?: string,
): QuestionView | null {
  const rows = ctx.db.all(
    `${QUESTION_SELECT}
      WHERE q.level = ? AND q.status = 'released' AND q.source = 'bank'
        AND (? IS NULL OR q.topic_id IN (SELECT id FROM topics WHERE subject = ?))
      ORDER BY (
        SELECT COUNT(*) FROM attempts a WHERE a.question_id = q.id AND a.student_id = ?
      ) ASC, q.created_at ASC
      LIMIT 1`,
    [level, subject ?? null, subject ?? null, studentId],
  );
  const row = rows[0];
  return row ? toQuestionView(row as Record<string, unknown>) : null;
}

/** Any released question at this level, used for mixed review across subjects. */
export function pickMixedQuestion(ctx: Ctx, studentId: string, level: string): QuestionView | null {
  const row = ctx.db.get(
    `${QUESTION_SELECT}
      WHERE q.level = ? AND q.status = 'released' AND q.source = 'bank'
      ORDER BY (
        SELECT COUNT(*) FROM attempts a WHERE a.question_id = q.id AND a.student_id = ?
      ) ASC, q.created_at ASC
      LIMIT 1`,
    [level, studentId],
  );
  return row ? toQuestionView(row as Record<string, unknown>) : null;
}

/** Subject of the topic an objective belongs to, for the subject tab. */
export function subjectOfObjective(ctx: Ctx, objectiveId: string): string | null {
  const row = ctx.db.get(
    'SELECT t.subject FROM objectives o JOIN topics t ON t.id = o.topic_id WHERE o.id = ?',
    [objectiveId],
  );
  return row ? String(row.subject) : null;
}

export function countQuestionsByStatus(ctx: Ctx): Record<string, number> {
  const rows = ctx.db.all('SELECT status, COUNT(*) AS total FROM questions GROUP BY status');
  const counts: Record<string, number> = {};
  for (const row of rows) counts[String(row.status)] = number(row.total);
  return counts;
}

export function releasedBankForObjective(ctx: Ctx, objectiveId: string): QuestionView[] {
  return ctx.db
    .all(
      `${QUESTION_SELECT} WHERE q.objective_id = ? AND q.status = 'released' AND q.source = 'bank'`,
      [objectiveId],
    )
    .map((row) => toQuestionView(row as Record<string, unknown>));
}

export function isReleased(ctx: Ctx, objectiveId: string): boolean {
  const row = ctx.db.get(
    `SELECT status FROM releases WHERE target_type = 'objective' AND target_id = ?
      ORDER BY at DESC, id DESC LIMIT 1`,
    [objectiveId],
  );
  return row ? String(row.status) === 'released' : false;
}
