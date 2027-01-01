import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryContentStore } from '../../content/memory';
import { MemorySharedStore } from '../../shared/memory';
import { ContentGeneratorStore } from '../contentAdapter';
import { MemoryGeneratorFlagStore } from '../flags';
import { SharedGeneratorFlagStore } from '../sharedFlags';
import { GeneratorService } from '../service';
import { numberAlgebraTemplate } from '../templates/numberAlgebra';
import { measurementGeometryTemplate } from '../templates/measurementGeometry';
import { statisticsTemplate } from '../templates/statistics';
import type { GeneratedCandidate, GeneratorTemplate } from '../types';
import { validateCandidate } from '../validation';

const templates = [numberAlgebraTemplate, measurementGeometryTemplate, statisticsTemplate] as const;

test('each P6 strand template computes its answer consistently across many seeds', () => {
  for (const template of templates) {
    for (let seed = 0; seed < 150; seed += 1) {
      const candidate = template.generate(seed, 'sample-objective');
      assert.equal(candidate.answer, template.computeAnswer(candidate.parameters));
      assert.ok(candidate.prompt.length >= 12);
    }
  }
});

test('validator rejects a candidate whose supplied answer differs from the computed answer', () => {
  const candidate = numberAlgebraTemplate.generate(17, 'sample-objective');
  const invalid: GeneratedCandidate = { ...candidate, answer: '999999' };
  assert.throws(() => validateCandidate(numberAlgebraTemplate, invalid), /does not match/);
});

test('validator rejects an unsafe prompt and an out-of-range computed answer', () => {
  const candidate = numberAlgebraTemplate.generate(18, 'sample-objective');
  assert.throws(
    () => validateCandidate(numberAlgebraTemplate, { ...candidate, prompt: 'A weapon has 2 parts. Find the total.' }),
    /safety check/,
  );
  const invalidTemplate: GeneratorTemplate = {
    ...numberAlgebraTemplate,
    computeAnswer: () => '1000001',
  };
  assert.throws(
    () => validateCandidate(invalidTemplate, { ...candidate, answer: '1000001' }),
    /allowed range/,
  );
});

test('duplicate prompts are rejected before another generated item is stored', async () => {
  const content = new MemoryContentStore();
  const store = new ContentGeneratorStore(content);
  const flags = new MemoryGeneratorFlagStore();
  const service = new GeneratorService(store, flags, templates);
  await service.generate('Number and Algebra', 'sample-objective', 20);
  await assert.rejects(
    service.generate('Number and Algebra', 'sample-objective', 20),
    /matching question already exists/,
  );
  assert.equal((await content.listGeneratedItems('sample-objective')).length, 1);
});

test('global and objective kill switches stop generation; only admins may change them', async () => {
  const flags = new MemoryGeneratorFlagStore();
  const service = new GeneratorService(new ContentGeneratorStore(new MemoryContentStore()), flags, templates);
  await flags.setGlobalEnabled('admin', false);
  await assert.rejects(service.generate('Statistics', 'sample-objective', 21), /disabled/);
  await flags.setGlobalEnabled('admin', true);
  await flags.setObjectiveEnabled('admin', 'sample-objective', false);
  await assert.rejects(service.generate('Statistics', 'sample-objective', 22), /disabled/);
  await assert.rejects(flags.setGlobalEnabled('student', true), /Only an admin/);
  await assert.rejects(flags.setObjectiveEnabled('guardian', 'sample-objective', true), /Only an admin/);
});

test('generated questions enter the reviewer queue and can be reported', async () => {
  const content = new MemoryContentStore();
  const service = new GeneratorService(
    new ContentGeneratorStore(content),
    new MemoryGeneratorFlagStore(),
    templates,
  );
  const result = await service.generate('Measurement and Geometry', 'sample-objective', 23);
  const item = await content.getItem(result.question.id);
  assert.ok(item);
  assert.equal(item.status, 'in_review');
  assert.equal(item.source, 'generated');
  await service.report(result.question.id);
  assert.equal((await content.getGeneratedItem(result.question.id))?.flagged, true);
});

test('generated-item logs contain seed parameters only, not learner data or answers', async () => {
  const content = new MemoryContentStore();
  const service = new GeneratorService(
    new ContentGeneratorStore(content),
    new MemoryGeneratorFlagStore(),
    templates,
  );
  const result = await service.generate('Statistics', 'sample-objective', 24);
  const log = await content.getGeneratedItem(result.question.id);
  assert.ok(log);
  const serialized = JSON.stringify(log).toLowerCase();
  assert.equal(serialized.includes('learner'), false);
  assert.equal(serialized.includes('student'), false);
  assert.equal(serialized.includes('answer'), false);
  assert.deepEqual(Object.keys(log).sort(), [
    'flagged', 'generatorVersion', 'id', 'objectiveId', 'seedParams', 'servedCount',
  ]);
  assert.equal(log.seedParams.templateId, result.question.templateId);
  assert.equal(result.question.masteryEligible, false);
});

test('unknown strands and missing reports fail safely', async () => {
  const service = new GeneratorService(
    new ContentGeneratorStore(new MemoryContentStore()),
    new MemoryGeneratorFlagStore(),
    templates,
  );
  await assert.rejects(
    service.generate('Unknown' as 'Statistics', 'sample-objective', 25),
    /No approved template/,
  );
  await assert.rejects(service.report('missing-id'), /not found/);
});

test('flags default to enabled until an admin changes a scope', async () => {
  const flags = new MemoryGeneratorFlagStore();
  assert.equal(await flags.getGlobalEnabled(), null);
  assert.equal(await flags.getObjectiveEnabled('sample-objective'), null);
  const service = new GeneratorService(new ContentGeneratorStore(new MemoryContentStore()), flags, templates);
  const result = await service.generate('Number and Algebra', 'sample-objective', 26);
  assert.equal(result.reviewStatus, 'in_review');
});

test('shared generator flags persist global and objective switches and enforce admin-only writes', async () => {
  const shared = new MemorySharedStore();
  const flags = new SharedGeneratorFlagStore(shared);
  assert.equal(await flags.getGlobalEnabled(), null);
  assert.equal(await flags.getObjectiveEnabled('objective-1'), null);
  await flags.setGlobalEnabled('admin', false);
  await flags.setObjectiveEnabled('admin', 'objective-1', true);
  assert.equal(await flags.getGlobalEnabled(), false);
  assert.equal(await flags.getObjectiveEnabled('objective-1'), true);
  await assert.rejects(flags.setObjectiveEnabled('student', 'objective-1', false), /Only an admin/);
});
