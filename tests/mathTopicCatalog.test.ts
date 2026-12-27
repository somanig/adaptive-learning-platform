import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MATH_TOPIC_CATALOG_COUNTS,
  SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG,
} from '../src/data/mathTopicCatalog';
import { CURRICULUM_OBJECTIVES } from '../src/data/curriculum';
import { toStudentFacingDifficulty } from '../src/lib/studentFacingDifficulty';

test('Singapore primary mathematics catalogue contains granular topics across all grades and pathways', () => {
  assert.ok(MATH_TOPIC_CATALOG_COUNTS.total > 70);
  for (const grade of ['P1','P2','P3','P4','P5','P6']) {
    assert.ok(SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.some((topic) => topic.grade === grade));
  }
  assert.ok(SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.some((topic) => topic.grade === 'P5' && topic.pathway === 'Foundation'));
  assert.ok(SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.some((topic) => topic.grade === 'P6' && topic.pathway === 'Standard'));
});

test('official topics use canonical curriculum anchors and supplementary scope stays distinct', () => {
  assert.ok(MATH_TOPIC_CATALOG_COUNTS.official > 60);
  assert.ok(MATH_TOPIC_CATALOG_COUNTS.textbookSupportedExtensions > 0);
  assert.ok(MATH_TOPIC_CATALOG_COUNTS.enrichmentCandidates > 0);
  const official = SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.filter((topic) => topic.scope === 'moe_official');
  assert.ok(official.every((topic) => Boolean(topic.officialSyllabusRef && topic.officialTopicId)));
  const canonicalAnchors = new Set(CURRICULUM_OBJECTIVES.map((objective) => objective.officialTopicId).filter((id): id is string => Boolean(id)));
  assert.ok(official.every((topic) => canonicalAnchors.has(topic.officialTopicId ?? '')));
});

test('hidden internal difficulty maps to three non-numeric student-facing bands', () => {
  assert.deepEqual([1,2,3].map(toStudentFacingDifficulty), ['Basic','Basic','Basic']);
  assert.deepEqual([4,5,6,7].map(toStudentFacingDifficulty), ['Medium','Medium','Medium','Medium']);
  assert.deepEqual([8,9,10].map(toStudentFacingDifficulty), ['Expert','Expert','Expert']);
  assert.throws(() => toStudentFacingDifficulty(0));
  assert.throws(() => toStudentFacingDifficulty(11));
});
