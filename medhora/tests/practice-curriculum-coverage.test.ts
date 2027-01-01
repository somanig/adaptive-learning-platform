import { describe, expect, it } from 'vitest';
import {
  practiceMethods,
  presentPracticeQuestion,
  type PracticeQuestion,
} from '../src/lib/practiceMethods';

const baseQuestion: PracticeQuestion = {
  text: 'What is 8 + 7?',
  format: 'numeric',
  answer: '15',
  steps: ['Start with 8 and add 7.', '8 + 7 = 15.'],
  difficulty: 'medium',
  misconceptionTag: 'addition_fact',
};

// Representative formats drawn from the Primary 1–6 curriculum strands.
// The method layer must remain usable even when a question has no specialised
// visual-model or alternative-strategy parser yet.
const curriculumSamples: Array<{ strand: string; topic: string; question: PracticeQuestion }> = [
  { strand: 'Number and Algebra', topic: 'Whole Numbers', question: baseQuestion },
  { strand: 'Number and Algebra', topic: 'Money', question: { ...baseQuestion, text: 'A toy costs $3. How much change is there from $5?', answer: '$2' } },
  { strand: 'Number and Algebra', topic: 'Fractions', question: { ...baseQuestion, text: 'What is 3/4 of 20?', answer: '15' } },
  { strand: 'Number and Algebra', topic: 'Decimals', question: { ...baseQuestion, text: 'What is 2.5 + 1.75?', answer: '4.25' } },
  { strand: 'Number and Algebra', topic: 'Ratio', question: { ...baseQuestion, text: 'Divide 30 in the ratio 2:3. What is the first part?', answer: '12' } },
  { strand: 'Number and Algebra', topic: 'Percentage', question: { ...baseQuestion, text: 'What is 25% of 80?', answer: '20' } },
  { strand: 'Measurement and Geometry', topic: 'Length', question: { ...baseQuestion, text: 'A ribbon is 35 cm long. Another is 18 cm long. What is their total length?', answer: '53 cm' } },
  { strand: 'Measurement and Geometry', topic: 'Time', question: { ...baseQuestion, text: 'A lesson starts at 9:15 am and lasts 45 minutes. When does it end?', answer: '10:00 am' } },
  { strand: 'Measurement and Geometry', topic: 'Area and Perimeter', question: { ...baseQuestion, text: 'A rectangle is 8 cm long and 5 cm wide. Find its perimeter.', answer: '26 cm' } },
  { strand: 'Measurement and Geometry', topic: 'Volume', question: { ...baseQuestion, text: 'A cuboid has length 4 cm, width 3 cm and height 2 cm. Find its volume.', answer: '24 cm³' } },
  { strand: 'Measurement and Geometry', topic: 'Angles', question: { ...baseQuestion, text: 'Two angles lie on a straight line. One angle is 65°. Find the other angle.', answer: '115°' } },
  { strand: 'Measurement and Geometry', topic: '2D Shapes', question: { ...baseQuestion, text: 'How many sides does a hexagon have?', answer: '6' } },
  { strand: 'Measurement and Geometry', topic: '3D Shapes', question: { ...baseQuestion, text: 'How many faces does a cube have?', answer: '6' } },
  { strand: 'Statistics', topic: 'Picture Graphs', question: { ...baseQuestion, text: 'A picture graph shows 4 apples on Monday and 6 on Tuesday. How many apples altogether?', answer: '10' } },
  { strand: 'Statistics', topic: 'Average', question: { ...baseQuestion, text: 'What is the average of 4, 7, 10?', answer: '7' } },
];

describe('curriculum-wide practice method coverage', () => {
  it('keeps all eight methods available across every representative curriculum topic', () => {
    expect(practiceMethods.map((method) => method.id)).toEqual([
      'visual', 'guided', 'independent', 'error-detective',
      'puzzle', 'real-world', 'two-ways', 'mastery',
    ]);

    for (const sample of curriculumSamples) {
      for (const method of practiceMethods) {
        const view = presentPracticeQuestion(sample.question, method.id, sample.topic);
        expect(view.prompt.trim(), `${sample.strand} / ${sample.topic} / ${method.id} prompt`).not.toBe('');
        expect(view.methodTask.trim(), `${sample.strand} / ${sample.topic} / ${method.id} task`).not.toBe('');
      }
    }
  });

  it('provides a visual explanation for every curriculum sample, using a safe reasoning fallback where needed', () => {
    for (const sample of curriculumSamples) {
      const view = presentPracticeQuestion(sample.question, 'visual', sample.topic);
      expect(view.visualModel, `${sample.strand} / ${sample.topic}`).not.toBeNull();
      expect(view.visualModel?.explanation.trim()).not.toBe('');
      expect(view.hint).toBe(view.visualModel?.explanation);
    }
  });

  it('provides a second strategy for every curriculum sample without changing its answer key', () => {
    for (const sample of curriculumSamples) {
      const originalAnswer = sample.question.answer;
      const view = presentPracticeQuestion(sample.question, 'two-ways', sample.topic);
      expect(view.secondStrategy, `${sample.strand} / ${sample.topic}`).toBeTruthy();
      expect(sample.question.answer).toBe(originalAnswer);
    }
  });

  it('keeps error-detective claims distinct from the correct numeric answer', () => {
    for (const sample of curriculumSamples.filter((item) => item.question.format === 'numeric')) {
      const view = presentPracticeQuestion(sample.question, 'error-detective', sample.topic);
      if (view.learnerClaim !== null) {
        expect(view.learnerClaim, `${sample.strand} / ${sample.topic}`).not.toBe(sample.question.answer);
      }
    }
  });
});
