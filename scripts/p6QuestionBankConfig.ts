import type { MathMicroTopic } from '../src/data/mathTopicCatalog';
import type { MathStrand, Pathway, VisualModelType } from '../src/types/domain';

/**
 * Every official P6 Standard/Foundation micro-topic must have a suitable
 * instructional template before its question-bank drafts can be generated.
 * Templates supply structure only; topic learning focus and provenance come
 * from the canonical micro-topic catalogue.
 */
export const P6_QUESTIONS_PER_PURPOSE_PER_LEVEL = 5;
export const P6_QUESTIONS_PER_INTERNAL_LEVEL = 20;
export const P6_CANDIDATE_QUESTIONS_PER_PURPOSE_PER_LEVEL = 20;

export function selectP6RuntimeQuestions<T extends { purpose: string }>(candidates: readonly T[]): T[] {
  const purposes = ['guided_practice', 'independent_check', 'transfer', 'retention_check'];
  return purposes.flatMap((purpose) => {
    const group = candidates.filter((question) => question.purpose === purpose);
    if (group.length !== P6_CANDIDATE_QUESTIONS_PER_PURPOSE_PER_LEVEL) {
      throw new Error(`P6 runtime selection requires ${P6_CANDIDATE_QUESTIONS_PER_PURPOSE_PER_LEVEL} ${purpose} candidates per internal level; found ${group.length}.`);
    }
    const selected = group.filter((_, index) => index % 4 === 0);
    if (selected.length !== P6_QUESTIONS_PER_PURPOSE_PER_LEVEL) {
      throw new Error(`P6 runtime selection expected ${P6_QUESTIONS_PER_PURPOSE_PER_LEVEL} ${purpose} questions; found ${selected.length}.`);
    }
    return selected;
  });
}

export const P6_QUESTION_BANK_TEMPLATE_IDS: Readonly<Record<string, string>> = {
  // P6 Standard — Number and Algebra
  'sg-math-p6-fraction-divide': 'p6s_frp_connect',
  'sg-math-p6-percentage-reverse': 'p6s_frp_connect',
  'sg-math-p6-percentage-change': 'p6s_frp_connect',
  'sg-math-p6-ratio-basics': 'p6s_frp_connect',
  'sg-math-p6-ratio-sharing': 'p6s_frp_connect',
  'sg-math-p6-ratio-relations': 'p6s_frp_connect',
  'sg-math-p6-algebra-unknown': 'p6s_algebra_intro',
  'sg-math-p6-algebra-simplify': 'p6s_algebra_intro',
  'sg-math-p6-algebra-equations': 'p6s_algebra_intro',

  // P6 Standard — Measurement, Geometry and Statistics
  'sg-math-p6-circle': 'p6s_circles_area_circ',
  'sg-math-p6-composite-circle': 'p6s_circles_area_circ',
  'sg-math-p6-volume-unknown': 'p6s_volume_roots',
  'sg-math-p6-composite-angles': 'p6s_composite_quad_angles',
  'sg-math-p6-average': 'p6f_pie_charts',

  // P6 Foundation — Number and Algebra
  'sg-math-p6f-frac-div': 'p6f_frac_division',
  'sg-math-p6f-frac-divide': 'p6f_frac_ops',
  'sg-math-p6f-decimal': 'p6f_dec_mult_div',
  'sg-math-p6f-percent': 'p6s_frp_connect',

  // P6 Foundation — Measurement, Geometry and Statistics
  'sg-math-p6f-triangle-area': 'p6f_area_triangle',
  'sg-math-p6f-volume': 'p6f_volume_tank',
  'sg-math-p6f-triangle-geometry': 'p6f_rect_sq_tri',
  'sg-math-p6f-pie': 'p6f_pie_charts',
  'sg-math-p6f-average': 'p6f_pie_charts',
};

export function getP6MathStrand(topic: MathMicroTopic): MathStrand {
  if (topic.strand === 'Measurement and Geometry') return 'Measurement & Geometry';
  if (topic.strand === 'Statistics') return 'Data Analysis';
  if (topic.subStrand === 'Algebra') return 'Algebra';
  if (topic.subStrand === 'Whole Numbers') return 'Whole Numbers';
  if (topic.subStrand === 'Fractions' || topic.subStrand === 'Decimals') return 'Fractions & Decimals';
  return 'Ratio & Percentage';
}

export function getP6VisualType(
  topic: MathMicroTopic,
  templateFallback: VisualModelType,
): VisualModelType {
  if (topic.subStrand === 'Algebra') return 'algebra_balance';
  if (topic.subStrand === 'Fractions') return 'fraction_strips';
  if (topic.subStrand === 'Ratio') return 'ratio_scaler';
  if (topic.subStrand === 'Percentage') return 'percent_grid';
  if (topic.strand === 'Measurement and Geometry') {
    return topic.subStrand === 'Geometry' ? 'angle_dial' : 'area_grid';
  }
  if (topic.strand === 'Statistics') return 'bar_model';
  return templateFallback;
}

export function getP6GeneratedObjectiveIdentity(
  topicId: string,
  pathway: Pathway,
): { id: string; code: string } {
  const prefix = pathway === 'Foundation' ? 'p6f' : 'p6s';
  const slug = topicId.replace(/^sg-math-/, '').replace(/[^a-z0-9]+/gi, '_');
  const codeSlug = topicId.replace(/^sg-math-/, '').toUpperCase().replace(/[^A-Z0-9]+/g, '-');
  return {
    id: `${prefix}_bank_${slug}`,
    code: `${prefix.toUpperCase()}-QB-${codeSlug}`,
  };
}

/** Recognise all supported P6 authoring folder prefixes, including Foundation. */
export function isP6QuestionBankSourcePath(relativePath: string): boolean {
  const normalized = relativePath.replace(/\\/g, '/');
  return normalized.startsWith('p6-') || normalized.startsWith('p6s-') || normalized.startsWith('p6f-');
}
