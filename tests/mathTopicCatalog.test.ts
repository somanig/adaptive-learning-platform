import { describe, expect, it } from 'vitest';
import {
  MATH_TOPIC_CATALOG_COUNTS,
  SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG,
} from '../src/data/mathTopicCatalog';
import { toStudentFacingDifficulty } from '../src/lib/studentFacingDifficulty';
import { CURRICULUM_OBJECTIVES } from '../src/data/curriculum';

describe('Singapore primary mathematics topic catalogue', () => {
  it('contains granular official topics across all primary grades and pathways', () => {
    expect(MATH_TOPIC_CATALOG_COUNTS.total).toBeGreaterThan(70);
    for (const grade of ['P1','P2','P3','P4','P5','P6']) {
      expect(SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.some((topic) => topic.grade === grade)).toBe(true);
    }
    expect(SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.some((topic) => topic.grade === 'P5' && topic.pathway === 'Foundation')).toBe(true);
    expect(SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.some((topic) => topic.grade === 'P6' && topic.pathway === 'Standard')).toBe(true);
  });

  it('keeps official syllabus topics distinct from supplementary book extensions', () => {
    expect(MATH_TOPIC_CATALOG_COUNTS.official).toBeGreaterThan(60);
    expect(MATH_TOPIC_CATALOG_COUNTS.textbookSupportedExtensions).toBeGreaterThan(0);
    expect(MATH_TOPIC_CATALOG_COUNTS.enrichmentCandidates).toBeGreaterThan(0);
    expect(SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.filter((topic) => topic.scope === 'moe_official').every((topic) => Boolean(topic.officialSyllabusRef && topic.officialTopicId))).toBe(true);
    const canonicalAnchors = new Set(CURRICULUM_OBJECTIVES.map((objective) => objective.officialTopicId).filter((id): id is string => Boolean(id)));
    expect(SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.filter((topic) => topic.scope === 'moe_official').every((topic) => canonicalAnchors.has(topic.officialTopicId ?? ''))).toBe(true);
  });
});

describe('student-facing difficulty labels', () => {
  it('maps hidden internal levels into three non-numeric learner-facing bands', () => {
    expect([1,2,3].map(toStudentFacingDifficulty)).toEqual(['Basic','Basic','Basic']);
    expect([4,5,6,7].map(toStudentFacingDifficulty)).toEqual(['Medium','Medium','Medium','Medium']);
    expect([8,9,10].map(toStudentFacingDifficulty)).toEqual(['Expert','Expert','Expert']);
  });

  it('rejects invalid internal levels', () => {
    expect(() => toStudentFacingDifficulty(0)).toThrow();
    expect(() => toStudentFacingDifficulty(11)).toThrow();
  });
});
