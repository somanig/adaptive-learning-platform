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
    expect(view.prompt).toMatch(/check the claim/i);
    expect(algebraQuestion.answer).toBe('7');
  });

  it('reframes algebra as a real-world unknown-number problem', () => {
    const view = presentPracticeQuestion(algebraQuestion, 'real-world', 'Algebra');
    expect(view.prompt).toMatch(/number is increased by 5/i);
    expect(view.prompt).toMatch(/make 12/i);
  });

  it('offers a second strategy for compare-method practice', () => {
    const view = presentPracticeQuestion(algebraQuestion, 'two-ways', 'Algebra');
    expect(view.secondStrategy).toMatch(/inverse operation|different way|representation/i);
    expect(view.hint).toMatch(/different representation/i);
  });

  it('keeps a topic-specific reasoning hint for non-algebra visual practice', () => {
    const view = presentPracticeQuestion({
      ...algebraQuestion,
      text: 'A rectangle is 4 cm long and 3 cm wide. Find its area.',
    }, 'visual', 'Area and Perimeter');
    expect(view.visualModel).toMatchObject({ kind: 'reasoning-map' });
    expect(view.hint).toMatch(/organise the known information/i);
  });
});
