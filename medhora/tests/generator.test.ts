import { generateQuestion, checkAnswer } from '../shared/questionGenerator';
import type { CurriculumRow } from '../shared/questionGenerator';
import p1 from '../data/curriculum-p1.json';
import p2 from '../data/curriculum-p2.json';
import p3 from '../data/curriculum-p3.json';
import p4 from '../data/curriculum-p4.json';
import p5s from '../data/curriculum-p5-standard.json';
import p5f from '../data/curriculum-p5-foundation.json';
import p6 from '../data/curriculum-p6.json';

const curriculum = [...p1, ...p2, ...p3, ...p4, ...p5s, ...p5f, ...p6];

type Row = {
  subject: string;
  level: number;
  pathway: string;
  content_strand: string;
  sub_strand: string | null;
  topic: string;
  objective_code: string;
  objective_text: string;
};

const rows = curriculum as Row[];

describe('question generator', () => {
  it('produces ten valid, checkable questions for every curriculum row', () => {
    const uncovered: string[] = [];
    let generated = 0;
    for (const row of rows) {
      for (let sample = 0; sample < 10; sample += 1) {
        const q = generateQuestion(row as unknown as CurriculumRow);
        if (q === null) {
          uncovered.push(`P${row.level} ${row.pathway} ${row.objective_code} - ${row.topic}`);
          continue;
        }
        generated += 1;
        expect(q.text.trim().length).toBeGreaterThan(0);
        expect(['easy', 'medium', 'hard']).toContain(q.difficulty);
        expect(q.steps.length).toBeGreaterThanOrEqual(2);
        expect(q.steps.length).toBeLessThanOrEqual(4);
        expect(checkAnswer(q, q.answer)).toBe(true);
        if (q.format === 'multiple_choice') {
          expect(q.choices).toBeDefined();
          expect(q.choices).toContain(q.answer);
          expect(q.choices?.length).toBeGreaterThanOrEqual(2);
        }
      }
    }
    console.log(`Curriculum rows: ${rows.length}`);
    console.log(`Valid generated questions: ${generated}`);
    console.log(`Uncovered generations: ${uncovered.length}`);
    expect(rows.length).toBe(288);
    expect(uncovered).toEqual([]);
    expect(generated).toBe(rows.length * 10);
  });

  it('generates solve-for-x algebra questions for every Primary 6 Standard Algebra objective', () => {
    const algebraRows = rows.filter((row) => row.level === 6 && row.pathway === 'standard' && row.topic === 'Algebra');
    expect(algebraRows.length).toBeGreaterThan(0);
    for (const row of algebraRows) {
      for (let sample = 0; sample < 10; sample += 1) {
        const question = generateQuestion(row as unknown as CurriculumRow);
        expect(question).not.toBeNull();
        expect(question?.text).toMatch(/solve for x/i);
        expect(question?.text).toMatch(/\bx\b/i);
        expect(checkAnswer(question!, question!.answer)).toBe(true);
      }
    }
  });

  it('uses a chart or table reading question for graph and table curriculum topics', () => {
    const graphRows = rows.filter((row) =>
      row.content_strand === 'Statistics' &&
      !row.topic.toLowerCase().includes('average')
    );
    expect(graphRows.length).toBeGreaterThan(0);
    for (const row of graphRows) {
      const question = generateQuestion(row as unknown as CurriculumRow);
      expect(question).not.toBeNull();
      expect(question?.text).toMatch(/picture graph|bar graph|pie chart|line graph|data table/i);
      expect(checkAnswer(question!, question!.answer)).toBe(true);
    }
  });

  it('does not use a perimeter-only question for an area-of-triangle objective', () => {
    const triangleRows = rows.filter((row) => row.topic.toLowerCase().includes('area of triangle'));
    expect(triangleRows.length).toBeGreaterThan(0);
    for (const row of triangleRows) {
      const question = generateQuestion(row as unknown as CurriculumRow);
      expect(question?.text).toMatch(/triangle/i);
      expect(question?.text).toMatch(/area/i);
      expect(question?.text).not.toMatch(/perimeter/i);
    }
  });

  it('routes addition and subtraction objectives to their fraction or decimal strand', () => {
    const specialisedRows = rows.filter((row) =>
      row.topic.toLowerCase().includes('addition and subtraction') &&
      (row.sub_strand?.toLowerCase().includes('fraction') || row.sub_strand?.toLowerCase().includes('decimal'))
    );
    expect(specialisedRows.length).toBeGreaterThan(0);
    for (const row of specialisedRows) {
      const question = generateQuestion(row as unknown as CurriculumRow);
      expect(question).not.toBeNull();
      if (row.sub_strand?.toLowerCase().includes('fraction')) {
        expect(question?.text).toMatch(/\d+\/\d+/);
      } else {
        expect(question?.text).toMatch(/\d+\.\d+/);
      }
    }
  });

  it('routes decimal multiplication and division objectives to decimal questions', () => {
    const decimalRows = rows.filter((row) =>
      row.topic.toLowerCase().includes('multiplication and division') &&
      row.sub_strand?.toLowerCase().includes('decimal')
    );
    expect(decimalRows.length).toBeGreaterThan(0);
    for (const row of decimalRows) {
      const question = generateQuestion(row as unknown as CurriculumRow);
      expect(question?.text).toMatch(/\d+\.\d+/);
    }
  });

  it('checker marks a right answer correct and a wrong answer incorrect', () => {
    const row = rows.find((r) => r.topic.toLowerCase().includes('addition and subtraction') && !r.topic.toLowerCase().includes('fraction'))!;
    const q = generateQuestion(row as unknown as CurriculumRow)!;
    expect(checkAnswer(q, q.answer)).toBe(true);
    expect(checkAnswer(q, '__wrong__')).toBe(false);
  });
});
