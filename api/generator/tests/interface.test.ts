import assert from 'node:assert/strict';
import test from 'node:test';
import { MemoryContentStore } from '../../content/memory';
import { ContentGeneratorStore } from '../contentAdapter';
import { MemoryGeneratorFlagStore } from '../flags';
import { GeneratorService } from '../service';
import { numberAlgebraTemplate } from '../templates/numberAlgebra';
import { measurementGeometryTemplate } from '../templates/measurementGeometry';
import { statisticsTemplate } from '../templates/statistics';
import type { GeneratedCandidate, GeneratorTemplate } from '../types';
import { validateCandidate } from '../validation';

const templates = [numberAlgebraTemplate, measurementGeometryTemplate, statisticsTemplate] as const;

test('computed template answers remain correct across 450 deterministic seed cases', () => {
  for (const template of templates) {
    for (let seed = 0; seed < 150; seed += 1) {
      const candidate = template.generate(seed, 'objective-test');
      assert.equal(candidate.answer, template.computeAnswer(candidate.parameters));
    }
  }
});

test('a template answer mismatch is rejected', () => {
  const candidate = numberAlgebraTemplate.generate(17, 'objective-test');
  const invalid: GeneratedCandidate = { ...candidate, answer: '999999' };
  assert.throws(() => validateCandidate(numberAlgebraTemplate, invalid), /does not match/);
});

test('a computed answer outside the permitted range is rejected', () => {
  const candidate = numberAlgebraTemplate.generate(18, 'objective-test');
  const invalidTemplate: GeneratorTemplate = { ...numberAlgebraTemplate, computeAnswer: () => '1000001' };
  assert.throws(() => validateCandidate(invalidTemplate, { ...candidate, answer: '1000001' }), /allowed range/);
});

test('a banned word in a prompt is rejected', () => {
  const candidate = numberAlgebraTemplate.generate(19, 'objective-test');
  assert.throws(
    () => validateCandidate(numberAlgebraTemplate, { ...candidate, prompt: 'A weapon has 2 parts. Find the total.' }),
    /safety check/,
  );
});

test('duplicate prompts are rejected before a second item is stored', async () => {
  const content = new MemoryContentStore();
  const service = new GeneratorService(new ContentGeneratorStore(content), new MemoryGeneratorFlagStore(), templates);
  await service.generate('Number and Algebra', 'objective-test', 20);
  await assert.rejects(service.generate('Number and Algebra', 'objective-test', 20), /matching question already exists/);
  assert.equal((await content.listGeneratedItems('objective-test')).length, 1);
});

test('the global kill switch stops serving all objectives', async () => {
  const flags = new MemoryGeneratorFlagStore();
  const service = new GeneratorService(new ContentGeneratorStore(new MemoryContentStore()), flags, templates);
  await flags.setGlobalEnabled('admin', false);
  await assert.rejects(service.generate('Statistics', 'objective-a', 21), /disabled/);
  await assert.rejects(service.generate('Number and Algebra', 'objective-b', 22), /disabled/);
});

test('the objective kill switch stops only its selected objective', async () => {
  const flags = new MemoryGeneratorFlagStore();
  const service = new GeneratorService(new ContentGeneratorStore(new MemoryContentStore()), flags, templates);
  await flags.setObjectiveEnabled('admin', 'objective-a', false);
  await assert.rejects(service.generate('Statistics', 'objective-a', 23), /disabled/);
  const other = await service.generate('Statistics', 'objective-b', 24);
  assert.equal(other.reviewStatus, 'in_review');
});

test('non-admin users cannot change global or objective switches', async () => {
  const flags = new MemoryGeneratorFlagStore();
  await assert.rejects(flags.setGlobalEnabled('student', false), /Only an admin/);
  await assert.rejects(flags.setObjectiveEnabled('guardian', 'objective-a', false), /Only an admin/);
});

test('a report marks a generated question for reviewer attention', async () => {
  const content = new MemoryContentStore();
  const service = new GeneratorService(new ContentGeneratorStore(content), new MemoryGeneratorFlagStore(), templates);
  const result = await service.generate('Measurement and Geometry', 'objective-test', 25);
  await service.report(result.question.id);
  assert.equal((await content.getGeneratedItem(result.question.id))?.flagged, true);
  assert.equal((await content.getItem(result.question.id))?.status, 'in_review');
});

test('generated-item log contains neither child data nor answer content', async () => {
  const content = new MemoryContentStore();
  const service = new GeneratorService(new ContentGeneratorStore(content), new MemoryGeneratorFlagStore(), templates);
  const result = await service.generate('Statistics', 'objective-test', 26);
  const log = await content.getGeneratedItem(result.question.id);
  assert.ok(log);
  const serialized = JSON.stringify(log).toLowerCase();
  assert.equal(serialized.includes('learner'), false);
  assert.equal(serialized.includes('student'), false);
  assert.equal(serialized.includes('answer'), false);
  assert.deepEqual(Object.keys(log).sort(), ['flagged', 'generatorVersion', 'id', 'objectiveId', 'seedParams', 'servedCount']);
  assert.equal(result.question.masteryEligible, false);
});
