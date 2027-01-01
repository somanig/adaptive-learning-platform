import type {
  LearnerIdentityRow,
  LearnerMasteryRecord,
  LearnerRecords,
  LearnerSession,
  MasteryAppliedAttemptRecord,
  MisconceptionEventRecord,
  PracticeAttemptRecord,
} from '../../guardian/ports';
import type { SqlClient, SqlRow } from '../sqlClient';
import { readBooleanFlag, readInteger, readNullableText, readNumber, readText } from './rows';

// Turso implementation of LearnerRecords. One port covers every store that keeps
// child data, so the guardian module can export and delete a child without
// reading another module's tables itself. Every query is scoped by learner_id (or
// by the identity row id) and every value is a bound parameter.
const SESSION_COLUMNS = 'id, learner_id, kind, objective_id, started_at, ended_at';
const ATTEMPT_COLUMNS =
  'id, learner_id, session_id, item_id, generated_item_id, response, correct, time_ms, hints_used, '
  + 'misconception_code, practice_method, at';
const MISCONCEPTION_COLUMNS = 'id, learner_id, objective_id, code, attempt_id, at';
const MASTERY_COLUMNS =
  'learner_id, objective_id, state, evidence_count, last_seen, next_review_at, strength, progress_json';
const LEDGER_COLUMNS = 'learner_id, attempt_id, applied_at';

function mapIdentityRow(row: SqlRow): LearnerIdentityRow {
  return {
    id: readText(row, 'id'),
    role: readText(row, 'role'),
    createdAt: readText(row, 'created_at'),
  };
}

function mapSession(row: SqlRow): LearnerSession {
  return {
    id: readText(row, 'id'),
    learnerId: readText(row, 'learner_id'),
    kind: readText(row, 'kind'),
    objectiveId: readText(row, 'objective_id'),
    startedAt: readText(row, 'started_at'),
    endedAt: readNullableText(row, 'ended_at'),
  };
}

function mapPracticeAttempt(row: SqlRow): PracticeAttemptRecord {
  return {
    id: readText(row, 'id'),
    learnerId: readText(row, 'learner_id'),
    sessionId: readText(row, 'session_id'),
    itemId: readNullableText(row, 'item_id'),
    generatedItemId: readNullableText(row, 'generated_item_id'),
    response: readText(row, 'response'),
    correct: readBooleanFlag(row, 'correct'),
    timeMs: readInteger(row, 'time_ms'),
    hintsUsed: readInteger(row, 'hints_used'),
    misconceptionCode: readNullableText(row, 'misconception_code'),
    practiceMethod: readNullableText(row, 'practice_method'),
    at: readText(row, 'at'),
  };
}

function mapMisconceptionEvent(row: SqlRow): MisconceptionEventRecord {
  return {
    id: readText(row, 'id'),
    learnerId: readText(row, 'learner_id'),
    objectiveId: readText(row, 'objective_id'),
    code: readText(row, 'code'),
    attemptId: readText(row, 'attempt_id'),
    at: readText(row, 'at'),
  };
}

function mapMastery(row: SqlRow): LearnerMasteryRecord {
  return {
    learnerId: readText(row, 'learner_id'),
    objectiveId: readText(row, 'objective_id'),
    state: readText(row, 'state'),
    evidenceCount: readInteger(row, 'evidence_count'),
    lastSeen: readText(row, 'last_seen'),
    nextReviewAt: readNullableText(row, 'next_review_at'),
    strength: readNumber(row, 'strength'),
    progressJson: readText(row, 'progress_json'),
  };
}

function mapLedgerRow(row: SqlRow): MasteryAppliedAttemptRecord {
  return {
    learnerId: readText(row, 'learner_id'),
    attemptId: readText(row, 'attempt_id'),
    appliedAt: readText(row, 'applied_at'),
  };
}

export class TursoLearnerRecords implements LearnerRecords {
  public constructor(private readonly sql: SqlClient) {}

  public async getIdentityRow(learnerId: string): Promise<LearnerIdentityRow | null> {
    const result = await this.sql.query(
      'SELECT id, role, created_at FROM profiles WHERE id = ?',
      [learnerId],
    );
    const row = result.rows[0];
    return row ? mapIdentityRow(row) : null;
  }

  public async listSessions(learnerId: string): Promise<LearnerSession[]> {
    const result = await this.sql.query(
      `SELECT ${SESSION_COLUMNS} FROM sessions WHERE learner_id = ? ORDER BY started_at ASC, id ASC`,
      [learnerId],
    );
    return result.rows.map(mapSession);
  }

  public async listPracticeAttempts(learnerId: string): Promise<PracticeAttemptRecord[]> {
    const result = await this.sql.query(
      `SELECT ${ATTEMPT_COLUMNS} FROM attempts WHERE learner_id = ? ORDER BY at ASC, id ASC`,
      [learnerId],
    );
    return result.rows.map(mapPracticeAttempt);
  }

  public async listMisconceptionEvents(learnerId: string): Promise<MisconceptionEventRecord[]> {
    const result = await this.sql.query(
      `SELECT ${MISCONCEPTION_COLUMNS} FROM misconception_events
       WHERE learner_id = ? ORDER BY at ASC, id ASC`,
      [learnerId],
    );
    return result.rows.map(mapMisconceptionEvent);
  }

  public async listMastery(learnerId: string): Promise<LearnerMasteryRecord[]> {
    const result = await this.sql.query(
      `SELECT ${MASTERY_COLUMNS} FROM mastery WHERE learner_id = ? ORDER BY objective_id ASC`,
      [learnerId],
    );
    return result.rows.map(mapMastery);
  }

  public async listMasteryAppliedAttempts(learnerId: string): Promise<MasteryAppliedAttemptRecord[]> {
    const result = await this.sql.query(
      `SELECT ${LEDGER_COLUMNS} FROM mastery_applied_attempts
       WHERE learner_id = ? ORDER BY applied_at ASC, attempt_id ASC`,
      [learnerId],
    );
    return result.rows.map(mapLedgerRow);
  }

  public async deleteIdentityRow(learnerId: string): Promise<number> {
    const result = await this.sql.execute('DELETE FROM profiles WHERE id = ?', [learnerId]);
    return result.rowsAffected;
  }

  public async deleteSessions(learnerId: string): Promise<number> {
    const result = await this.sql.execute('DELETE FROM sessions WHERE learner_id = ?', [learnerId]);
    return result.rowsAffected;
  }

  public async deletePracticeAttempts(learnerId: string): Promise<number> {
    const result = await this.sql.execute('DELETE FROM attempts WHERE learner_id = ?', [learnerId]);
    return result.rowsAffected;
  }

  public async deleteMisconceptionEvents(learnerId: string): Promise<number> {
    const result = await this.sql.execute(
      'DELETE FROM misconception_events WHERE learner_id = ?',
      [learnerId],
    );
    return result.rowsAffected;
  }

  public async deleteMastery(learnerId: string): Promise<number> {
    const result = await this.sql.execute('DELETE FROM mastery WHERE learner_id = ?', [learnerId]);
    return result.rowsAffected;
  }

  public async deleteMasteryAppliedAttempts(learnerId: string): Promise<number> {
    const result = await this.sql.execute(
      'DELETE FROM mastery_applied_attempts WHERE learner_id = ?',
      [learnerId],
    );
    return result.rowsAffected;
  }
}
