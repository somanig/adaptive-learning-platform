// TASK-056. Checking a practice answer.
//
// A wrong first answer gets the working step to look at and one small hint, and
// it does not get the answer. The answer and the worked steps are returned only
// after the child has tried the question again, so nothing hands over the answer
// before a second attempt.
//
// The first answer still decides the recorded outcome in practice_attempts, so a
// retry never changes mastery, points or the session score. Tries are kept in
// practice_answer_tries for duplicate protection and for the retry result.

import type { Client } from '@libsql/client/web';
import type { Env } from './env';
import { getDb } from './db';
import { hasActiveConsent } from './guardian';
import { awardPoints, ensureWallet, jsonResponse } from './points';
import { practicePointsFor } from '../shared/world';
import { checkAnswer, type Question } from '../shared/questionGenerator';
import { readStepFeedback, type StepFeedback } from '../shared/stepFeedback';
import { readPracticeHint } from './hintSource';

/** The first answer plus one retry. */
export const MAX_ANSWER_TRIES = 2;

type StoredQuestion = {
  text: string;
  format: 'numeric' | 'multiple_choice';
  answer: string;
  steps: string[];
  difficulty: string;
  misconceptionTag?: string;
  choices?: string[];
};

type AnswerReply = {
  outcome: 'correct' | 'incorrect';
  duplicate: boolean;
  /** True while the child may still try this question again. */
  retry: boolean;
  /** Tries recorded for this question, including this one. */
  tries: number;
  /** Only present once the answer may be shown. */
  correctAnswer?: string;
  steps?: string[];
  stepFeedback?: StepFeedback;
  hint?: string;
  hintSource?: 'stored' | 'tutor';
  /** Points are awarded for the first answer only, so a retry cannot earn again. */
  pointsAwarded?: number;
  pointsBalance?: number;
};

type TryRow = { tryNumber: number; answer: string; outcome: string };

function revealed(question: StoredQuestion, extra: Partial<AnswerReply>): AnswerReply {
  return {
    outcome: 'incorrect',
    duplicate: false,
    retry: false,
    tries: 1,
    correctAnswer: question.answer,
    steps: question.steps,
    ...extra,
  };
}

async function readTries(db: Client, attemptId: string, uid: string): Promise<TryRow[] | null> {
  try {
    const result = await db.execute({
      sql: `SELECT try_number, answer_text, outcome
            FROM practice_answer_tries WHERE attempt_id = ? AND uid = ? ORDER BY try_number`,
      args: [attemptId, uid],
    });
    return result.rows.map((row) => ({
      tryNumber: Number(row.try_number),
      answer: String(row.answer_text),
      outcome: String(row.outcome),
    }));
  } catch {
    // The add-only tries table is not on every database yet. Practice keeps
    // working without it; the answer is then shown at once, as it was before.
    return null;
  }
}

async function saveTry(
  db: Client,
  entry: { attemptId: string; tryNumber: number; uid: string; answer: string; outcome: string; stepIndex: number | null },
): Promise<void> {
  await db.execute({
    sql: `INSERT INTO practice_answer_tries
          (attempt_id, try_number, uid, answer_text, outcome, step_index)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: [entry.attemptId, entry.tryNumber, entry.uid, entry.answer, entry.outcome, entry.stepIndex],
  });
}

async function recordFirstAttempt(
  db: Client,
  entry: { attemptId: string; uid: string; curriculumId: string; question: StoredQuestion; answer: string; outcome: string },
): Promise<boolean> {
  try {
    await db.execute({
      sql: `INSERT INTO practice_attempts
            (id, uid, curriculum_id, question_json, difficulty, answer_text, outcome)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [entry.attemptId, entry.uid, entry.curriculumId, JSON.stringify(entry.question), entry.question.difficulty, entry.answer, entry.outcome],
    });
    return true;
  } catch {
    // A double submit raced this one. The row that won already holds the outcome.
    const raced = await db.execute({
      sql: 'SELECT outcome FROM practice_attempts WHERE id = ? AND uid = ?',
      args: [entry.attemptId, entry.uid],
    });
    return raced.rows.length > 0;
  }
}

export async function handlePracticeAnswer(uid: string, request: Request, env: Env): Promise<Response> {
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return jsonResponse({ error: 'Invalid JSON body.' }, 400); }
  const attemptId = body.attemptId;
  const answer = body.answer;
  if (typeof attemptId !== 'string' || !attemptId || attemptId.length > 128) return jsonResponse({ error: 'attemptId is required.' }, 400);
  if (typeof answer !== 'string' || answer.length > 500) return jsonResponse({ error: 'answer is required.' }, 400);

  const db = getDb(env);
  if (!db) return jsonResponse({ error: 'Database not configured.' }, 500);
  try {
    const profileResult = await db.execute({
      sql: 'SELECT persona FROM medhora_profiles WHERE uid = ?',
      args: [uid],
    });
    if (!profileResult.rows.length || String(profileResult.rows[0]!.persona) !== 'student') {
      return jsonResponse({ error: 'A student account is required to submit practice answers.' }, 403);
    }
    if (!(await hasActiveConsent(db, uid))) {
      return jsonResponse({ error: 'Guardian consent is required before submitting answers.', code: 'CONSENT_REQUIRED' }, 403);
    }

    const stored = await db.execute({
      sql: 'SELECT uid, curriculum_id, question_json FROM practice_questions WHERE attempt_id = ?',
      args: [attemptId],
    });
    if (!stored.rows.length || String(stored.rows[0]!.uid) !== uid) {
      return jsonResponse({ error: 'Practice question not found for this account.' }, 404);
    }
    const storedRow = stored.rows[0]!;
    let question: StoredQuestion;
    try { question = JSON.parse(String(storedRow.question_json)) as StoredQuestion; }
    catch { return jsonResponse({ error: 'Stored practice question is invalid.' }, 500); }
    if (!question || typeof question.text !== 'string' || typeof question.answer !== 'string' ||
        !Array.isArray(question.steps) || typeof question.difficulty !== 'string') {
      return jsonResponse({ error: 'Stored practice question is invalid.' }, 500);
    }

    const curriculumId = String(storedRow.curriculum_id);
    const outcome: 'correct' | 'incorrect' = checkAnswer(question as Question, answer) ? 'correct' : 'incorrect';
    const existing = await db.execute({
      sql: 'SELECT outcome FROM practice_attempts WHERE id = ? AND uid = ?',
      args: [attemptId, uid],
    });
    const tries = await readTries(db, attemptId, uid);

    // The first answer decides the recorded outcome. A retry only adds a try.
    if (!existing.rows.length) {
      const recorded = await recordFirstAttempt(db, { attemptId, uid, curriculumId, question, answer, outcome });
      if (!recorded) return jsonResponse({ error: 'Could not record the answer.' }, 500);
      const earned = practicePointsFor(outcome);
      const wallet = earned > 0
        ? await awardPoints(db, uid, 'practice', attemptId, earned, 'Practice answer')
        : await ensureWallet(db, uid);
      const points = { pointsAwarded: earned, pointsBalance: wallet.balance };

      if (tries === null) {
        // No tries table: keep the older behaviour and show the answer at once.
        return jsonResponse(revealed(question, { outcome, tries: 1, ...points }));
      }

      const feedback = outcome === 'incorrect' ? readStepFeedback(question, answer) : null;
      try {
        await saveTry(db, { attemptId, tryNumber: 1, uid, answer, outcome, stepIndex: feedback ? feedback.stepIndex : null });
      } catch {
        // The unique key already holds this try, so nothing more is needed.
      }

      if (!feedback) return jsonResponse(revealed(question, { outcome, tries: 1, ...points }));

      const hint = await readPracticeHint(db, { uid, attemptId, question, stepFeedback: feedback });
      const reply: AnswerReply = {
        outcome,
        duplicate: false,
        retry: true,
        tries: 1,
        stepFeedback: feedback,
        hint: hint.hint,
        hintSource: hint.source,
        ...points,
      };
      return jsonResponse(reply);
    }

    // The question already has a recorded outcome, so this is a retry or a
    // repeat submit.
    const recorded: 'correct' | 'incorrect' = String(existing.rows[0]!.outcome) === 'correct' ? 'correct' : 'incorrect';

    if (tries === null) {
      return jsonResponse(revealed(question, { outcome: recorded, duplicate: true, tries: 1 }));
    }

    const lastTry = tries[tries.length - 1];
    if (lastTry && lastTry.answer === answer) {
      // The same answer sent twice, for example a double click. Nothing new is
      // recorded and the child is not charged another try.
      if (tries.length > 1 || outcome === 'correct') {
        return jsonResponse(revealed(question, { outcome, duplicate: true, tries: tries.length }));
      }
      const feedback = readStepFeedback(question, answer);
      const reply: AnswerReply = {
        outcome,
        duplicate: true,
        retry: true,
        tries: tries.length,
        stepFeedback: feedback,
        hint: feedback.hint,
        hintSource: 'stored',
      };
      return jsonResponse(reply);
    }

    if (tries.length >= MAX_ANSWER_TRIES) {
      return jsonResponse(revealed(question, { outcome: recorded, tries: tries.length }));
    }

    const tryNumber = tries.length + 1;
    const feedback = outcome === 'incorrect' ? readStepFeedback(question, answer) : null;
    try {
      await saveTry(db, { attemptId, tryNumber, uid, answer, outcome, stepIndex: feedback ? feedback.stepIndex : null });
    } catch {
      return jsonResponse(revealed(question, { outcome, duplicate: true, tries: tries.length }));
    }

    // The child has tried again, so the answer and the worked steps may be shown.
    return jsonResponse(revealed(question, { outcome, tries: tryNumber }));
  } finally { db.close(); }
}
