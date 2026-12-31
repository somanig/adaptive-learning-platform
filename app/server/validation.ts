import type { BuiltQuestion } from './templates';

const BANNED_WORDS = ['kill', 'hate', 'stupid', 'idiot', 'dumb', 'ugly', 'fat'];
const MAX_STEM_LENGTH = 240;

export interface QuestionCheck {
  ok: boolean;
  problems: string[];
}

/**
 * Runs on every generated question before it is served: answer present, stem
 * readable, no banned words, distractors that differ from the answer.
 */
export function checkGeneratedQuestion(question: BuiltQuestion): QuestionCheck {
  const problems: string[] = [];
  const answer = question.answer.trim();
  if (answer.length === 0) problems.push('answer is empty');
  if (question.stem.trim().length === 0) problems.push('stem is empty');
  if (question.stem.length > MAX_STEM_LENGTH) problems.push('stem is too long');
  const lowerStem = question.stem.toLowerCase();
  for (const word of BANNED_WORDS) {
    if (lowerStem.includes(word)) problems.push(`banned word: ${word}`);
  }
  for (const distractor of question.distractors) {
    if (distractor.trim() === answer) problems.push('distractor equals the answer');
  }
  return { ok: problems.length === 0, problems };
}

export function hasDuplicateStem(stems: readonly string[], candidate: string): boolean {
  const normalised = candidate.trim().toLowerCase();
  return stems.some((stem) => stem.trim().toLowerCase() === normalised);
}
