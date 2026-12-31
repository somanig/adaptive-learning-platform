export type LegacyQuestionFormat = 'numeric' | 'multiple_choice';

export type LegacyDifficulty = 'easy' | 'medium' | 'hard';

export interface LegacyQuestion {
  text: string;
  format: LegacyQuestionFormat;
  answer: string;
  steps: string[];
  difficulty: LegacyDifficulty;
  misconceptionTag: string;
  choices?: string[];
}

export interface CurriculumRow {
  id?: string;
  subject: string;
  level: number;
  pathway: string;
  content_strand: string;
  sub_strand: string | null;
  topic: string;
  objective_code: string;
  objective_text: string;
  notes?: string | null;
}

export type RandomSource = (min: number, max: number) => number;

export interface LegacyTemplate {
  readonly id: string;
  readonly strand: string;
  readonly topic: string;
  generate(row: CurriculumRow, random: RandomSource): LegacyQuestion | null;
}

export function makeQuestion(question: LegacyQuestion): LegacyQuestion | null {
  if (question.steps.length < 2 || question.steps.length > 4) return null;
  if (!question.text.trim() || !question.answer.trim()) return null;
  if (!checkAnswer(question, question.answer)) return null;
  if (question.format === 'multiple_choice') {
    if (!question.choices || !question.choices.includes(question.answer)) return null;
    if (question.choices.length < 2 || question.choices.length > 4) return null;
  }
  return question;
}

function numericValue(value: string): number | null {
  const normalized = value.trim().toLowerCase().replace(/,/g, '');
  if (normalized.includes('/')) {
    const parts = normalized.split('/');
    if (parts.length !== 2) return null;
    const numerator = Number(parts[0]);
    const denominator = Number(parts[1]);
    if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return null;
    return numerator / denominator;
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function checkAnswer(question: LegacyQuestion, input: string): boolean {
  if (question.format === 'multiple_choice') {
    return input.trim().toLowerCase() === question.answer.trim().toLowerCase();
  }
  const expected = numericValue(question.answer);
  const actual = numericValue(input);
  if (expected === null || actual === null) return false;
  return Math.abs(expected - actual) < 1e-6;
}

export function choiceQuestion(
  random: RandomSource,
  text: string,
  answer: string,
  distractors: string[],
  misconceptionTag: string,
  difficulty: LegacyDifficulty = 'easy',
): LegacyQuestion | null {
  const choices = [answer, ...distractors.filter((choice) => choice !== answer)].slice(0, 4);
  for (let index = choices.length - 1; index > 0; index -= 1) {
    const swap = random(0, index);
    [choices[index], choices[swap]] = [choices[swap]!, choices[index]!];
  }
  return makeQuestion({
    text,
    format: 'multiple_choice',
    answer,
    choices,
    steps: [
      'Recall the relevant mathematical fact: ' + answer + '.',
      'Therefore, the correct answer is ' + answer + '.',
    ],
    difficulty,
    misconceptionTag,
  });
}

export function simplifyFraction(numerator: number, denominator: number): [number, number] {
  let a = Math.abs(numerator);
  let b = Math.abs(denominator);
  while (b !== 0) {
    const remainder = a % b;
    a = b;
    b = remainder;
  }
  const divisor = a || 1;
  return [numerator / divisor, denominator / divisor];
}
