import type {
  AttemptEvidence,
  AttemptsReader,
  MasteryRecord,
  MasteryStore,
} from '../../learning/ports';
import type {
  LearningState,
  ObjectiveProgressRecord,
  PracticeMethod,
} from '../../content/types/domain';
import type { SqlClient, SqlRow } from '../sqlClient';
import { readInteger, readNullableText, readText } from './rows';

const ATTEMPT_SELECT = `
  SELECT a.id, a.learner_id, a.item_id, a.generated_item_id, a.correct, a.hints_used,
         a.misconception_code, a.at, a.practice_method,
         s.kind AS session_kind, s.objective_id AS objective_id,
         CASE WHEN a.item_id IS NOT NULL AND EXISTS (
           SELECT 1 FROM items i WHERE i.id = a.item_id AND i.status = 'released'
         ) THEN 1 ELSE 0 END AS item_released
  FROM attempts a
  LEFT JOIN sessions s ON s.id = a.session_id`;

const MASTERY_COLUMNS =
  'learner_id, objective_id, state, evidence_count, last_seen, next_review_at, strength, progress_json';

function readSessionKind(row: SqlRow): AttemptEvidence['sessionKind'] {
  const value = readText(row, 'session_kind');
  if (value === 'practice' || value === 'check' || value === 'diagnostic') return value;
  throw new Error('Unexpected session kind.');
}

function readPracticeMethod(row: SqlRow): PracticeMethod | null {
  const value = readNullableText(row, 'practice_method');
  const allowed: readonly PracticeMethod[] = [
    'visual', 'guided', 'independent', 'error-detective',
    'puzzle', 'real-world', 'two-ways', 'mastery',
  ];
  return value && (allowed as readonly string[]).includes(value) ? (value as PracticeMethod) : null;
}

function mapAttempt(row: SqlRow): AttemptEvidence {
  const itemId = readNullableText(row, 'item_id');
  const misconceptionCode = readNullableText(row, 'misconception_code');
  const practiceMethod = readPracticeMethod(row);
  const evidence: AttemptEvidence = {
    attemptId: readText(row, 'id'),
    learnerId: readText(row, 'learner_id'),
    objectiveId: readText(row, 'objective_id'),
    sessionKind: readSessionKind(row),
    itemSource: itemId !== null ? 'bank' : 'generated',
    itemReleased: readInteger(row, 'item_released') === 1,
    correct: readInteger(row, 'correct') === 1,
    hintsUsed: readInteger(row, 'hints_used'),
    at: readText(row, 'at'),
  };
  // Optional evidence fields that the practice tables do not store are omitted,
  // not filled with made-up values.
  if (misconceptionCode !== null) evidence.misconceptionCode = misconceptionCode;
  if (practiceMethod !== null) evidence.practiceMethod = practiceMethod;
  return evidence;
}

function mapMastery(row: SqlRow): MasteryRecord {
  const rawState = readText(row, 'state');
  const progress = JSON.parse(readText(row, 'progress_json')) as ObjectiveProgressRecord;
  const strength = row['strength'];
  if (typeof strength !== 'number') throw new Error('Expected a number in strength.');
  return {
    learnerId: readText(row, 'learner_id'),
    objectiveId: readText(row, 'objective_id'),
    state: rawState as LearningState,
    evidenceCount: readInteger(row, 'evidence_count'),
    lastSeen: readText(row, 'last_seen'),
    nextReviewAt: readNullableText(row, 'next_review_at'),
    strength,
    progress,
  };
}

// Turso implementation of AttemptsReader over the practice sessions and
// attempts tables. Bank release status comes from the content items table.
export class TursoAttemptsReader implements AttemptsReader {
  public constructor(private readonly sql: SqlClient) {}

  public async listRecentAttempts(
    learnerId: string,
    options?: { limit?: number },
  ): Promise<AttemptEvidence[]> {
    const limit = Math.max(0, Math.trunc(options?.limit ?? 20));
    if (limit === 0) return [];
    const result = await this.sql.query(
      `${ATTEMPT_SELECT} WHERE a.learner_id = ? ORDER BY a.at DESC, a.id ASC LIMIT ?`,
      [learnerId, limit],
    );
    return result.rows.map(mapAttempt);
  }
}

// Turso implementation of MasteryStore over api/learning/migrations/0001_learning.sql.
// This is the only adapter that writes the mastery table.
export class TursoMasteryStore implements MasteryStore {
  public constructor(private readonly sql: SqlClient) {}

  public async getMastery(learnerId: string, objectiveId: string): Promise<MasteryRecord | null> {
    const result = await this.sql.query(
      `SELECT ${MASTERY_COLUMNS} FROM mastery WHERE learner_id = ? AND objective_id = ?`,
      [learnerId, objectiveId],
    );
    const row = result.rows[0];
    return row ? mapMastery(row) : null;
  }

  public async saveMastery(record: MasteryRecord): Promise<void> {
    await this.sql.execute(
      `INSERT INTO mastery
         (learner_id, objective_id, state, evidence_count, last_seen, next_review_at, strength, progress_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(learner_id, objective_id) DO UPDATE SET
         state = excluded.state, evidence_count = excluded.evidence_count,
         last_seen = excluded.last_seen, next_review_at = excluded.next_review_at,
         strength = excluded.strength, progress_json = excluded.progress_json`,
      [
        record.learnerId, record.objectiveId, record.state, record.evidenceCount,
        record.lastSeen, record.nextReviewAt, record.strength, JSON.stringify(record.progress),
      ],
    );
  }

  public async listMasteryByLearner(learnerId: string): Promise<MasteryRecord[]> {
    const result = await this.sql.query(
      `SELECT ${MASTERY_COLUMNS} FROM mastery WHERE learner_id = ? ORDER BY objective_id ASC`,
      [learnerId],
    );
    return result.rows.map(mapMastery);
  }

  public async hasProcessedAttempt(learnerId: string, attemptId: string): Promise<boolean> {
    const result = await this.sql.query(
      'SELECT 1 AS found FROM mastery_applied_attempts WHERE learner_id = ? AND attempt_id = ? LIMIT 1',
      [learnerId, attemptId],
    );
    return result.rows.length > 0;
  }

  public async markAttemptProcessed(learnerId: string, attemptId: string): Promise<void> {
    await this.sql.execute(
      `INSERT INTO mastery_applied_attempts (learner_id, attempt_id, applied_at)
       VALUES (?, ?, ?)
       ON CONFLICT(learner_id, attempt_id) DO NOTHING`,
      [learnerId, attemptId, new Date().toISOString()],
    );
  }
}
