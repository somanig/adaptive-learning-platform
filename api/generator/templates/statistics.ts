import type { GeneratorTemplate } from '../types';
import { assertValidSeed, seededInteger } from '../random';

export const statisticsTemplate: GeneratorTemplate = {
  id: 'p6-statistics-average-v1',
  version: '1.0.0',
  strand: 'Statistics',
  approved: true,
  generate(seed, objectiveId) {
    assertValidSeed(seed);
    const values = [
      seededInteger(seed + 3, 4, 18),
      seededInteger(seed + 11, 4, 18),
      seededInteger(seed + 23, 4, 18),
      seededInteger(seed + 37, 4, 18),
    ];
    const parameters: Record<string, number> = {
      value1: values[0]!,
      value2: values[1]!,
      value3: values[2]!,
      value4: values[3]!,
    };
    return {
      id: `gen-${objectiveId}-statistics-${seed}`,
      objectiveId,
      templateId: this.id,
      templateVersion: this.version,
      strand: this.strand,
      prompt: `Four groups collected ${values.join(', ')} points. What was the average number of points per group?`,
      answer: this.computeAnswer(parameters),
      seed,
      parameters,
    };
  },
  computeAnswer(parameters) {
    const values = [parameters.value1, parameters.value2, parameters.value3, parameters.value4];
    if (values.some((value) => typeof value !== 'number')) {
      throw new TypeError('Statistics parameters must be numbers.');
    }
    const total = values.reduce<number>((sum, value) => sum + (typeof value === 'number' ? value : 0), 0);
    return (total / values.length).toString();
  },
};
