import { describe, expect, it } from 'vitest';
import { practiceMethods, presentPracticeQuestion } from '../src/lib/practiceMethods';

const algebraQuestion = {
  text: 'Solve for x: x + 5 = 12',
  format: 'numeric' as const,
  answer: '7',
  steps: ['Subtract 5 from both sides.', 'x = 7.'],
  difficulty: 'medium',
  misconceptionTag: 'algebra_isolate',
};

describe('topic practice methods', () => {
  it('offers eight distinct methods with separate session lengths', () => {
    expect(practiceMethods).toHaveLength(8);
    expect(new Set(practiceMethods.map((method) => method.id)).size).toBe(8);
    expect(practiceMethods.find((method) => method.id === 'mastery')?.questionCount).toBe(10);
    expect(practiceMethods.find((method) => method.id === 'independent')?.questionCount).toBe(5);
  });

  it('turns an algebra equation into a balanced visual model', () => {
    const view = presentPracticeQuestion(algebraQuestion, 'visual', 'Algebra');
    expect(view.visualModel).toMatchObject({ kind: 'balance', left: 'x + 5', right: '12' });
    expect(view.hint).toMatch(/balance/i);
    expect(view.methodTask).toMatch(/model/i);
  });

  it('presents an incorrect learner claim without changing the answer key', () => {
    const view = presentPracticeQuestion(algebraQuestion, 'error-detective', 'Algebra');
    expect(view.learnerClaim).not.toBe(algebraQuestion.answer);
    expect(view.methodTask).toMatch(/detect the error/i);
    expect(view.prompt).toMatch(/decide whether the claim is correct/i);
    expect(algebraQuestion.answer).toBe('7');
  });

  it('reframes algebra as a real-world unknown-number problem', () => {
    const view = presentPracticeQuestion(algebraQuestion, 'real-world', 'Algebra');
    expect(view.prompt).toMatch(/number is increased by 5/i);
    expect(view.prompt).toMatch(/result is 12/i);
  });

  it('offers a second strategy for compare-method practice', () => {
    const view = presentPracticeQuestion(algebraQuestion, 'two-ways', 'Algebra');
    expect(view.secondStrategy).toMatch(/inverse operation|different way|representation/i);
    expect(view.hint).toMatch(/alternative strategy/i);
  });

  it('keeps a topic-specific reasoning hint for non-algebra visual practice', () => {
    const view = presentPracticeQuestion({
      ...algebraQuestion,
      text: 'A rectangle is 4 cm long and 3 cm wide. Find its area.',
    }, 'visual', 'Area and Perimeter');
    expect(view.visualModel).toMatchObject({ kind: 'area-array', left: '4 columns', right: '3 rows' });
    expect(view.hint).toMatch(/area counts the square units/i);
  });
  it('builds different visual representations for multiplication, fractions, area and ratio', () => {
    const multiplication = presentPracticeQuestion({ ...algebraQuestion, text: 'What is 6 × 4?' }, 'visual', 'Multiplication');
    const fraction = presentPracticeQuestion({ ...algebraQuestion, text: 'What is 2/5 of 30?' }, 'visual', 'Fractions');
    const area = presentPracticeQuestion({ ...algebraQuestion, text: 'A rectangle has length 8 cm and width 3 cm. What is its area in cm²?' }, 'visual', 'Area and Perimeter');
    const ratio = presentPracticeQuestion({ ...algebraQuestion, text: 'Divide 24 in the ratio 1:2. What is the first part?' }, 'visual', 'Ratio');
    const percentage = presentPracticeQuestion({ ...algebraQuestion, text: 'What is 25% of 80?' }, 'visual', 'Percentage');
    expect(multiplication.visualModel?.kind).toBe('equal-groups');
    expect(fraction.visualModel?.kind).toBe('fraction-parts');
    expect(area.visualModel?.kind).toBe('area-array');
    expect(ratio.visualModel?.kind).toBe('ratio-bars');
    expect(percentage.visualModel?.kind).toBe('percentage-bar');
  });

  it('provides an actual alternate strategy for common operations', () => {
    const multiplication = presentPracticeQuestion({ ...algebraQuestion, text: 'What is 6 × 4?' }, 'two-ways', 'Multiplication');
    const fraction = presentPracticeQuestion({ ...algebraQuestion, text: 'What is 2/5 of 30?' }, 'two-ways', 'Fractions');
    expect(multiplication.secondStrategy).toMatch(/repeated addition/i);
    expect(fraction.secondStrategy).toMatch(/one equal part/i);
  });

  it('gives every method a distinct learning task rather than only renaming the same question', () => {
    const views = practiceMethods.map((method) => presentPracticeQuestion(algebraQuestion, method.id, 'Algebra'));
    expect(views.every((view) => view.methodTask.length > 20)).toBe(true);
    expect(new Set(views.map((view) => view.methodTask)).size).toBe(8);
    expect(views.some((view) => view.reflectionPrompt !== null)).toBe(true);
  });

  it('keeps real-world questions grounded in the original context when no rewrite is supported', () => {
    const question = { ...algebraQuestion, text: 'A cyclist travels 60 km in 3 hours. What is the average speed in km/h?' };
    const view = presentPracticeQuestion(question, 'real-world', 'Speed');
    expect(view.prompt).toBe(question.text);
    expect(view.methodTask).toMatch(/units/i);
    const addition = presentPracticeQuestion({ ...algebraQuestion, text: 'What is 12 + 9?' }, 'real-world', 'Addition');
    expect(addition.prompt).toMatch(/storybooks/i);
    expect(addition.prompt).toMatch(/12/);
    const division = presentPracticeQuestion({ ...algebraQuestion, text: 'What is 36 ÷ 4?' }, 'real-world', 'Division');
    expect(division.prompt).toMatch(/shares 36 cards equally among 4 groups/i);
  });

  it('recognises visual models across the main arithmetic and upper-primary topic families', () => {
    const cases = [
      ['What is 125 × 100?', 'place-value'],
      ['What is 84 - 29?', 'number-line'],
      ['What is 2/3 + 1/6?', 'fraction-parts'],
      ['What is the average of 4, 7, 10?', 'equal-share'],
      ['A cyclist travels 60 km in 3 hours. What is the average speed in km/h?', 'rate-table'],
      ['A cuboid has length 4 cm, width 3 cm and height 2 cm. Find its volume.', 'volume-layer'],
      ['Two angles lie on a straight line. One angle is 65°. Find the other angle.', 'angle-line'],
      ['Is 6 a factor of 42?', 'factor-check'],
    ] as const;
    for (const [text, kind] of cases) {
      const view = presentPracticeQuestion({ ...algebraQuestion, text }, 'visual', 'Mathematics');
      expect(view.visualModel?.kind, text).toBe(kind);
    }
  });

  it('provides topic-relevant second strategies beyond multiplication and fractions', () => {
    const cases = [
      ['What is 84 - 29?', /addition to check/i],
      ['What is 25% of 80?', /10% first/i],
      ['What is the average of 4, 7, 10?', /balance the values/i],
      ['Divide 24 in the ratio 1:2. What is the first part?', /bar model/i],
      ['A cyclist travels 60 km in 3 hours. What is the average speed in km/h?', /distance-time table/i],
      ['A cuboid has length 4 cm, width 3 cm and height 2 cm. Find its volume.', /rectangular layer/i],
      ['Two angles lie on a straight line. One angle is 65°. Find the other angle.', /180°/i],
      ['Is 6 a factor of 42?', /whole number/i],
    ] as const;
    for (const [text, expected] of cases) {
      const view = presentPracticeQuestion({ ...algebraQuestion, text }, 'two-ways', 'Mathematics');
      expect(view.secondStrategy, text).toMatch(expected);
    }
  });


  it('creates a distinct error-detective claim while preserving common answer units', () => {
    const cases = [
      ['$2', '$3'],
      ['53 cm', '54 cm'],
      ['24 cm³', '25 cm³'],
      ['4.25', '4.26'],
      ['1,200', '1,201'],
    ] as const;

    for (const [answer, expectedClaim] of cases) {
      const view = presentPracticeQuestion({
        ...algebraQuestion,
        text: 'A calculation question',
        answer,
      }, 'error-detective', 'Mathematics');
      expect(view.learnerClaim, answer).toBe(expectedClaim);
      expect(view.learnerClaim).not.toBe(answer);
    }
  });

  it('does not invent numeric claims for clock-time answers', () => {
    const view = presentPracticeQuestion({
      ...algebraQuestion,
      text: 'A lesson starts at 9:15 am and lasts 45 minutes. When does it end?',
      answer: '10:00 am',
    }, 'error-detective', 'Time');
    expect(view.learnerClaim).toBeNull();
    expect(view.prompt).toContain('When does it end?');
    expect(view.methodTask).toMatch(/inspect the worked steps/i);
  });

});
