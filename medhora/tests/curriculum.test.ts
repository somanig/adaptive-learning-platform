import p1 from '../data/curriculum-p1.json';
import p2 from '../data/curriculum-p2.json';
import p3 from '../data/curriculum-p3.json';
import p4 from '../data/curriculum-p4.json';
import p5s from '../data/curriculum-p5-standard.json';
import p5f from '../data/curriculum-p5-foundation.json';
import p6 from '../data/curriculum-p6.json';

const data = [...p1, ...p2, ...p3, ...p4, ...p5s, ...p5f, ...p6];

type Row = {
  subject: string;
  level: number;
  pathway: string;
  content_strand: string;
  sub_strand: string | null;
  topic: string;
  objective_code: string;
  objective_text: string;
  notes: string | null;
};

const rows = data as Row[];

describe('curriculum data import', () => {
  it('has rows for every level 1 to 6', () => {
    for (let level = 1; level <= 6; level += 1) {
      expect(rows.some((r) => r.level === level)).toBe(true);
    }
  });

  it('has both standard and foundation rows for P5 and P6', () => {
    for (const level of [5, 6]) {
      expect(rows.some((r) => r.level === level && r.pathway === 'standard')).toBe(true);
      expect(rows.some((r) => r.level === level && r.pathway === 'foundation')).toBe(true);
    }
  });

  it('includes all three content strands from the syllabus', () => {
    const strands = new Set(rows.map((r) => r.content_strand));
    expect(strands.has('Number and Algebra')).toBe(true);
    expect(strands.has('Measurement and Geometry')).toBe(true);
    expect(strands.has('Statistics')).toBe(true);
  });

  it('has no empty objective_text', () => {
    expect(rows.every((r) => r.objective_text.trim().length > 0)).toBe(true);
  });

  it('uses subject mathematics for every row', () => {
    expect(rows.every((r) => r.subject === 'mathematics')).toBe(true);
  });

  it('prints a summary table of rows per level and pathway', () => {
    const summary: Record<string, number> = {};
    for (const r of rows) {
      const key = `P${r.level} ${r.pathway}`;
      summary[key] = (summary[key] ?? 0) + 1;
    }
    console.table(summary);
    console.log(`Total rows: ${rows.length}`);
    expect(rows.length).toBeGreaterThan(0);
  });
});
