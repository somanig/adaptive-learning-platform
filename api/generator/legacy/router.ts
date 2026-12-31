import { createSeededRandom } from './random';
import { measurementGeometryTemplates } from './measurementGeometry';
import { numberAlgebraTemplates } from './numberAlgebra';
import { statisticsTemplates } from './statistics';
import type { CurriculumRow, LegacyQuestion, LegacyTemplate, RandomSource } from './types';

export const LEGACY_TEMPLATES: readonly LegacyTemplate[] = [
  ...numberAlgebraTemplates,
  ...measurementGeometryTemplates,
  ...statisticsTemplates,
];

export const LEGACY_TEMPLATE_IDS = LEGACY_TEMPLATES.map((template) => template.id);

function byId(id: string): LegacyTemplate {
  const template = LEGACY_TEMPLATES.find((item) => item.id === id);
  if (!template) throw new Error(`Legacy generator template is missing: ${id}`);
  return template;
}

function choose(random: RandomSource, ids: readonly string[]): LegacyTemplate {
  return byId(ids[random(0, ids.length - 1)]!);
}

function selectNumberAlgebra(row: CurriculumRow, random: RandomSource): LegacyTemplate | null {
  const topic = row.topic.toLowerCase();
  const subStrand = (row.sub_strand ?? '').toLowerCase();

  if (topic === 'algebra') return byId('algebra-solve');
  if (topic === 'money') return byId('money');

  if (topic.includes('four operations')) {
    if (subStrand.includes('decimal')) return choose(random, ['decimals-add-sub', 'decimals-times-ten']);
    if (subStrand.includes('fraction')) {
      return row.level >= 5 ? byId('mixed-numbers') : byId('fractions-add-like');
    }
    return choose(random, ['whole-add-sub', 'whole-mul-div']);
  }

  if (topic.includes('addition and subtraction')) {
    if (subStrand.includes('decimal')) return byId('decimals-add-sub');
    if (subStrand.includes('fraction')) return byId('fractions-add-like');
    return byId('whole-add-sub');
  }

  if (topic.includes('multiplication and division')) {
    if (subStrand.includes('decimal')) return byId('decimals-times-ten');
    if (subStrand.includes('fraction')) return byId('fraction-of-set');
    return byId('whole-mul-div');
  }

  if (topic.includes('fraction of a whole')) return byId('fractions-add-like');
  if (topic.includes('fraction of a set')) return byId('fraction-of-set');
  if (topic.includes('mixed numbers')) return byId('mixed-numbers');
  if (topic.includes('equivalent fractions')) return byId('fractions-add-like');
  if (topic.includes('decimals up to')) return byId('decimal-fraction-convert');
  if (topic.includes('percentage')) return byId('percentage-of');
  if (topic.includes('rate')) return byId('rate-speed');
  if (topic.includes('ratio')) return byId('ratio-divide');

  if (topic.includes('numbers up to') && !topic.includes('fraction')) {
    return choose(random, ['whole-add-sub', 'whole-mul-div']);
  }

  if (topic.includes('factors and multiples')) return byId('factors-multiples');
  if (topic.includes('fraction and division')) return byId('fraction-of-set');
  if (topic.includes('concepts of fractions')) return byId('fractions-add-like');
  return null;
}

function selectMeasurementGeometry(row: CurriculumRow): LegacyTemplate | null {
  const topic = row.topic.toLowerCase();

  if (topic.includes('length') && !topic.includes('perimeter')) return byId('length-add');
  if (topic.includes('area of triangle')) return byId('triangle-area');
  if (topic.includes('area and perimeter')) return byId('rectangle-area');
  if (topic.includes('volume')) return byId('cuboid-volume');
  if (topic.includes('angles')) return byId('straight-line-angles');
  if (topic.includes('time')) return byId('time-conversion');
  if (topic.includes('2d shapes')) return byId('2d-shapes');
  if (topic.includes('3d shapes')) return byId('3d-shapes');
  if (topic.includes('perpendicular and parallel')) return byId('parallel-perpendicular');
  if (topic.includes('rectangle and square')) return byId('rectangle-square-properties');
  if (topic.includes('line symmetry')) return byId('line-symmetry');
  if (topic.includes('nets')) return byId('3d-nets');
  if (topic.includes('triangle')) return byId('triangle-properties');
  if (
    topic.includes('parallelogram') ||
    topic.includes('rhombus') ||
    topic.includes('trapezium') ||
    topic.includes('special quadrilaterals')
  ) return byId('special-quadrilaterals');
  if (topic.includes('area and circumference of circle')) return byId('circle-geometry');
  return null;
}

function selectStatistics(row: CurriculumRow): LegacyTemplate | null {
  const topic = row.topic.toLowerCase();
  if (topic.includes('average')) return byId('average');
  if (
    topic.includes('picture graph') ||
    topic.includes('bar graph') ||
    topic.includes('pie chart') ||
    topic.includes('line graph') ||
    topic.includes('table')
  ) return byId('data-representation');
  return null;
}

export function selectLegacyTemplate(row: CurriculumRow, random: RandomSource): LegacyTemplate | null {
  if (row.content_strand === 'Number and Algebra') return selectNumberAlgebra(row, random);
  if (row.content_strand === 'Measurement and Geometry') {
    if (row.topic.toLowerCase().includes('area and perimeter') && row.objective_text.toLowerCase().includes('perimeter')) {
      return random(0, 1) === 0 ? byId('rectangle-perimeter') : byId('rectangle-area');
    }
    return selectMeasurementGeometry(row);
  }
  if (row.content_strand === 'Statistics') return selectStatistics(row);
  return null;
}

export function generateLegacyQuestion(row: CurriculumRow, seed: number): LegacyQuestion | null {
  const random = createSeededRandom(seed);
  const template = selectLegacyTemplate(row, random);
  return template ? template.generate(row, random) : null;
}

export function supportedLegacyTopics(): string[] {
  return [
    'Numbers up to 100',
    'Numbers up to 1000',
    'Numbers up to 10 000',
    'Numbers up to 100 000',
    'Numbers up to 10 million',
    'Addition and Subtraction',
    'Multiplication and Division',
    'Money',
    'Fraction of a Whole',
    'Fraction of a Set',
    'Mixed Numbers and Improper Fractions',
    'Equivalent fractions',
    'Addition and Subtraction (fractions)',
    'Four Operations (fractions)',
    'Fraction and Division',
    'Concepts of Fractions',
    'Four Operations',
    'Decimals up to 3 decimal places',
    'Addition and Subtraction (decimals)',
    'Multiplication and Division (decimals)',
    'Percentage',
    'Rate',
    'Ratio',
    'Algebra',
    'Length',
    'Time',
    'Area and Perimeter',
    'Area of Triangle',
    'Volume of Cube and Cuboid',
    'Angles',
    'Average',
    'Tables, Line Graphs and Pie Charts',
    'Bar Graphs',
    'Picture Graphs',
  ];
}
