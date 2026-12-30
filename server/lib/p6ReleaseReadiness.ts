import evidence from '../data/generatedP6ReleaseEvidence.json';
import { SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG } from '../../src/data/mathTopicCatalog';

export interface P6ReleaseEvidence {
  schemaVersion: number;
  expectedTopicIds: string[];
  generatedTopicIds: string[];
  approvedTopicIds: string[];
  sourceDigests: Record<string, string>;
}

/** The generated evidence is checked against source batches during CI regeneration. */
export function isP6ContentReleaseReady(record: P6ReleaseEvidence = evidence): boolean {
  if (record.schemaVersion !== 1 || !Array.isArray(record.generatedTopicIds) ||
      !Array.isArray(record.approvedTopicIds) || !Array.isArray(record.expectedTopicIds) ||
      !record.sourceDigests) return false;
  const expected = SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG
    .filter((topic) => topic.grade === 'P6' && topic.scope === 'moe_official').map((topic) => topic.id);
  const sameSet = (values: string[]) => values.length === expected.length &&
    new Set(values).size === expected.length && expected.every((id) => values.includes(id));
  return expected.length > 0 && sameSet(record.expectedTopicIds) && sameSet(record.generatedTopicIds) &&
    sameSet(record.approvedTopicIds) && expected.every((id) => /^[a-f0-9]{64}$/.test(record.sourceDigests[id] ?? ''));
}
