import assert from 'node:assert/strict';
import test from 'node:test';
import { P6_QUESTION_BANK_TEMPLATE_IDS } from '../../../scripts/p6QuestionBankConfig';
import { isCurriculumError } from '../errors';
import {
  EXPECTED_PILOT_TOPIC_COUNT,
  mapLegacyTopic,
  PILOT_TOPIC_IDS,
  PILOT_TOPIC_OBJECTIVE_CODES,
} from '../pilotTopicMap';
import { loadMedhoraCurriculum } from '../source';

test('the map has 23 unique pilot topics and matches the pilot topic list in the repo', () => {
  assert.equal(EXPECTED_PILOT_TOPIC_COUNT, 23);
  assert.equal(PILOT_TOPIC_IDS.length, 23);
  assert.equal(new Set(PILOT_TOPIC_IDS).size, 23);
  const repoPilotTopics = Object.keys(P6_QUESTION_BANK_TEMPLATE_IDS).sort();
  assert.deepEqual([...PILOT_TOPIC_IDS].sort(), repoPilotTopics);
  assert.ok(PILOT_TOPIC_IDS.every((id) => id.startsWith('sg-math-p6')));
});

test('every mapped objective exists in the 288 MEDHORA objectives', () => {
  const objectiveCodes = new Set(loadMedhoraCurriculum().map((row) => row.objectiveCode));
  assert.equal(objectiveCodes.size, 288);
  for (const solution of Object.values(PILOT_TOPIC_OBJECTIVE_CODES)) {
    assert.ok(objectiveCodes.has(solution), `unknown objective ${solution}`);
  }
  assert.equal(new Set(Object.values(PILOT_TOPIC_OBJECTIVE_CODES)).size, 23);
});

test('mapLegacyTopic returns the mapped objective and refuses an unknown topic', () => {
  assert.equal(mapLegacyTopic('sg-math-p6-fraction-divide'), 'P6-NA-FRAC-1-01');
  assert.equal(mapLegacyTopic('sg-math-p6f-average'), 'P6F-ST-DATA-2-02');
  for (const unknown of ['', 'p6-unknown', 'sg-math-p6-unknown', 'toString', 'constructor', '__proto__']) {
    assert.throws(
      () => mapLegacyTopic(unknown),
      (error: unknown) => isCurriculumError(error) && error.code === 'unknown_topic',
    );
  }
});
