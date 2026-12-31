import { createSeededRandom } from './random';
import { measurementGeometryTemplates } from './measurementGeometry';
import { numberAlgebraTemplates } from './numberAlgebra';
import { statisticsTemplates } from './statistics';
import type { CurriculumRow, LegacyQuestion, LegacyTemplate } from './types';

export const LEGACY_TEMPLATES: readonly LegacyTemplate[] = [
  ...numberAlgebraTemplates,
  ...measurementGeometryTemplates,
  ...statisticsTemplates,
];

export const LEGACY_TEMPLATE_IDS = LEGACY_TEMPLATES.map((template) => template.id);

function matchesTopic(row: CurriculumRow, template: LegacyTemplate): boolean {
  const topic = row.topic.toLowerCase();
  const subStrand = (row.sub_strand ?? '').toLowerCase();
  if (template.id === 'whole-add-sub') {
    return topic.includes('addition and subtraction') && !subStrand.includes('fraction') && !subStrand.includes('decimal');
  }
  if (template.id === 'whole-mul-div') {
    return topic.includes('four operations') || topic.includes('multiplication and division') && !subStrand.includes('fraction') && !subStrand.includes('decimal');
  }
  if (template.id === 'fractions-add-like') {
    return topic.includes('fraction') || subStrand.includes('fraction');
  }
  if (template.id === 'decimals-add-sub') return topic.includes('addition and subtraction') && subStrand.includes('decimal');
  if (template.id === 'decimals-times-ten') return topic.includes('multiplication and division') && subStrand.includes('decimal');
  if (template.id === 'triangle-area') return topic.includes('area of triangle');
  if (template.id === 'rectangle-perimeter' || template.id === 'rectangle-area') return topic.includes('area and perimeter');
  if (template.id === 'triangle-properties') return topic.includes('triangle');
  if (template.id === 'special-quadrilaterals') {
    return topic.includes('parallelogram') || topic.includes('rhombus') || topic.includes('trapezium') || topic.includes('special quadrilaterals');
  }
  if (template.id === 'circle-geometry') return topic.includes('area and circumference of circle');
  if (template.id === 'data-representation') return row.content_strand === 'Statistics' && !topic.includes('average');
  return topic.includes(template.topic.toLowerCase());
}

export function selectLegacyTemplate(row: CurriculumRow): LegacyTemplate | null {
  if (row.content_strand === 'Number and Algebra' && row.topic.toLowerCase() === 'algebra') {
    return LEGACY_TEMPLATES.find((template) => template.id === 'algebra-solve') ?? null;
  }
  if (row.content_strand === 'Number and Algebra' && row.topic.toLowerCase() === 'money') {
    return LEGACY_TEMPLATES.find((template) => template.id === 'money') ?? null;
  }
  if (row.content_strand === 'Measurement and Geometry') {
    if (row.topic.toLowerCase().includes('length') && !row.topic.toLowerCase().includes('perimeter')) {
      return LEGACY_TEMPLATES.find((template) => template.id === 'length-add') ?? null;
    }
  }
  return LEGACY_TEMPLATES.find((template) => template.strand === row.content_strand && matchesTopic(row, template)) ?? null;
}

export function generateLegacyQuestion(row: CurriculumRow, seed: number): LegacyQuestion | null {
  const template = selectLegacyTemplate(row);
  if (!template) return null;
  return template.generate(row, createSeededRandom(seed));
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
