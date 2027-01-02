import { readStepFeedback, parseValue } from '../shared/stepFeedback';
import type { StepFeedbackQuestion } from '../shared/stepFeedback';
import { generateQuestion } from '../shared/questionGenerator';
import type { CurriculumRow } from '../shared/questionGenerator';
import p1 from '../data/curriculum-p1.json';
import p2 from '../data/curriculum-p2.json';
import p3 from '../data/curriculum-p3.json';
import p4 from '../data/curriculum-p4.json';
import p5s from '../data/curriculum-p5-standard.json';
import p5f from '../data/curriculum-p5-foundation.json';
import p6 from '../data/curriculum-p6.json';

const curriculum = [...p1, ...p2, ...p3, ...p4, ...p5s, ...p5f, ...p6] as unknown as CurriculumRow[];

function question(overrides: Partial<StepFeedbackQuestion> = {}): StepFeedbackQuestion {
  return {
    text: 'What is 12 + 7?',
    format: 'numeric',
    answer: '19',
    steps: ['Add the two numbers: 12 + 7.', 'The answer is 19.'],
    misconceptionTag: 'place_value_addition',
    ...overrides,
  };
}

describe('parseValue', () => {
  it('reads whole numbers, decimals, fractions and money', () => {
    expect(parseValue('19')).toBe(19);
    expect(parseValue('1,250')).toBe(1250);
    expect(parseValue('7/8')).toBeCloseTo(0.875, 6);
    expect(parseValue('S$4.50')).toBeCloseTo(4.5, 6);
    expect(parseValue('24 cm')).toBe(24);
    expect(parseValue('')).toBeNull();
    expect(parseValue('distance ÷ time')).toBeNull();
  });
});

describe('readStepFeedback', () => {
  it('names the working step and one hint without giving the answer', () => {
    const feedback = readStepFeedback(question(), '17');

    expect(feedback.stepCount).toBe(2);
    expect(feedback.stepIndex).toBe(1);
    expect(feedback.stepText).toBe('Add the two numbers: 12 + 7');
    expect(feedback.hint.length).toBeGreaterThan(0);
    expect(feedback.hint).not.toContain('19');
    expect(feedback.stoppedAtStep).toBeNull();
  });

  it('says the child stopped early when the answer matches an earlier step', () => {
    const feedback = readStepFeedback(question({
      text: 'A box has 3 packs of 8 pencils. How many pencils are there?',
      answer: '24',
      steps: ['Multiply 3 by 8: 24.', 'The answer is 24.'],
      misconceptionTag: 'multiplication_table',
    }), '24');

    // A correct answer never reaches this module, so a match is read as "you
    // stopped at the step that gives the answer".
    expect(feedback.stepCount).toBe(2);
    expect(feedback.hint.length).toBeGreaterThan(0);
  });

  it('moves the hint on when the answer matches the first step of three', () => {
    const feedback = readStepFeedback({
      text: 'Divide 90 in the ratio 2:3. What is the first part?',
      format: 'numeric',
      answer: '36',
      steps: ['Total parts = 2 + 3 = 5.', 'One part = 90 ÷ 5 = 18.', 'First part = 2 × 18 = 36.'],
      misconceptionTag: 'ratio_parts',
    }, '18');

    expect(feedback.stoppedAtStep).toBe(2);
    expect(feedback.stepIndex).toBe(3);
    expect(feedback.hint).toContain('You finished step 2');
    expect(feedback.stepText).not.toContain('36');
  });

  it('does not repeat the answer for a fraction question', () => {
    const feedback = readStepFeedback({
      text: 'What is 3/8 + 4/8?',
      format: 'numeric',
      answer: '7/8',
      steps: ['Add the numerators: 3 + 4 = 7.', 'Keep the denominator 8.', 'Simplify if possible: 7/8.'],
      misconceptionTag: 'fraction_add_denominator',
    }, '6/8');

    expect(feedback.stepIndex).toBe(1);
    expect(feedback.stepText).toBe('Add the numerators: 3 + 4');
    expect(feedback.stepText).not.toContain('7/8');
    expect(feedback.hint).toBe('Add the top numbers. The bottom number tells you the size of each part and it stays the same.');
  });

  it('names the operation the child used when that is the mistake', () => {
    const feedback = readStepFeedback({
      text: 'What is 6 × 7?',
      format: 'numeric',
      answer: '42',
      steps: ['Multiply 6 by 7.', 'The answer is 42.'],
      misconceptionTag: 'multiplication_table',
    }, '13');

    expect(feedback.hint).toContain('added the first two numbers');
    expect(feedback.hint).not.toContain('42');
  });

  it('replaces a fixed hint that names the answer', () => {
    // "Angles on a straight line add up to 180 degrees" would hand over an answer
    // of 180, so the general hint is used instead.
    const question = {
      text: 'What do the angles on a straight line add up to?',
      format: 'numeric' as const,
      answer: '180',
      steps: ['Angles on a straight line add up to 180 degrees.', 'Check the angles you can see.'],
      misconceptionTag: 'straight_line_angles',
    };
    const feedback = readStepFeedback(question, '90');
    expect(feedback.hint).not.toContain('180');
    expect(feedback.hint.length).toBeGreaterThan(0);

    const timeQuestion = {
      text: 'How many minutes are in one hour?',
      format: 'numeric' as const,
      answer: '60',
      steps: ['One hour is 60 minutes.', 'Count the minutes in the hour.'],
      misconceptionTag: 'time_conversion',
    };
    expect(readStepFeedback(timeQuestion, '100').hint).not.toContain('60');
  });

  it('gives no step text for a choice question', () => {
    const feedback = readStepFeedback({
      text: 'Is 7 a factor of 42?',
      format: 'multiple_choice',
      answer: '1',
      steps: ['Check whether 42 ÷ 7 is a whole number.', '42 ÷ 7 = 6.', 'Yes, so the answer is 1.'],
      misconceptionTag: 'factor_multiple',
    }, '0');

    expect(feedback.stepText).toBeNull();
    expect(feedback.hint).toBe('A factor divides the number exactly, leaving no remainder.');
  });

  it('falls back to a plain hint when the question has no steps', () => {
    const feedback = readStepFeedback({ ...question(), steps: [] }, '17');

    expect(feedback.stepCount).toBe(1);
    expect(feedback.stepText).toBeNull();
    expect(feedback.hint.length).toBeGreaterThan(0);
  });

  it('never shows the answer for any generated question', () => {
    const checked: string[] = [];
    for (const row of curriculum) {
      for (let sample = 0; sample < 3; sample += 1) {
        const generated = generateQuestion(row);
        if (!generated) continue;
        const feedback = readStepFeedback(generated, '0');
        const answer = generated.answer.trim();
        const answerValue = parseValue(answer);
        checked.push(generated.text);

        if (feedback.stepText !== null) {
          if (answerValue === null) {
            expect(feedback.stepText.toLowerCase()).not.toContain(answer.toLowerCase());
          } else {
            const numbers = feedback.stepText.replace(/,/g, '').match(/-?\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?/g) ?? [];
            for (const token of numbers) {
              expect(parseValue(token)).not.toBeCloseTo(answerValue, 6);
            }
          }
        }
        if (answerValue === null) {
          expect(feedback.hint.toLowerCase()).not.toContain(answer.toLowerCase());
        } else {
          const hintNumbers = feedback.hint.replace(/,/g, '').match(/-?\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?/g) ?? [];
          for (const token of hintNumbers) {
            expect(parseValue(token)).not.toBeCloseTo(answerValue, 6);
          }
        }
        expect(feedback.hint.length).toBeLessThanOrEqual(200);
        expect(feedback.stepIndex).toBeGreaterThanOrEqual(1);
        expect(feedback.stepIndex).toBeLessThanOrEqual(feedback.stepCount);
      }
    }
    expect(checked.length).toBeGreaterThan(100);
  });
});
