import { generateQuestion, checkAnswer } from '../shared/questionGenerator';
import type { CurriculumRow } from '../shared/questionGenerator';
import curriculum from '../data/curriculum.json';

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
  it('produces a valid, checkable question for every covered curriculum row', () => {
    const uncovered: string[] = [];
    let covered = 0;
    for (const row of rows) {
      const q = generateQuestion(row as unknown as CurriculumRow);
      if (q === null) {
        uncovered.push(`P${row.level} ${row.pathway} ${row.objective_code} - ${row.topic}`);
        continue;
      }
      covered += 1;
      expect(q.text.trim().length).toBeGreaterThan(0);
      expect(['easy', 'medium', 'hard']).toContain(q.difficulty);
      expect(q.steps.length).toBeGreaterThanOrEqual(2);
      expect(q.steps.length).toBeLessThanOrEqual(4);
      expect(checkAnswer(q, q.answer)).toBe(true);
    }
    console.log(`Covered rows: ${covered}`);
    console.log(`Uncovered rows: ${uncovered.length}`);
    if (uncovered.length > 0) {
      console.log('Uncovered:');
      for (const u of uncovered) console.log('  - ' + u);
    }
  });

  it('checker marks a right answer correct and a wrong answer incorrect', () => {
    const row = rows.find((r) => r.topic.toLowerCase().includes('addition and subtraction') && !r.topic.toLowerCase().includes('fraction'))!;
    const q = generateQuestion(row as unknown as CurriculumRow)!;
    expect(checkAnswer(q, q.answer)).toBe(true);
    expect(checkAnswer(q, '__wrong__')).toBe(false);
  });
});
