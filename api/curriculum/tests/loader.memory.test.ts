import assert from 'node:assert/strict';
import test from 'node:test';
import { isCurriculumError } from '../errors';
import { loadCurriculum, validatePilotTopicMap } from '../loader';
import { MemoryCurriculumStore } from '../memory';
import { PILOT_TOPIC_IDS, PILOT_TOPIC_OBJECTIVE_CODES } from '../pilotTopicMap';
import { buildCurriculumRows } from '../rows';
import { loadMedhoraCurriculum, type MedhoraObjectiveSource } from '../source';

test('loads the 288 MEDHORA objectives and the 23 pilot topics', async () => {
  const store = new MemoryCurriculumStore();
  const report = await loadCurriculum(store);
  assert.deepEqual(report, {
    subjects: 1,
    levels: 6,
    strands: 3,
    objectives: 288,
    pilotTopics: 23,
    mappedTopics: 23,
  });
  const counts = await store.countRows();
  assert.deepEqual(counts, {
    subjects: 1,
    levels: 6,
    strands: 3,
    objectives: 288,
    legacyTopicMappings: 23,
  });
  const objectives = await store.listObjectives();
  assert.equal(objectives.length, 288);
  assert.equal(new Set(objectives.map((row) => row.id)).size, 288);
  assert.equal(new Set(objectives.map((row) => row.code)).size, 288);
  assert.ok(objectives.every((row) => row.title.length > 0));
});

test('a second run is a no-op with the same rows and counts', async () => {
  const store = new MemoryCurriculumStore();
  await loadCurriculum(store);
  const before = {
    counts: await store.countRows(),
    objectives: await store.listObjectives(),
    mappings: await store.listLegacyTopicMappings(),
  };
  const report = await loadCurriculum(store);
  assert.equal(report.objectives, 288);
  assert.deepEqual(await store.countRows(), before.counts);
  assert.deepEqual(await store.listObjectives(), before.objectives);
  assert.deepEqual(await store.listLegacyTopicMappings(), before.mappings);
});

test('every one of the 23 pilot topics is mapped exactly once to a loaded objective', async () => {
  const store = new MemoryCurriculumStore();
  await loadCurriculum(store);
  const mappings = await store.listLegacyTopicMappings();
  assert.equal(mappings.length, 23);
  assert.deepEqual(
    mappings.map((row) => row.pilotTopicId),
    [...PILOT_TOPIC_IDS].sort((a, b) => a.localeCompare(b)),
  );
  assert.equal(new Set(mappings.map((row) => row.pilotTopicId)).size, 23);
  for (const mapping of mappings) {
    assert.equal(mapping.objectiveId, PILOT_TOPIC_OBJECTIVE_CODES[mapping.pilotTopicId]);
    assert.ok(await store.getObjective(mapping.objectiveId), `missing objective ${mapping.objectiveId}`);
  }
});

test('an unknown pilot topic is refused', async () => {
  const store = new MemoryCurriculumStore();
  await assert.rejects(
    () => loadCurriculum(store, {
      pilotTopicMap: { ...PILOT_TOPIC_OBJECTIVE_CODES, 'sg-math-p6-not-a-topic': 'P6-NA-PERC-1-01' },
    }),
    (error: unknown) => {
      assert.ok(isCurriculumError(error));
      assert.equal(error.code, 'unknown_topic');
      return true;
    },
  );
  assert.equal((await store.countRows()).objectives, 0);
});

test('a missing pilot topic mapping is refused', async () => {
  const store = new MemoryCurriculumStore();
  const partial: Record<string, string> = { ...PILOT_TOPIC_OBJECTIVE_CODES };
  delete partial['sg-math-p6-average'];
  await assert.rejects(
    () => loadCurriculum(store, { pilotTopicMap: partial }),
    (error: unknown) => isCurriculumError(error) && error.code === 'missing_topic',
  );
});

test('a mapping to an objective that is not in the 288 is refused', async () => {
  const store = new MemoryCurriculumStore();
  await assert.rejects(
    () => loadCurriculum(store, {
      pilotTopicMap: { ...PILOT_TOPIC_OBJECTIVE_CODES, 'sg-math-p6-average': 'P6-NA-NOT-REAL' },
    }),
    (error: unknown) => isCurriculumError(error) && error.code === 'unknown_objective',
  );
  assert.equal((await store.countRows()).objectives, 0);
});

test('a source with a wrong objective count is refused', async () => {
  const store = new MemoryCurriculumStore();
  const short = loadMedhoraCurriculum().slice(0, 10);
  await assert.rejects(
    () => loadCurriculum(store, { source: short }),
    (error: unknown) => isCurriculumError(error) && error.code === 'invalid_source',
  );
});

test('pilot map validation checks topic membership directly', () => {
  const objectiveIds = new Set(['P6-NA-PERC-1-01']);
  assert.throws(
    () => validatePilotTopicMap({ 'sg-math-p6-unknown': 'P6-NA-PERC-1-01' }, objectiveIds),
    (error: unknown) => isCurriculumError(error) && error.code === 'unknown_topic',
  );
});

test('row building rejects duplicate objective codes and unknown levels', () => {
  const source: MedhoraObjectiveSource[] = [{
    subject: 'mathematics',
    level: 1,
    pathway: 'common',
    contentStrand: 'Number and Algebra',
    subStrand: null,
    topic: 'Numbers up to 100',
    objectiveCode: 'P1-NA-WHOLE-1-01',
    objectiveText: 'counting objects',
    notes: null,
  }];
  const rows = buildCurriculumRows(source);
  assert.equal(rows.levels.length, 1);
  assert.equal(rows.levels[0].code, 'P1');
  assert.equal(rows.strands[0].id, 'maths-number-and-algebra');
  assert.equal(rows.objectives[0].id, 'P1-NA-WHOLE-1-01');
  assert.throws(
    () => buildCurriculumRows([...source, ...source]),
    (error: unknown) => isCurriculumError(error) && error.code === 'invalid_source',
  );
  assert.throws(
    () => buildCurriculumRows([{ ...source[0], subject: 'science' }]),
    (error: unknown) => isCurriculumError(error) && error.code === 'invalid_source',
  );
});
