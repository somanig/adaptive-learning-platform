import type { LearningState, ObjectiveProgressRecord } from '../../content/types/domain';
import type {
  AttemptEvidence,
  AttemptsReader,
  ItemSource,
  MasteryRecord,
  MasteryStore,
  SessionKind,
} from '../../learning/ports';
import type { SqlClient, SqlRow } from '../sqlClient';
import { readBooleanFlag, readInteger, readNullableText, readText } from './rows';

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

const MASTERY_COLUMNS =
  'learner_id, objective_id, state, evidence_count, last_seen, next_review_at, strength, progress_json';

function readLearningState(row: SqlRow): LearningState {
  const value = readText(row, 'state');
  const state = LEARNING_STATES.find((candidate) => candidate === value);
  if (!state) throw new Error('Unexpected learning state.');
  return state;
}

function readSessionKind(row: SqlRow): SessionKind {
  const value = readText(row, 'kind');
  if (value === 'practice' || value === 'check' || value === 'diagnostic') return value;
  throw new Error('Unexpected session kind.');
}

function readItemSource(row: SqlRow): ItemSource {
  return readNullableText(row, 'generated_item_id') ? 'generated' : 'bank';
}

function readStrength(row: SqlRow): number {
  const value = row['strength'];
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value);
  }
  throw new Error('Expected a number in strength.');
}

function parseProgress(raw: string): ObjectiveProgressRecord {
  try {
    return JSON.parse(raw) as ObjectiveProgressRecord;
  } catch {
    throw new Error('Stored mastery progress JSON is invalid.');
  }
}

function mapMastery(row: SqlRow): MasteryRecord {
  return {
    learnerId: readText(row, 'learner_id'),
    objectiveId: readText(row, 'objective_id'),
    state: readLearningState(row),
    evidenceCount: readInteger(row, 'evidence_count'),
    lastSeen: readText(row, 'last_seen'),
    nextReviewAt: readNullableText(row, 'next_review_at'),
    strength: readStrength(row),
    progress: parseProgress(readText(row, 'progress_json')),
  };
}

function mapAttemptEvidence(row: SqlRow): AttemptEvidence {
  return {
    attemptId: readText(row, 'id'),
    learnerId: readText(row, 'learner_id'),
    objectiveId: readText(row, 'objective_id'),
    sessionKind: readSessionKind(row),
    itemSource: readItemSource(row),
    itemReleased: readBooleanFlag(row, 'item_released'),
    correct: readInteger(row, 'correct') === 1,
    hintsUsed: readInteger(row, 'hints_used'),
    misconceptionCode: readNullableText(row, 'misconception_code') ?? undefined,
    at: readText(row, 'at'),
  };
}

// Turso AttemptsReader over the practice attempts and sessions tables.
// The released flag comes from the content items status and fails closed:
// a missing item reads as not released, so it cannot confirm mastery.
export class TursoAttemptsReader implements AttemptsReader {
  public constructor(private readonly sql: SqlClient) {}

  public async listRecentAttempts(
    learnerId: string,
    options?: { limit?: number },
  ): Promise<AttemptEvidence[]> {
    const limit = Math.max(0, Math.trunc(options?.limit ?? 20));
    if (limit === 0) return [];
    const result = await this.sql.query(
      `SELECT a.id, a.learner_id, a.generated_item_id, a.correct, a.hints_used,
              a.misconception_code, a.at, s.kind, s.objective_id,
              CASE WHEN i.status = 'released' THEN 1 ELSE 0 END AS item_released
       FROM attempts a
       JOIN sessions s ON s.id = a.session_id
       LEFT JOIN items i ON i.id = a.item_id
       WHERE a.learner_id = ?
       ORDER BY a.at DESC, a.id ASC
       LIMIT ?`,
      [learnerId, limit],
    );
    return result.rows.map(mapAttemptEvidence);
  }
}

// Turso MasteryStore over api/learning/migrations/0001_learning.sql.
// The learning engine is the only writer of mastery rows.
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
       ON CONFLICT(learner_id, objective_id) DO UPDATE SET state = excluded.state,
         evidence_count = excluded.evidence_count, last_seen = excluded.last_seen,
         next_review_at = excluded.next_review_at, strength = excluded.strength,
         progress_json = excluded.progress_json`,
      [
        record.learnerId,
        record.objectiveId,
        record.state,
        record.evidenceCount,
        record.lastSeen,
        record.nextReviewAt,
        record.strength,
        JSON.stringify(record.progress),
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
      'SELECT attempt_id FROM mastery_applied_attempts WHERE learner_id = ? AND attempt_id = ? LIMIT 1',
      [learnerId, attemptId],
    );
    return result.rows.length > 0;
  }

  public async markAttemptProcessed(learnerId: string, attemptId: string): Promise<void> {
    await this.sql.execute(
      `INSERT INTO mastery_applied_attempts (learner_id, attempt_id, applied_at) VALUES (?, ?, ?)
       ON CONFLICT(learner_id, attempt_id) DO NOTHING`,
      [learnerId, attemptId, new Date().toISOString()],
    );
  }
}
