import type { Client } from '@libsql/client/web';
import type { LearningState } from '../../api/content/types/domain';
import { studentFacingStateLabel } from '../../api/learning/labels';
import { isRevisitDue } from '../../api/learning/masteryModel';

// Student progress for GET /api/me/progress. The mastery label and the review
// prompt come from the learning engine on the unified API tree, so the student
// screen never invents a level of mastery or a review date of its own.

export type ProgressObjective = {
  objectiveId: string;
  code: string | null;
  title: string;
  topic: string;
  attempts: number;
  correct: number;
  mastery: string | null;
  revisitDue: boolean;
  nextReviewAt: string | null;
};

export type ProgressRevisit = {
  objectiveId: string;
  title: string;
  nextReviewAt: string;
};

export type StudentProgress = {
  objectives: ProgressObjective[];
  revisitPrompts: ProgressRevisit[];
};

const LEARNING_STATES: readonly LearningState[] = [
  'not_assessed',
  'evidence_gathering',
  'in_progress',
  'developing_with_support',
  'approaching_independent',
  'demonstrated_independently',
  'retention_check_due',
  'refresh_needed',
];

function learningState(value: unknown): LearningState | null {
  const state = String(value ?? '');
  return (LEARNING_STATES as readonly string[]).includes(state) ? state as LearningState : null;
}

function text(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

function count(value: unknown): number {
  const number = Number(value ?? 0);
  return Number.isFinite(number) && number > 0 ? Math.trunc(number) : 0;
}

type Merged = ProgressObjective;

const ATTEMPTS_SQL = `SELECT c.id AS objective_id, c.objective_code, c.objective_text, c.topic,
         COUNT(a.id) AS attempts,
         SUM(CASE WHEN a.outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
         MAX(a.created_at) AS last_at
  FROM practice_attempts a
  JOIN curriculum c ON c.id = a.curriculum_id
  WHERE a.uid = ?
  GROUP BY c.id, c.objective_code, c.objective_text, c.topic`;

const MASTERY_SQL = `SELECT m.objective_id, m.state, m.next_review_at,
         c.objective_code, c.objective_text, c.topic
  FROM mastery m
  LEFT JOIN curriculum c ON c.id = m.objective_id
  WHERE m.learner_id = ?`;

export async function getStudentProgress(
  db: Client,
  uid: string,
  nowIso: string,
): Promise<StudentProgress> {
  const rows = new Map<string, Merged & { lastAt: string }>();

  const attempts = await db.execute({ sql: ATTEMPTS_SQL, args: [uid] });
  for (const row of attempts.rows) {
    const objectiveId = String(row.objective_id);
    rows.set(objectiveId, {
      objectiveId,
      code: text(row.objective_code),
      title: String(row.objective_text ?? objectiveId),
      topic: String(row.topic ?? ''),
      attempts: count(row.attempts),
      correct: count(row.correct),
      mastery: null,
      revisitDue: false,
      nextReviewAt: null,
      lastAt: String(row.last_at ?? ''),
    });
  }

  // The mastery table arrives with medhora/migrations/0011_mastery.sql. Until
  // that migration runs on a database the read falls back to saved practice.
  let masteryRows: readonly Record<string, unknown>[] = [];
  try {
    masteryRows = (await db.execute({ sql: MASTERY_SQL, args: [uid] })).rows;
  } catch {
    masteryRows = [];
  }

  for (const row of masteryRows) {
    const objectiveId = String(row.objective_id);
    const state = learningState(row.state);
    const nextReviewAt = text(row.next_review_at);
    const existing = rows.get(objectiveId);
    const base: Merged & { lastAt: string } = existing ?? {
      objectiveId,
      code: text(row.objective_code),
      title: String(row.objective_text ?? objectiveId),
      topic: String(row.topic ?? ''),
      attempts: 0,
      correct: 0,
      mastery: null,
      revisitDue: false,
      nextReviewAt: null,
      lastAt: '',
    };
    rows.set(objectiveId, {
      ...base,
      mastery: state ? studentFacingStateLabel(state) : null,
      nextReviewAt,
      revisitDue: state ? isRevisitDue({ state, nextReviewAt }, nowIso) : false,
    });
  }

  const objectives = [...rows.values()]
    .sort((left, right) => Number(right.revisitDue) - Number(left.revisitDue)
      || right.attempts - left.attempts
      || left.title.localeCompare(right.title))
    .map(({ lastAt: _lastAt, ...objective }) => objective);

  const revisitPrompts = objectives.flatMap((objective) => (
    objective.revisitDue && objective.nextReviewAt
      ? [{ objectiveId: objective.objectiveId, title: objective.title, nextReviewAt: objective.nextReviewAt }]
      : []
  ));

  return { objectives, revisitPrompts };
}
