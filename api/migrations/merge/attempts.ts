import { assertCountMatch } from './checks';
import {
  LEGACY_GENERATED_ITEM_PREFIX,
  LEGACY_OUTCOMES,
  LEGACY_SESSION_PREFIX,
  LEGACY_SOURCE,
  MAX_BATCH_SIZE,
} from './constants';
import { MergeError } from './errors';
import type { SqlClient } from './sqlClient';

export interface LegacyAttemptRow {
  id: string;
  uid: string;
  curriculum_id: string;
  question_json: string;
  difficulty: string;
  answer_text: string | null;
  outcome: string;
  created_at: string;
}

export interface AttemptMergeReport {
  apply: boolean;
  legacyTotalBefore: number;
  alreadyCopiedBefore: number;
  toCopyBefore: number;
  copiedNow: number;
  copiedAfter: number;
  batches: number;
}

interface CountRow { total: number }

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

async function countLegacyAttempts(client: SqlClient): Promise<number> {
  const rows = await client.query<CountRow>(
    '/* merge:countLegacyAttempts */ SELECT COUNT(*) AS total FROM practice_attempts',
  );
  return toNumber(rows[0]?.total);
}

async function countCopiedAttempts(client: SqlClient): Promise<number> {
  const rows = await client.query<CountRow>(
    `/* merge:countCopiedAttempts */ SELECT COUNT(*) AS total FROM attempts
      WHERE legacy_practice_attempt_id IS NOT NULL`,
  );
  return toNumber(rows[0]?.total);
}

async function listUncopiedBatch(
  client: SqlClient,
  afterId: string,
  limit: number,
): Promise<LegacyAttemptRow[]> {
  return client.query<LegacyAttemptRow>(
    `/* merge:listUncopiedAttempts */ SELECT p.id, p.uid, p.curriculum_id, p.question_json,
        p.difficulty, p.answer_text, p.outcome, p.created_at
      FROM practice_attempts p
      WHERE p.id > ? AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.id = p.id)
      ORDER BY p.id LIMIT ?`,
    [afterId, limit],
  );
}

function assertLegacyRow(row: LegacyAttemptRow): void {
  if (!row.id || !row.uid || !row.curriculum_id || !row.question_json || !row.difficulty ||
      !row.created_at || !(LEGACY_OUTCOMES as readonly string[]).includes(row.outcome)) {
    // The message names no learner data.
    throw new MergeError('invalid_legacy_row', `Legacy attempt row is incomplete or has an unknown outcome: ${String(row.id)}.`);
  }
}

function legacySessionId(attemptId: string): string {
  return LEGACY_SESSION_PREFIX + attemptId;
}

/** Copies one legacy row into the merged tables. Returns 1 only when a new attempt row was written. */
async function copyRow(client: SqlClient, row: LegacyAttemptRow): Promise<number> {
  assertLegacyRow(row);
  const sessionId = legacySessionId(row.id);
  await client.run(
    `/* merge:runInsertLegacySession */ INSERT INTO sessions
      (id, learner_id, kind, objective_id, started_at, ended_at, legacy_source)
      VALUES (?, ?, 'practice', ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING`,
    [sessionId, row.uid, row.curriculum_id, row.created_at, row.created_at, LEGACY_SOURCE],
  );
  const correct = row.outcome === 'correct' ? 1 : 0;
  const response = row.answer_text ?? '';
  const generatedItemId = LEGACY_GENERATED_ITEM_PREFIX + row.id;
  return client.run(
    `/* merge:runInsertLegacyAttempt */ INSERT INTO attempts
      (id, session_id, learner_id, item_id, generated_item_id, response, correct, time_ms, hints_used,
       misconception_code, at, legacy_source, legacy_practice_attempt_id, legacy_question_json,
       legacy_difficulty, legacy_curriculum_id)
      VALUES (?, ?, ?, NULL, ?, ?, ?, 0, 0, NULL, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING`,
    [
      row.id,
      sessionId,
      row.uid,
      generatedItemId,
      response,
      correct,
      row.created_at,
      LEGACY_SOURCE,
      row.id,
      row.question_json,
      row.difficulty,
      row.curriculum_id,
    ],
  );
}

function assertBatchSize(batchSize: number): void {
  if (!Number.isSafeInteger(batchSize) || batchSize < 1 || batchSize > MAX_BATCH_SIZE) {
    throw new MergeError('invalid_input', `Batch size must be between 1 and ${MAX_BATCH_SIZE}.`);
  }
}

export async function runAttemptMerge(
  client: SqlClient,
  options: { apply: boolean; batchSize: number },
): Promise<AttemptMergeReport> {
  assertBatchSize(options.batchSize);
  const legacyTotalBefore = await countLegacyAttempts(client);
  const alreadyCopiedBefore = await countCopiedAttempts(client);
  const toCopyBefore = Math.max(0, legacyTotalBefore - alreadyCopiedBefore);

  let copiedNow = 0;
  let batches = 0;
  let cursor = '';
  while (toCopyBefore > 0) {
    const rows = await listUncopiedBatch(client, cursor, options.batchSize);
    if (rows.length === 0) break;
    batches += 1;
    for (const row of rows) {
      if (options.apply) {
        copiedNow += await copyRow(client, row);
      } else {
        assertLegacyRow(row);
        copiedNow += 1;
      }
    }
    cursor = rows[rows.length - 1]!.id;
  }

  if (!options.apply) {
    return {
      apply: false,
      legacyTotalBefore,
      alreadyCopiedBefore,
      toCopyBefore,
      copiedNow,
      // Dry run writes nothing, so nothing changed.
      copiedAfter: alreadyCopiedBefore,
      batches,
    };
  }

  const copiedAfter = await countCopiedAttempts(client);
  assertCountMatch('attempts', legacyTotalBefore, copiedAfter);
  return {
    apply: true,
    legacyTotalBefore,
    alreadyCopiedBefore,
    toCopyBefore,
    copiedNow,
    copiedAfter,
    batches,
  };
}
