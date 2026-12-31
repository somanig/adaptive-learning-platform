import type { GeneratorTemplate } from '../types';
import { assertValidSeed, seededInteger } from '../random';

export const statisticsTemplate: GeneratorTemplate = {
  id: 'p6-statistics-average-v1',
  version: '1.0.0',
  strand: 'Statistics',
  approved: true,
  generate(seed, objectiveId) {
    assertValidSeed(seed);
    const count = 3 + (seed % 3);
    const values = Array.from(
      { length: count },
      (_, index) => seededInteger(seed + 3 + index * 13, 1, 20),
    );
    const parameters: Record<string, number> = { count };
    values.forEach((value, index) => { parameters[`value${index + 1}`] = value; });
    return {
      id: `gen-${objectiveId}-statistics-${seed}`,
      objectiveId,
      templateId: this.id,
      templateVersion: this.version,
      strand: this.strand,
      prompt: `What is the average of ${values.join(', ')}?`,
      answer: this.computeAnswer(parameters),
      seed,
      parameters,
    };
  },
  computeAnswer(parameters) {
    const count = parameters.count;
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 3 || count > 5) {
      throw new TypeError('Statistics count is invalid.');
    }
    const values = Array.from({ length: count }, (_, index) => parameters[`value${index + 1}`]);
    if (values.some((value) => typeof value !== 'number')) {
      throw new TypeError('Statistics values must be numbers.');
    }
    const total = values.reduce<number>((sum, value) => sum + (typeof value === 'number' ? value : 0), 0);
    const average = total / count;
    return Number.isInteger(average) ? String(average) : average.toFixed(2);
  },
};
