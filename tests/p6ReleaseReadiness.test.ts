import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isP6ContentReleaseReady, type P6ReleaseEvidence } from '../server/lib/p6ReleaseReadiness';
import { SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG } from '../src/data/mathTopicCatalog';

test('missing release evidence fails closed', () => {
  assert.equal(isP6ContentReleaseReady({
    schemaVersion: 1, expectedTopicIds: [], generatedTopicIds: [], approvedTopicIds: [], sourceDigests: {},
  }), false);
});

test('release evidence must cover every official topic and include source digests', () => {
  const ids = SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.filter((topic) => topic.grade === 'P6' && topic.scope === 'moe_official').map((topic) => topic.id);
  const complete: P6ReleaseEvidence = {
    schemaVersion: 1, expectedTopicIds: ids, generatedTopicIds: ids, approvedTopicIds: ids,
    sourceDigests: Object.fromEntries(ids.map((id) => [id, 'a'.repeat(64)])),
  };
  assert.equal(isP6ContentReleaseReady(complete), true);
  assert.equal(isP6ContentReleaseReady({ ...complete, approvedTopicIds: ids.slice(1) }), false);
  assert.equal(isP6ContentReleaseReady({ ...complete, generatedTopicIds: [...ids.slice(1), ids[1]] }), false);
  assert.equal(isP6ContentReleaseReady({ ...complete, sourceDigests: {} }), false);
});
