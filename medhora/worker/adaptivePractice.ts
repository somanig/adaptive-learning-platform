import type { Client } from '@libsql/client/web';
import type { LearningState } from '../../api/content/types/domain';
import { chooseNextObjective, type AdaptivePick, type ObjectiveEvidence } from './adaptiveNext';

// Reads the student's own evidence from the database and asks the rules what to
// practise next. Level and pathway come from the caller's saved profile.

export type AdaptiveOutcome =
  | { kind: 'chosen'; pick: AdaptivePick; topic: string; notes: string | null }
  | { kind: 'no-curriculum' };

const LEARNING_STATES: readonly LearningState[] = [
  'not_assessed',
  'evidence_gathering',
  'in_progress',
  'developing_with_support',
  'approaching_independent',
  'demonstrated_independently',
  'retention_check_due',
];

export function learningState(value: unknown): LearningState | null {
  return typeof value === 'string' && (LEARNING_STATES as readonly string[]).includes(value)
    ? (value as LearningState)
    : null;
}

export async function chooseAdaptiveNext(
  db: Client,
  uid: string,
  level: number,
  pathway: string,
  nowIso: string,
): Promise<AdaptiveOutcome> {
  const [curriculum, attempts, mastery] = await Promise.all([
    db.execute({
      sql: `SELECT id, subject, topic, objective_code, objective_text, notes
            FROM curriculum
            WHERE level = ? AND pathway = ? AND is_active = 1
            ORDER BY content_strand, topic, objective_code`,
      args: [level, pathway],
    }),
    db.execute({
      sql: `SELECT curriculum_id,
                   COUNT(*) AS attempts,
                   SUM(CASE WHEN outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
                   MAX(created_at) AS last_attempt_at
            FROM practice_attempts
            WHERE uid = ?
            GROUP BY curriculum_id`,
      args: [uid],
    }),
    db.execute({
      sql: 'SELECT objective_id, state, next_review_at FROM mastery WHERE learner_id = ?',
      args: [uid],
    }),
  ]);

  if (curriculum.rows.length === 0) return { kind: 'no-curriculum' };

  const attemptByCurriculum = new Map(attempts.rows.map((row) => [String(row.curriculum_id), row]));
  const masteryByObjective = new Map(mastery.rows.map((row) => [String(row.objective_id), row]));

  const evidence: ObjectiveEvidence[] = curriculum.rows.map((row) => {
    const id = String(row.id);
    const attemptRow = attemptByCurriculum.get(id);
    const masteryRow = masteryByObjective.get(id);
    return {
      curriculumId: id,
      subject: String(row.subject),
      topic: String(row.topic),
      code: String(row.objective_code),
      title: String(row.objective_text),
      attempts: attemptRow ? Number(attemptRow.attempts) : 0,
      correct: attemptRow ? Number(attemptRow.correct ?? 0) : 0,
      lastAttemptAt: attemptRow && attemptRow.last_attempt_at !== null ? String(attemptRow.last_attempt_at) : null,
      masteryState: masteryRow ? learningState(masteryRow.state) : null,
      nextReviewAt: masteryRow && masteryRow.next_review_at !== null ? String(masteryRow.next_review_at) : null,
    };
  });

  const pick = chooseNextObjective(evidence, nowIso);
  if (!pick) return { kind: 'no-curriculum' };

  const chosenRow = curriculum.rows.find((row) => String(row.id) === pick.curriculumId);
  return {
    kind: 'chosen',
    pick,
    topic: String(chosenRow?.topic ?? pick.topic),
    notes: chosenRow && chosenRow.notes !== null ? String(chosenRow.notes) : null,
  };
}
