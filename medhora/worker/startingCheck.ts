import type { Client } from '@libsql/client/web';
import type { DifficultyBand } from '../../api/content/types/questionBank';
import { DEFAULT_ADAPTIVE_CONFIG } from '../../api/learning/config';
import type { AttemptEvidence, MasteryRecord } from '../../api/learning/ports';
import { inferTargetDifficultyBand } from '../../api/learning/questionSelection';
import { applyAttemptToProgress, createMasteryRecord } from '../../api/learning/rules';

// Starting check for a new student (TASK-057). The check asks a few questions
// from the child's own level, then the learning engine turns the answers into a
// starting difficulty band and practice method per objective. Nothing here
// invents a band or a mastery state of its own.

export const MAX_STARTING_CHECK_TASKS = 3;

export type StartingLevelBand = DifficultyBand;
export type StartingMethod = 'guided' | 'independent';

export type StartingCheckCandidate = {
  curriculumId: string;
  topic: string;
  objectiveCode: string | null;
  objectiveText: string;
  strand: string;
  subStrand: string | null;
  subject: string;
};

export type StartingCheckTask = StartingCheckCandidate & { attemptId: string };

export type StartingCheckAnswer = StartingCheckCandidate & {
  attemptId: string;
  correct: boolean;
  difficulty: string;
};

export type StartingCheckAim = {
  curriculumId: string;
  topic: string;
  objectiveText: string;
  band: StartingLevelBand;
  method: StartingMethod;
  sentence: string;
};

export type StartingCheckPlan = {
  aims: StartingCheckAim[];
  startHere: StartingCheckAim | null;
  mastery: MasteryRecord[];
};

const BAND_LEVEL: Record<string, number> = { easy: 2, medium: 5, hard: 8 };

export function bandPracticeMethod(band: StartingLevelBand): StartingMethod {
  return band === 'foundational' ? 'guided' : 'independent';
}

export function startingSentence(topic: string, band: StartingLevelBand): string {
  if (band === 'foundational') return `We will start ${topic} with a little help.`;
  if (band === 'stretch') return `You can start ${topic} with the harder questions.`;
  return `You can start ${topic} on your own.`;
}

// One question per topic, spread across strands so a short check covers more of
// the level. Input order is kept, so the same rows always give the same check.
export function pickStartingCheckRows<T extends { topic: string; strand: string }>(
  rows: readonly T[],
  max = MAX_STARTING_CHECK_TASKS,
): T[] {
  const seenTopics = new Set<string>();
  const queues = new Map<string, T[]>();
  for (const row of rows) {
    const topic = row.topic.trim();
    if (!topic || seenTopics.has(topic)) continue;
    seenTopics.add(topic);
    const queue = queues.get(row.strand);
    if (queue) queue.push(row);
    else queues.set(row.strand, [row]);
  }
  const picked: T[] = [];
  const strands = [...queues.keys()];
  while (picked.length < max) {
    let tookOne = false;
    for (const strand of strands) {
      const next = queues.get(strand)!.shift();
      if (!next) continue;
      picked.push(next);
      tookOne = true;
      if (picked.length >= max) break;
    }
    if (!tookOne) break;
  }
  return picked;
}

function answerEvidence(uid: string, answer: StartingCheckAnswer, nowIso: string): AttemptEvidence {
  return {
    attemptId: answer.attemptId,
    learnerId: uid,
    objectiveId: answer.curriculumId,
    sessionKind: 'practice',
    itemSource: 'generated',
    itemReleased: false,
    correct: answer.correct,
    hintsUsed: 0,
    difficulty: BAND_LEVEL[answer.difficulty] ?? 5,
    practiceMethod: answer.correct ? 'independent' : 'guided',
    at: nowIso,
  };
}

// The band per objective comes from the engine's own band inference, fed with
// the check answers as the child's first practice evidence.
export function planStartingCheck(
  uid: string,
  answers: readonly StartingCheckAnswer[],
  nowIso: string,
): StartingCheckPlan {
  const aims: StartingCheckAim[] = [];
  const mastery: MasteryRecord[] = [];
  const seen = new Set<string>();
  for (const answer of answers) {
    if (seen.has(answer.curriculumId)) continue;
    seen.add(answer.curriculumId);
    const progress = applyAttemptToProgress(
      undefined,
      answerEvidence(uid, answer, nowIso),
      DEFAULT_ADAPTIVE_CONFIG,
      nowIso,
    );
    mastery.push(createMasteryRecord(uid, answer.curriculumId, progress));
    const band = inferTargetDifficultyBand(progress);
    aims.push({
      curriculumId: answer.curriculumId,
      topic: answer.topic,
      objectiveText: answer.objectiveText,
      band,
      method: bandPracticeMethod(band),
      sentence: startingSentence(answer.topic, band),
    });
  }
  const startHere = aims.find((aim) => aim.band === 'foundational') ?? aims[0] ?? null;
  return { aims, startHere, mastery };
}

const CANDIDATE_SQL = `SELECT c.id, c.subject, c.topic, c.sub_strand, c.objective_code, c.objective_text, c.content_strand
  FROM curriculum c
  WHERE c.level = ? AND c.pathway = ? AND c.is_active = 1
    AND NOT EXISTS (SELECT 1 FROM practice_attempts a WHERE a.uid = ? AND a.curriculum_id = c.id)
  ORDER BY c.content_strand, c.topic, c.id`;

export async function readStartingCheckCandidates(
  db: Client,
  uid: string,
  level: number,
  pathway: string,
): Promise<StartingCheckCandidate[]> {
  const rows = await db.execute({ sql: CANDIDATE_SQL, args: [level, pathway, uid] });
  return rows.rows.map((row) => ({
    curriculumId: String(row.id),
    topic: String(row.topic ?? ''),
    objectiveCode: row.objective_code === null || row.objective_code === undefined
      ? null
      : String(row.objective_code),
    objectiveText: String(row.objective_text ?? ''),
    strand: String(row.content_strand ?? ''),
    subStrand: row.sub_strand === null || row.sub_strand === undefined ? null : String(row.sub_strand),
    subject: String(row.subject ?? ''),
  }));
}

const SAVED_SQL = `SELECT s.curriculum_id, s.difficulty_band, c.topic, c.objective_text
  FROM starting_levels s
  LEFT JOIN curriculum c ON c.id = s.curriculum_id
  WHERE s.uid = ?
  ORDER BY s.created_at, s.curriculum_id`;

function isBand(value: unknown): value is StartingLevelBand {
  return value === 'foundational' || value === 'standard' || value === 'stretch';
}

export async function readStartingCheckAims(db: Client, uid: string): Promise<StartingCheckAim[]> {
  const rows = await db.execute({ sql: SAVED_SQL, args: [uid] });
  return rows.rows.flatMap((row) => {
    const band = isBand(row.difficulty_band) ? row.difficulty_band : null;
    if (!band) return [];
    const topic = String(row.topic ?? '');
    return [{
      curriculumId: String(row.curriculum_id),
      topic,
      objectiveText: String(row.objective_text ?? ''),
      band,
      method: bandPracticeMethod(band),
      sentence: startingSentence(topic, band),
    }];
  });
}

const METHOD_SQL = 'SELECT practice_method FROM starting_levels WHERE uid = ? AND curriculum_id = ?';

// The practice route asks for the method the starting check placed for this
// objective. Before the migration runs the table is absent, so a missing table
// simply means "no saved level yet".
export async function readStartingMethod(
  db: Client,
  uid: string,
  curriculumId: string,
): Promise<StartingMethod | null> {
  try {
    const rows = await db.execute({ sql: METHOD_SQL, args: [uid, curriculumId] });
    const value = rows.rows[0]?.practice_method;
    return value === 'guided' || value === 'independent' ? value : null;
  } catch {
    return null;
  }
}

const COUNTS_SQL = `SELECT
    (SELECT COUNT(*) FROM starting_levels WHERE uid = ?) AS saved,
    (SELECT COUNT(*) FROM practice_attempts WHERE uid = ?) AS attempts`;

export async function startingCheckNeeded(db: Client, uid: string): Promise<boolean> {
  const rows = await db.execute({ sql: COUNTS_SQL, args: [uid, uid] });
  const row = rows.rows[0];
  return Number(row?.saved ?? 0) === 0 && Number(row?.attempts ?? 0) === 0;
}

const MASTERY_UPSERT = `INSERT INTO mastery
    (learner_id, objective_id, state, evidence_count, last_seen, next_review_at, strength, progress_json)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT (learner_id, objective_id) DO UPDATE SET
    state = excluded.state,
    evidence_count = excluded.evidence_count,
    last_seen = excluded.last_seen,
    next_review_at = excluded.next_review_at,
    strength = excluded.strength,
    progress_json = excluded.progress_json`;

const STARTING_LEVEL_UPSERT = `INSERT INTO starting_levels
    (uid, curriculum_id, difficulty_band, practice_method, correct, source, created_at)
  VALUES (?, ?, ?, ?, ?, 'starting_check', ?)
  ON CONFLICT (uid, curriculum_id) DO UPDATE SET
    difficulty_band = excluded.difficulty_band,
    practice_method = excluded.practice_method,
    correct = excluded.correct,
    created_at = excluded.created_at`;

export async function saveStartingCheck(
  db: Client,
  uid: string,
  answers: readonly StartingCheckAnswer[],
  plan: StartingCheckPlan,
  nowIso: string,
): Promise<void> {
  for (const record of plan.mastery) {
    await db.execute({
      sql: MASTERY_UPSERT,
      args: [
        record.learnerId,
        record.objectiveId,
        record.state,
        record.evidenceCount,
        record.lastSeen,
        record.nextReviewAt,
        record.strength,
        JSON.stringify(record.progress),
      ],
    });
  }
  for (const aim of plan.aims) {
    const answer = answers.find((entry) => entry.curriculumId === aim.curriculumId);
    await db.execute({
      sql: STARTING_LEVEL_UPSERT,
      args: [
        uid,
        aim.curriculumId,
        aim.band,
        aim.method,
        answer?.correct ? 1 : 0,
        nowIso,
      ],
    });
  }
}
