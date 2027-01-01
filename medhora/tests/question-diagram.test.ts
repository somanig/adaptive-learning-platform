import { describe, expect, it } from 'vitest';
import {
  DIAGRAM_LIMITS,
  describeDiagram,
  differenceBarModel,
  equalGroupsPicture,
  fractionPartsPicture,
  fractionSumBars,
  ratioBars,
  readQuestionDiagram,
  sharedIntoGroupsBarModel,
  sumBarModel,
  type QuestionDiagram,
} from '../shared/questionDiagram';
import { generateQuestion, type CurriculumRow } from '../shared/questionGenerator';

function row(overrides: Partial<CurriculumRow>): CurriculumRow {
  return {
    subject: 'mathematics',
    level: 4,
    pathway: 'standard',
    content_strand: 'Number and Algebra',
    sub_strand: null,
    topic: 'Addition and Subtraction',
    objective_code: 'synthetic-01',
    objective_text: 'Synthetic objective',
    ...overrides,
  };
}

const builders: [string, QuestionDiagram | null][] = [
  ['sum bar model', sumBarModel(8, 5)],
  ['difference bar model', differenceBarModel(13, 5)],
  ['fraction sum bars', fractionSumBars(1, 4, 2)],
  ['ratio bars', ratioBars(3, 2, 25)],
  ['equal groups picture', equalGroupsPicture(4, 3)],
  ['shared into groups bar model', sharedIntoGroupsBarModel(4, 12)],
  ['fraction parts picture', fractionPartsPicture(2, 5)],
];

describe('question diagrams are built from numbers', () => {
  it.each(builders)('round trips the %s through the reader', (_name, diagram) => {
    expect(diagram).not.toBeNull();
    expect(readQuestionDiagram(diagram)).toEqual(diagram);
  });

  it('keeps the whole unknown in a part-whole bar model', () => {
    const diagram = sumBarModel(8, 5);
    expect(diagram?.rows[0]?.braceLabel).toBe('?');
    expect(diagram?.rows[0]?.segments.map((segment) => segment.label)).toEqual(['8', '5']);
    expect(diagram?.rows[0]?.segments.map((segment) => segment.tone)).toEqual(['known', 'known']);
  });

  it('marks the missing part rather than the answer in a difference model', () => {
    const diagram = differenceBarModel(13, 5);
    expect(diagram?.rows[0]?.braceLabel).toBe('13');
    expect(diagram?.rows[0]?.segments[1]?.tone).toBe('unknown');
    expect(diagram?.rows[0]?.segments[1]?.label).toBeNull();
  });

  it('writes no total in an equal-groups picture', () => {
    const diagram = equalGroupsPicture(4, 3);
    expect(JSON.stringify(diagram)).not.toContain('12');
    expect(readQuestionDiagram(diagram)).toEqual(diagram);
  });

  it.each([
    ['a zero part', sumBarModel(0, 5)],
    ['a fractional part', sumBarModel(2.5, 5)],
    ['a part above the drawing limit', sumBarModel(DIAGRAM_LIMITS.segmentUnits + 1, 5)],
    ['an empty difference', differenceBarModel(7, 7)],
    ['a known part larger than the whole', differenceBarModel(4, 9)],
    ['one fraction bar', fractionSumBars(1, 1, 1)],
    ['a numerator larger than the denominator', fractionSumBars(5, 4, 0)],
    ['a zero ratio part', ratioBars(0, 2, 20)],
    ['too many picture groups', equalGroupsPicture(DIAGRAM_LIMITS.groups + 1, 2)],
    ['too many shapes in a group', equalGroupsPicture(2, DIAGRAM_LIMITS.shapesPerGroup + 1)],
    ['too many shared groups', sharedIntoGroupsBarModel(DIAGRAM_LIMITS.segmentsPerRow + 1, 100)],
    ['too many fraction parts', fractionPartsPicture(1, DIAGRAM_LIMITS.parts + 1)],
    ['more shaded parts than parts', fractionPartsPicture(6, 5)],
  ])('refuses to draw %s', (_name, diagram) => {
    expect(diagram).toBeNull();
  });
});

describe('reading a diagram from untrusted data', () => {
  const valid = sumBarModel(2, 3);

  it.each([
    ['a string', 'bar_model'],
    ['an array', []],
    ['a missing diagram', undefined],
    ['an unknown kind', { kind: 'pie_chart', caption: 'Pie' }],
    ['a missing caption', { kind: 'bar_model', rows: valid?.rows }],
    ['a caption above the limit', { kind: 'bar_model', caption: 'x'.repeat(DIAGRAM_LIMITS.captionLength + 1), rows: valid?.rows }],
    ['no rows', { kind: 'bar_model', caption: 'Empty', rows: [] }],
    ['too many rows', { kind: 'bar_model', caption: 'Rows', rows: Array.from({ length: DIAGRAM_LIMITS.rows + 1 }, () => valid?.rows[0]) }],
    ['too many segments', {
      kind: 'bar_model',
      caption: 'Segments',
      rows: [{ label: null, braceLabel: null, segments: Array.from({ length: DIAGRAM_LIMITS.segmentsPerRow + 1 }, () => ({ units: 1, label: null, tone: 'known' })) }],
    }],
    ['a zero-width segment', {
      kind: 'bar_model',
      caption: 'Segments',
      rows: [{ label: null, braceLabel: null, segments: [{ units: 0, label: null, tone: 'known' }] }],
    }],
    ['an unknown tone', {
      kind: 'bar_model',
      caption: 'Segments',
      rows: [{ label: null, braceLabel: null, segments: [{ units: 1, label: null, tone: 'guess' }] }],
    }],
    ['an over-long segment label', {
      kind: 'bar_model',
      caption: 'Segments',
      rows: [{ label: null, braceLabel: null, segments: [{ units: 1, label: 'x'.repeat(DIAGRAM_LIMITS.labelLength + 1), tone: 'known' }] }],
    }],
    ['an unknown picture layout', { kind: 'picture', layout: 'spiral', caption: 'Spiral' }],
    ['too few fraction parts', { kind: 'picture', layout: 'parts', caption: 'Parts', parts: 1, shadedParts: 0, label: null }],
    ['more shaded parts than parts', { kind: 'picture', layout: 'parts', caption: 'Parts', parts: 4, shadedParts: 5, label: null }],
    ['an unknown shape', { kind: 'picture', layout: 'groups', caption: 'Groups', shape: 'star', groups: [{ count: 2, label: null }] }],
    ['no groups', { kind: 'picture', layout: 'groups', caption: 'Groups', shape: 'circle', groups: [] }],
    ['too many groups', {
      kind: 'picture', layout: 'groups', caption: 'Groups', shape: 'circle',
      groups: Array.from({ length: DIAGRAM_LIMITS.groups + 1 }, () => ({ count: 1, label: null })),
    }],
    ['an empty group', { kind: 'picture', layout: 'groups', caption: 'Groups', shape: 'circle', groups: [{ count: 0, label: null }] }],
  ])('drops %s', (_name, value) => {
    expect(readQuestionDiagram(value)).toBeNull();
  });

  it('keeps only the fields it draws', () => {
    const parsed = readQuestionDiagram({
      ...valid,
      extra: 'ignored',
      rows: [{ ...valid?.rows[0], hiddenScript: '<script>alert(1)</script>' }],
    });
    expect(parsed).toEqual(valid);
    expect(JSON.stringify(parsed)).not.toContain('hiddenScript');
  });

  it('describes itself for screen readers', () => {
    const description = describeDiagram(sumBarModel(8, 5)!);
    expect(description).toContain('Bar model');
    expect(description).toContain('total unknown');
    expect(description).toContain('Find the whole');
  });
});

describe('generated questions carry drawings that survive the reader', () => {
  const rows: CurriculumRow[] = [
    row({ level: 2, topic: 'Addition and Subtraction' }),
    row({ level: 4, topic: 'Multiplication and Division' }),
    row({ level: 4, topic: 'Fraction of a Whole' }),
    row({ level: 6, topic: 'Ratio' }),
  ];

  it.each(rows.map((curriculumRow) => [curriculumRow.topic, curriculumRow] as const))(
    'draws %s questions from the numbers in the question',
    (_topic, curriculumRow) => {
      let drawn = 0;
      for (let index = 0; index < 40; index += 1) {
        const question = generateQuestion(curriculumRow);
        if (!question?.diagram) continue;
        drawn += 1;
        expect(readQuestionDiagram(question.diagram)).toEqual(question.diagram);
      }
      expect(drawn).toBeGreaterThan(0);
    },
  );
});
