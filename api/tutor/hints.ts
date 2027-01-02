// Static hint ladder and level rules. Hints come before answers: a hint
// request never goes past L3, so the final answer is not handed over.

import type { HintLevel, TutorQuestion } from './types';

export const MAX_HINT_LEVEL: HintLevel = 3;

export const SAFE_FALLBACK_HINTS: Readonly<Record<HintLevel, string>> = {
  0: 'Read the question slowly and underline the key quantity it asks you to find.',
  1: 'Think about the visual model we explored in this lesson — equal parts stay consistent.',
  2: 'Write down what you already know first, then plan the single next step before calculating.',
  3: 'Set up the relationship using a blank box for the unknown value, then work through the step calmly.',
  4: 'Review the worked example earlier in this lesson to see a parallel problem solved step by step.',
};

export function fallbackHintFor(level: HintLevel): string {
  return SAFE_FALLBACK_HINTS[level];
}

// Returns the hint text for the level from the question ladder, else the static one.
export function hintLadderCandidate(question: TutorQuestion, level: HintLevel): string {
  const key = `L${level}` as 'L0' | 'L1' | 'L2' | 'L3' | 'L4';
  const ladderText = question.hintLadder?.[key];
  return typeof ladderText === 'string' && ladderText.trim() !== '' ? ladderText : SAFE_FALLBACK_HINTS[level];
}
