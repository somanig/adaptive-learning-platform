// TASK-056. A wrong answer names the working step to look at and offers one
// small hint. Nothing here may give the answer away: every string is checked
// against the canonical answer before it is returned.
//
// The question stores its worked steps as sentences, so the step a child went
// wrong at is read from the numbers those sentences state. When the child's
// answer equals an earlier step's result, the next step is the one still to do.
// Otherwise the last working step that does not state the answer is named.

export type StepFeedbackQuestion = {
  text: string;
  format: 'numeric' | 'multiple_choice';
  answer: string;
  steps: string[];
  misconceptionTag?: string;
};

export type StepFeedback = {
  /** 1-based number of the step to look at. */
  stepIndex: number;
  stepCount: number;
  /** The step's instruction with its result removed, or null when that would reveal the answer. */
  stepText: string | null;
  /** One small hint. It never contains the answer. */
  hint: string;
  /** 1-based step whose result matched the child's answer, when they stopped early. */
  stoppedAtStep: number | null;
};

const NUMBER_TOKEN = /-?\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?/g;
const OPERATION = /[+\-×÷*/]|\b(?:add|subtract|multiply|divide|convert|share|split)\b/i;
const ANSWER_PHRASE = /answer\s+is\s*(-?\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?)/i;
const MAX_STEP_CHARS = 160;
const GENERAL_HINT = 'Read the question again, name what it asks you to find, and check the operation you chose.';

export function parseValue(raw: string): number | null {
  const text = String(raw ?? '').replace(/,/g, '').trim();
  if (!text) return null;
  const fraction = text.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
  if (fraction) {
    const numerator = Number(fraction[1]);
    const denominator = Number(fraction[2]);
    return denominator === 0 ? null : numerator / denominator;
  }
  const number = text.match(/-?\d+(?:\.\d+)?/);
  if (!number) return null;
  const value = Number(number[0]);
  return Number.isFinite(value) ? value : null;
}

function same(left: number, right: number): boolean {
  return Math.abs(left - right) < 1e-6;
}

function numbersIn(text: string): number[] {
  const tokens = text.replace(/,/g, '').match(NUMBER_TOKEN) ?? [];
  return tokens.map((token) => parseValue(token)).filter((value): value is number => value !== null);
}

// The value a step states. "Multiply 4 by 3: 12." states 12 and
// "The answer is 12." states 12. "Divide 12 by 3." states nothing: it is an
// instruction, so it is not treated as a result and cannot leak the answer.
function statedResult(step: string): number | null {
  const phrase = step.match(ANSWER_PHRASE);
  if (phrase) return parseValue(phrase[1]!);
  const equals = step.lastIndexOf('=');
  if (equals >= 0) return parseValue(step.slice(equals + 1));
  return null;
}

// A step gives the answer away only when it states it as a result. A number
// that appears as an input (for example the divisor) is not the answer.
function statesAnswer(step: string, answer: string, answerValue: number | null): boolean {
  const trimmed = answer.trim();
  if (!trimmed) return false;
  const stated = statedResult(step);
  if (answerValue === null) return stated === null && step.toLowerCase().includes(trimmed.toLowerCase());
  return stated !== null && same(stated, answerValue);
}

// The part of a step the child can read without being handed the answer: the
// instruction before the result. A step whose only job is to state the answer
// returns null, and so does an instruction that repeats the answer on its own.
function instructionOf(step: string, answer: string, answerValue: number | null): string | null {
  if (ANSWER_PHRASE.test(step)) return null;
  const equals = step.lastIndexOf('=');
  const withoutResult = equals >= 0 ? step.slice(0, equals) : step;
  const text = withoutResult.replace(/[\s.,;:–—-]+$/, '').trim();
  if (!text) return null;
  if (answerValue === null) {
    return text.toLowerCase().includes(answer.trim().toLowerCase()) ? null : text.slice(0, MAX_STEP_CHARS);
  }
  // Strict rule: a step text that carries the answer value anywhere is not
  // shown. The step number and the hint still reach the child.
  if (numbersIn(text).some((value) => same(value, answerValue))) return null;
  return text.slice(0, MAX_STEP_CHARS);
}

function lastSafeWorkingStep(steps: string[], answer: string, answerValue: number | null): number {
  for (let index = steps.length - 1; index >= 0; index -= 1) {
    const step = steps[index]!;
    if (!OPERATION.test(step)) continue;
    if (statesAnswer(step, answer, answerValue)) continue;
    if (instructionOf(step, answer, answerValue) === null) continue;
    return index;
  }
  for (let index = steps.length - 1; index >= 0; index -= 1) {
    if (!statesAnswer(steps[index]!, answer, answerValue)) return index;
  }
  return steps.length - 1;
}

const TAG_HINTS: Readonly<Record<string, string>> = {
  place_value_addition: 'Line up the digits by place value, ones under ones, before you add.',
  subtraction_borrowing: 'Check your regrouping: you may need to borrow from the next place value.',
  multiplication_table: 'Split the multiplication into two easier facts you already know.',
  division_inverse: 'Use the inverse: which number multiplied by the divisor gives the total?',
  decimal_shift: 'Multiplying by 10, 100 or 1,000 moves the digits; it does not change them.',
  decimal_place_value: 'Count the decimal places before you write the answer.',
  decimal_conversion: 'Divide the top number by the bottom number to reach a decimal.',
  fraction_add_denominator: 'Add the top numbers. The bottom number tells you the size of each part and it stays the same.',
  fraction_of_quantity: 'Find one equal part first, then take the number of parts the question asks for.',
  mixed_number_addition: 'Add the whole numbers and the fractions separately, then put them together.',
  percentage_of_quantity: 'Find 10% first, then build up to the percentage the question asks for.',
  ratio_parts: 'Add the ratio parts first to find how many equal parts there are in total.',
  area_formula: 'Area counts the square units inside the shape: length multiplied by width.',
  perimeter_formula: 'Perimeter is the distance around the outside. Add each side once.',
  triangle_area: 'A triangle is half of a rectangle with the same base and height.',
  volume_formula: 'Find the cubes in one layer first, then multiply by the number of layers.',
  straight_line_angles: 'Angles on a straight line add up to 180 degrees.',
  triangle_angle_sum: 'The three angles inside a triangle add up to 180 degrees.',
  quadrilateral_angles: 'The four angles inside a quadrilateral add up to 360 degrees.',
  circle_area: 'Square the radius first, then multiply by 3.14.',
  circle_circumference: 'The circumference is about 3.14 times the diameter.',
  composite_area_circle: 'Split the shape into a rectangle and a circle part, then add the areas.',
  composite_perimeter_circle: 'Only the outside edge counts. Leave out the line shared inside the shape.',
  rate_formula: 'Average speed compares distance with time: divide the distance by the time.',
  average_formula: 'Add all the values first, then share the total equally between them.',
  time_conversion: 'One hour is 60 minutes. Change the hours to minutes before you add.',
  money_decimal: 'Keep the decimal points under each other before you add or subtract money.',
  length_addition: 'The lengths must use the same unit before you add them.',
  algebra_isolate: 'Undo the operation next to the unknown value, and do the same to both sides.',
  read_data_representation: 'Read the scale and the labels before you add the values.',
  factor_multiple: 'A factor divides the number exactly, leaving no remainder.',
};

const OPERATION_HINTS: ReadonlyArray<{ test: RegExp; hint: string }> = [
  { test: /%/, hint: 'Work with 10% or 1% first, then build up to the percentage asked.' },
  { test: /×|\*/, hint: 'Break the multiplication into parts you know, then add the parts.' },
  { test: /÷|\//, hint: 'Check how many equal groups the question is sharing into.' },
  { test: /-/, hint: 'Check the order: you subtract the smaller amount from the larger one.' },
  { test: /\+/, hint: 'Add one place value at a time and watch for a carry.' },
];

// A guess at the operation the child used instead of the one the question asks
// for. It fires only when the answer matches one of the four operations on the
// first two numbers, so the guess is grounded in the question's own numbers.
function operationNudge(
  question: StepFeedbackQuestion,
  inputValue: number | null,
  answerValue: number | null,
): string | null {
  if (inputValue === null || answerValue === null || inputValue === 0) return null;
  const FRACTION = /\d\s*\/\s*\d/;
  if (FRACTION.test(question.text) || FRACTION.test(question.answer)) return null;
  const values = numbersIn(question.text);
  const first = values[0];
  const second = values[1];
  if (first === undefined || second === undefined) return null;
  if (!Number.isInteger(first) || !Number.isInteger(second)) return null;
  const tried: Array<{ value: number; word: string }> = [
    { value: first + second, word: 'added' },
    { value: first - second, word: 'subtracted' },
    { value: first * second, word: 'multiplied' },
    { value: second === 0 ? NaN : first / second, word: 'divided' },
  ];
  const needed = tried.find((entry) => Number.isFinite(entry.value) && same(entry.value, answerValue));
  if (!needed) return null;
  for (const entry of tried) {
    if (entry === needed || !Number.isFinite(entry.value)) continue;
    if (same(entry.value, inputValue)) {
      return `It looks like you ${entry.word} the first two numbers. Read the question again and check which operation it asks for.`;
    }
  }
  return null;
}

function hintFor(
  question: StepFeedbackQuestion,
  stepText: string | null,
  stoppedAtStep: number | null,
  inputValue: number | null,
  answerValue: number | null,
): string {
  if (stoppedAtStep !== null) return `You finished step ${stoppedAtStep}. The next step is the one to work on.`;
  const nudge = operationNudge(question, inputValue, answerValue);
  if (nudge) return nudge;
  const tag = typeof question.misconceptionTag === 'string' ? question.misconceptionTag.trim() : '';
  const tagHint = tag ? TAG_HINTS[tag] : undefined;
  if (tagHint) return tagHint;
  const source = stepText ?? question.steps.join(' ');
  for (const entry of OPERATION_HINTS) {
    if (entry.test.test(source)) return entry.hint;
  }
  return GENERAL_HINT;
}

// A hint is checked like a step is: a fixed hint that names the answer, such as
// "angles on a straight line add up to 180 degrees" for an answer of 180, is
// replaced by the general hint.
function hintWithoutAnswer(hint: string, answer: string, answerValue: number | null): string {
  const trimmed = answer.trim();
  if (answerValue === null) {
    return trimmed && hint.toLowerCase().includes(trimmed.toLowerCase()) ? GENERAL_HINT : hint;
  }
  return numbersIn(hint).some((value) => same(value, answerValue)) ? GENERAL_HINT : hint;
}

export function readStepFeedback(question: StepFeedbackQuestion, input: string): StepFeedback {
  const steps = (Array.isArray(question.steps) ? question.steps : [])
    .filter((step): step is string => typeof step === 'string' && step.trim() !== '');
  const stepCount = steps.length;
  const answerValue = parseValue(question.answer);
  const inputValue = parseValue(input);
  const safeHint = (hint: string) => hintWithoutAnswer(hint, question.answer, answerValue);

  if (stepCount === 0) {
    return {
      stepIndex: 1,
      stepCount: 1,
      stepText: null,
      hint: safeHint(hintFor(question, null, null, inputValue, answerValue)),
      stoppedAtStep: null,
    };
  }

  // A choice question has no working step to name, and its steps often state the
  // answer, so the hint carries all the help.
  if (question.format === 'multiple_choice') {
    return {
      stepIndex: stepCount,
      stepCount,
      stepText: null,
      hint: safeHint(hintFor(question, null, null, inputValue, answerValue)),
      stoppedAtStep: null,
    };
  }

  const values = steps.map(statedResult);
  let stoppedAtStep: number | null = null;
  let failedIndex = -1;

  if (inputValue !== null && answerValue !== null && !same(inputValue, answerValue)) {
    for (let index = 0; index < stepCount - 1; index += 1) {
      const value = values[index];
      if (value === null || value === undefined) continue;
      if (same(value, inputValue)) {
        stoppedAtStep = index + 1;
        failedIndex = index + 1;
        break;
      }
    }
  }

  if (failedIndex < 0) failedIndex = lastSafeWorkingStep(steps, question.answer, answerValue);

  const stepText = instructionOf(steps[failedIndex]!, question.answer, answerValue);
  return {
    stepIndex: failedIndex + 1,
    stepCount,
    stepText,
    hint: safeHint(hintFor(question, stepText, stoppedAtStep, inputValue, answerValue)),
    stoppedAtStep,
  };
}
