import { DEFAULT_ADAPTIVE_CONFIG } from '../../api/learning/config';
import { studentFacingStateLabel } from '../../api/learning/labels';
import { applyRevisitDecay, isRevisitDue, masteryStrength } from '../../api/learning/masteryModel';
import type { MasteryRecord } from '../../api/learning/ports';
import { createEmptyProgress } from '../../api/learning/progress';
import { applyAttemptToProgress, canConfirmMastery, createMasteryRecord } from '../../api/learning/rules';
import type { ObjectiveProgressRecord } from '../../api/content/types/domain';
import type { Ctx } from './audit';
import { number, optionalText } from './db/database';
import { newId } from './ids';

export interface AttemptInput {
  attemptId: string;
  studentId: string;
  objectiveId: string;
  level: string;
  sessionKind: 'practice' | 'check';
  itemSource: 'bank' | 'generated';
  itemReleased: boolean;
  correct: boolean;
  hintsUsed: number;
  difficulty: number;
  at: string;
}

export interface MasteryOutcome {
  state: string;
  label: string;
  nextReviewAt: string | null;
  strength: number;
  confirmed: boolean;
  alreadyCounted: boolean;
}

function emptyProgress(objectiveId: string, at: string): ObjectiveProgressRecord {
  return createEmptyProgress(objectiveId, at);
}

function parseProgress(json: string, objectiveId: string, at: string): ObjectiveProgressRecord {
  try {
    const parsed = JSON.parse(json) as ObjectiveProgressRecord;
    if (parsed && typeof parsed === 'object' && parsed.objectiveId === objectiveId) return parsed;
  } catch {
    // A corrupt record is replaced by an empty one; the attempt is still counted.
  }
  return emptyProgress(objectiveId, at);
}

interface StoredMastery {
  id: string;
  record: MasteryRecord;
  level: string;
}

function loadMastery(ctx: Ctx, studentId: string, objectiveId: string): StoredMastery | null {
  const row = ctx.db.get(
    'SELECT id, state, evidence_count, last_seen, next_review_at, updated_at, level, progress_json FROM mastery WHERE student_id = ? AND objective_id = ?',
    [studentId, objectiveId],
  );
  if (!row) return null;
  const at = String(row.updated_at);
  const progress = parseProgress(String(row.progress_json), objectiveId, at);
  return {
    id: String(row.id),
    level: String(row.level),
    record: {
      learnerId: studentId,
      objectiveId,
      state: String(row.state) as MasteryRecord['state'],
      evidenceCount: number(row.evidence_count),
      lastSeen: String(row.last_seen),
      nextReviewAt: optionalText(row.next_review_at),
      strength: masteryStrength(progress),
      progress,
    },
  };
}

/**
 * The one place mastery is written. Rules come from api/learning: generated
 * practice moves a learner towards mastery only, and a released bank check is
 * the only thing that can confirm it.
 */
export function recordMasteryForAttempt(ctx: Ctx, input: AttemptInput): MasteryOutcome {
  const processed = ctx.db.get(
    'SELECT attempt_id FROM processed_attempts WHERE student_id = ? AND attempt_id = ?',
    [input.studentId, input.attemptId],
  );
  const existing = loadMastery(ctx, input.studentId, input.objectiveId);
  if (processed && existing) {
    return {
      state: existing.record.state,
      label: studentFacingStateLabel(existing.record.state),
      nextReviewAt: existing.record.nextReviewAt,
      strength: existing.record.strength,
      confirmed: existing.record.state === 'demonstrated_independently',
      alreadyCounted: true,
    };
  }

  const progress = applyAttemptToProgress(
    existing?.record.progress,
    {
      attemptId: input.attemptId,
      learnerId: input.studentId,
      objectiveId: input.objectiveId,
      sessionKind: input.sessionKind,
      itemSource: input.itemSource,
      itemReleased: input.itemReleased,
      correct: input.correct,
      hintsUsed: input.hintsUsed,
      difficulty: input.difficulty,
      at: input.at,
    },
    DEFAULT_ADAPTIVE_CONFIG,
    input.at,
  );
  const record = createMasteryRecord(input.studentId, input.objectiveId, progress);
  const at = input.at;
  if (existing) {
    ctx.db.run(
      `UPDATE mastery SET state = ?, evidence_count = ?, last_seen = ?, next_review_at = ?, updated_at = ?, progress_json = ? WHERE id = ?`,
      [
        record.state,
        record.evidenceCount,
        record.lastSeen,
        record.nextReviewAt,
        at,
        JSON.stringify(record.progress),
        existing.id,
      ],
    );
  } else {
    ctx.db.run(
      `INSERT INTO mastery (id, student_id, objective_id, level, state, evidence_count, last_seen, next_review_at, updated_at, progress_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newId('mas'),
        input.studentId,
        input.objectiveId,
        input.level,
        record.state,
        record.evidenceCount,
        record.lastSeen,
        record.nextReviewAt,
        at,
        JSON.stringify(record.progress),
      ],
    );
  }
  ctx.db.run(
    'INSERT OR IGNORE INTO processed_attempts (student_id, attempt_id, processed_at) VALUES (?, ?, ?)',
    [input.studentId, input.attemptId, at],
  );

  return {
    state: record.state,
    label: studentFacingStateLabel(record.state),
    nextReviewAt: record.nextReviewAt,
    strength: record.strength,
    confirmed: canConfirmMastery({
      attemptId: input.attemptId,
      learnerId: input.studentId,
      objectiveId: input.objectiveId,
      sessionKind: input.sessionKind,
      itemSource: input.itemSource,
      itemReleased: input.itemReleased,
      correct: input.correct,
      hintsUsed: input.hintsUsed,
      at: input.at,
    }),
    alreadyCounted: false,
  };
}

export interface MasteryPeek {
  state: string;
  label: string;
  nextReviewAt: string | null;
  confirmed: boolean;
}

/** Read-only: never writes mastery, used when replaying a saved attempt. */
export function peekMastery(
  ctx: Ctx,
  studentId: string,
  objectiveId: string,
): MasteryPeek | null {
  const stored = loadMastery(ctx, studentId, objectiveId);
  if (!stored) return null;
  const decayed = applyRevisitDecay(stored.record, ctx.clock().toISOString());
  return {
    state: decayed.state,
    label: studentFacingStateLabel(decayed.state),
    nextReviewAt: decayed.nextReviewAt,
    confirmed: decayed.state === 'demonstrated_independently',
  };
}

export interface ProgressItem {
  objectiveId: string;
  title: string;
  level: string;
  state: string;
  label: string;
  evidenceCount: number;
  nextReviewAt: string | null;
  revisitDue: boolean;
}

export function progressForStudent(ctx: Ctx, studentId: string): ProgressItem[] {
  const nowIso = ctx.clock().toISOString();
  const rows = ctx.db.all(
    `SELECT m.objective_id, m.level, m.state, m.evidence_count, m.last_seen, m.next_review_at, m.updated_at, m.progress_json, o.title
       FROM mastery m LEFT JOIN objectives o ON o.id = m.objective_id
      WHERE m.student_id = ? ORDER BY o.level, o.code`,
    [studentId],
  );
  return rows.map((row) => {
    const objectiveId = String(row.objective_id);
    const progress = parseProgress(String(row.progress_json), objectiveId, String(row.updated_at));
    const record: MasteryRecord = {
      learnerId: studentId,
      objectiveId,
      state: String(row.state) as MasteryRecord['state'],
      evidenceCount: number(row.evidence_count),
      lastSeen: String(row.last_seen),
      nextReviewAt: optionalText(row.next_review_at),
      strength: masteryStrength(progress),
      progress,
    };
    const decayed = applyRevisitDecay(record, nowIso);
    return {
      objectiveId,
      title: String(row.title ?? 'This topic'),
      level: String(row.level),
      state: decayed.state,
      label: studentFacingStateLabel(decayed.state),
      evidenceCount: decayed.evidenceCount,
      nextReviewAt: decayed.nextReviewAt,
      revisitDue: isRevisitDue(decayed, nowIso),
    };
  });
}
