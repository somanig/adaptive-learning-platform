import type {
  AttemptOutcome,
  MisconceptionEvent,
  PracticeAttempt,
  PracticeSession,
  PracticeStore,
  SessionKind,
} from '../../practice/ports';
import type { SqlClient, SqlRow } from '../sqlClient';
import { readInteger, readNullableText, readText } from './rows';

const SESSION_COLUMNS = 'id, learner_id, kind, objective_id, started_at, ended_at';
const ATTEMPT_COLUMNS =
  'id, session_id, learner_id, item_id, generated_item_id, response, correct, time_ms, hints_used, misconception_code, at';
const MISCONCEPTION_COLUMNS = 'id, learner_id, objective_id, code, attempt_id, at';

function readSessionKind(row: SqlRow): SessionKind {
  const value = readText(row, 'kind');
  if (value === 'practice' || value === 'check' || value === 'diagnostic') return value;
  throw new Error('Unexpected session kind.');
}

function readOutcome(row: SqlRow, correct: boolean): AttemptOutcome {
  // The practice migration has no outcome column yet; fall back to the stored result.
  const value = row['outcome'];
  if (value === 'correct' || value === 'incorrect' || value === 'skipped') return value;
  return correct ? 'correct' : 'incorrect';
}

function mapSession(row: SqlRow): PracticeSession {
  return {
    id: readText(row, 'id'),
    learnerId: readText(row, 'learner_id'),
    kind: readSessionKind(row),
    objectiveId: readText(row, 'objective_id'),
    startedAt: readText(row, 'started_at'),
    endedAt: readNullableText(row, 'ended_at'),
  };
}

function mapAttempt(row: SqlRow): PracticeAttempt {
  const correct = readInteger(row, 'correct') === 1;
  return {
    id: readText(row, 'id'),
    sessionId: readText(row, 'session_id'),
    learnerId: readText(row, 'learner_id'),
    itemId: readNullableText(row, 'item_id'),
    generatedItemId: readNullableText(row, 'generated_item_id'),
    response: readText(row, 'response'),
    correct,
    outcome: readOutcome(row, correct),
    timeMs: readInteger(row, 'time_ms'),
    hintsUsed: readInteger(row, 'hints_used'),
    misconceptionCode: readNullableText(row, 'misconception_code'),
    at: readText(row, 'at'),
  };
}

function mapMisconception(row: SqlRow): MisconceptionEvent {
  return {
    id: readText(row, 'id'),
    learnerId: readText(row, 'learner_id'),
    objectiveId: readText(row, 'objective_id'),
    code: readText(row, 'code'),
    attemptId: readText(row, 'attempt_id'),
    at: readText(row, 'at'),
  };
}

// Turso implementation of PracticeStore over api/practice/migrations/0001_practice.sql.
// Mastery is not read or written here; it belongs to the learning engine.
export class TursoPracticeStore implements PracticeStore {
  public constructor(private readonly sql: SqlClient) {}

  public async createSession(session: PracticeSession): Promise<void> {
    await this.sql.execute(
      `INSERT INTO sessions (id, learner_id, kind, objective_id, started_at, ended_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [session.id, session.learnerId, session.kind, session.objectiveId, session.startedAt, session.endedAt],
    );
  }

  public async getSession(sessionId: string): Promise<PracticeSession | null> {
    const result = await this.sql.query(
      `SELECT ${SESSION_COLUMNS} FROM sessions WHERE id = ?`,
      [sessionId],
    );
    const row = result.rows[0];
    return row ? mapSession(row) : null;
  }

  public async finishSession(sessionId: string, endedAt: string): Promise<PracticeSession | null> {
    // The WHERE guard keeps the first end time when a session is finished twice.
    await this.sql.execute(
      'UPDATE sessions SET ended_at = ? WHERE id = ? AND ended_at IS NULL',
      [endedAt, sessionId],
    );
    return this.getSession(sessionId);
  }

  public async listSessionsByLearner(learnerId: string): Promise<PracticeSession[]> {
    const result = await this.sql.query(
      `SELECT ${SESSION_COLUMNS} FROM sessions WHERE learner_id = ? ORDER BY started_at ASC, id ASC`,
      [learnerId],
    );
    return result.rows.map(mapSession);
  }

  public async getAttempt(attemptId: string): Promise<PracticeAttempt | null> {
    const result = await this.sql.query(
      `SELECT ${ATTEMPT_COLUMNS} FROM attempts WHERE id = ?`,
      [attemptId],
    );
    const row = result.rows[0];
    return row ? mapAttempt(row) : null;
  }

  public async createAttemptIfAbsent(attempt: PracticeAttempt): Promise<boolean> {
    const result = await this.sql.execute(
      `INSERT INTO attempts (id, session_id, learner_id, item_id, generated_item_id, response, correct, time_ms, hints_used, misconception_code, at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO NOTHING`,
      [
        attempt.id,
        attempt.sessionId,
        attempt.learnerId,
        attempt.itemId,
        attempt.generatedItemId,
        attempt.response,
        attempt.correct ? 1 : 0,
        attempt.timeMs,
        attempt.hintsUsed,
        attempt.misconceptionCode,
        attempt.at,
      ],
    );
    return result.rowsAffected > 0;
  }

  public async listAttemptsByLearner(learnerId: string): Promise<PracticeAttempt[]> {
    const result = await this.sql.query(
      `SELECT ${ATTEMPT_COLUMNS} FROM attempts WHERE learner_id = ? ORDER BY at ASC, id ASC`,
      [learnerId],
    );
    return result.rows.map(mapAttempt);
  }

  public async saveMisconceptionEvent(event: MisconceptionEvent): Promise<void> {
    await this.sql.execute(
      `INSERT INTO misconception_events (id, learner_id, objective_id, code, attempt_id, at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT DO NOTHING`,
      [event.id, event.learnerId, event.objectiveId, event.code, event.attemptId, event.at],
    );
  }

  public async listMisconceptionEventsByLearner(learnerId: string): Promise<MisconceptionEvent[]> {
    const result = await this.sql.query(
      `SELECT ${MISCONCEPTION_COLUMNS} FROM misconception_events WHERE learner_id = ? ORDER BY at ASC, id ASC`,
      [learnerId],
    );
    return result.rows.map(mapMisconception);
  }
}
