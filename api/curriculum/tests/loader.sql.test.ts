import assert from 'node:assert/strict';
import test from 'node:test';
import { loadCurriculum } from '../loader';
import { createSqlCurriculumStore } from '../sqlStore';
import { RecordingSqlClient } from './fakeSql';

test('fake SQL writes 1 subject, 6 levels, 3 strands, 288 objectives and 23 mappings', async () => {
  const client = new RecordingSqlClient();
  const report = await loadCurriculum(createSqlCurriculumStore(client));
  assert.equal(report.objectives, 288);
  const statements = client.executed();
  assert.equal(statements.length, 321);
  const byTable = new Map<string, number>();
  for (const statement of statements) {
    const match = /^INSERT INTO ([a-z_]+)/.exec(statement.sql);
    assert.ok(match, `unexpected SQL: ${statement.sql}`);
    const table = match[1];
    byTable.set(table, (byTable.get(table) ?? 0) + 1);
  }
  assert.equal(byTable.get('subjects'), 1);
  assert.equal(byTable.get('levels'), 6);
  assert.equal(byTable.get('strands'), 3);
  assert.equal(byTable.get('objectives'), 288);
  assert.equal(byTable.get('legacy_topic_map'), 23);
});

test('every SQL write is a parameterized upsert with no hard-coded subject in table names', async () => {
  const client = new RecordingSqlClient();
  await loadCurriculum(createSqlCurriculumStore(client));
  for (const statement of client.executed()) {
    assert.match(statement.sql, /ON CONFLICT\([a-z_]+\) DO UPDATE SET /);
    assert.doesNotMatch(statement.sql, /\bDELETE\b|\bDROP\b|\bTRUNCATE\b|\bALTER\b/i);
    assert.doesNotMatch(statement.sql, /maths/i);
    assert.ok(statement.params.every((value) => value === null || typeof value === 'string' || typeof value === 'number'));
  }
  const objectiveUpsert = client.executed().find((statement) => statement.sql.startsWith('INSERT INTO objectives'));
  assert.ok(objectiveUpsert);
  assert.equal(objectiveUpsert.params.length, 6);
  assert.equal(typeof objectiveUpsert.params[0], 'string');
});

test('a second SQL run writes the same upsert set, so row counts do not grow', async () => {
  const client = new RecordingSqlClient();
  const store = createSqlCurriculumStore(client);
  await loadCurriculum(store);
  const firstRun = client.executed().map((statement) => statement.sql);
  await loadCurriculum(store);
  const all = client.executed();
  assert.equal(all.length, 642);
  const secondRun = all.slice(321).map((statement) => statement.sql);
  assert.deepEqual(secondRun, firstRun);
});

test('SQL store reads map rows and parameters correctly', async () => {
  const client = new RecordingSqlClient();
  const store = createSqlCurriculumStore(client);
  client.enqueueQueryResult([{
    id: 'P6-NA-PERC-1-01',
    level_id: 'maths-p6',
    strand_id: 'maths-number-and-algebra',
    code: 'P6-NA-PERC-1-01',
    title: 'finding the whole given a part and the percentage',
    syllabus_ref: null,
  }]);
  const objective = await store.getObjective('P6-NA-PERC-1-01');
  assert.ok(objective);
  assert.equal(objective.levelId, 'maths-p6');
  assert.equal(objective.syllabusRef, null);
  assert.equal(client.statements[0].params[0], 'P6-NA-PERC-1-01');

  client.enqueueQueryResult([{ pilot_topic_id: 'sg-math-p6-average', objective_id: 'P6-ST-DATA-1-02' }]);
  const mapping = await store.getLegacyTopicMapping('sg-math-p6-average');
  assert.deepEqual(mapping, { pilotTopicId: 'sg-math-p6-average', objectiveId: 'P6-ST-DATA-1-02' });

  client.enqueueQueryResult([{
    subjects: 1,
    levels: 6,
    strands: 3,
    objectives: 288,
    legacy_topic_mappings: 23,
  }]);
  const counts = await store.countRows();
  assert.deepEqual(counts, {
    subjects: 1,
    levels: 6,
    strands: 3,
    objectives: 288,
    legacyTopicMappings: 23,
  });
});
