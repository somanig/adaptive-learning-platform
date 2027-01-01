import { describe, expect, it } from 'vitest';
import p1 from '../data/curriculum-p1.json';
import p2 from '../data/curriculum-p2.json';
import p3 from '../data/curriculum-p3.json';
import p4 from '../data/curriculum-p4.json';
import p5s from '../data/curriculum-p5-standard.json';
import p5f from '../data/curriculum-p5-foundation.json';
import p6 from '../data/curriculum-p6.json';
import { generateQuestion, type CurriculumRow } from '../shared/questionGenerator';
import {
  practiceMethods,
  presentPracticeQuestion,
} from '../src/lib/practiceMethods';

const curriculumRows = [
  ...p1, ...p2, ...p3, ...p4, ...p5s, ...p5f, ...p6,
] as CurriculumRow[];

describe('real curriculum practice coverage', () => {
  it('generates usable questions for every official curriculum objective and all eight methods', () => {
    const unsupported: string[] = [];
    const unusable: string[] = [];

    for (const row of curriculumRows) {
      // Repeat generation to avoid treating a random template branch as a gap.
      let question = null;
      for (let attempt = 0; attempt < 5 && !question; attempt += 1) {
        question = generateQuestion(row);
      }
      const label = `P${row.level} ${row.pathway} / ${row.topic} / ${row.objective_code}`;
      if (!question) {
        unsupported.push(label);
        continue;
      }

      for (const method of practiceMethods) {
        const presentation = presentPracticeQuestion(question, method.id, row.topic);
        if (!presentation.prompt.trim() || !presentation.methodTask.trim()) {
          unusable.push(`${label} / ${method.id}`);
        }
      }
    }

    expect(
      unsupported,
      `No question template for ${unsupported.length} curriculum objectives:\\n${unsupported.join('\\n')}`,
    ).toEqual([]);
    expect(unusable).toEqual([]);
  });
});
