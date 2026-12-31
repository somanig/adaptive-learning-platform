import type { GeneratorTemplate } from '../types';
import { assertValidSeed, seededInteger } from '../random';

export const measurementGeometryTemplate: GeneratorTemplate = {
  id: 'p6-measurement-geometry-rectangle-perimeter-v1',
  version: '1.0.0',
  strand: 'Measurement and Geometry',
  approved: true,
  generate(seed, objectiveId) {
    assertValidSeed(seed);
    const length = seededInteger(seed + 31, 2, 12);
    const width = seededInteger(seed + 47, 2, 12);
    const parameters = { length, width };
    return {
      id: `gen-${objectiveId}-measurement-geometry-${seed}`,
      objectiveId,
      templateId: this.id,
      templateVersion: this.version,
      strand: this.strand,
      prompt: `A rectangle has length ${length} cm and width ${width} cm. What is its perimeter in cm?`,
      answer: this.computeAnswer(parameters),
      seed,
      parameters,
    };
  },
  computeAnswer(parameters) {
    const length = parameters.length;
    const width = parameters.width;
    if (typeof length !== 'number' || typeof width !== 'number') {
      throw new TypeError('Measurement and Geometry parameters must be numbers.');
    }
    return String(2 * (length + width));
  },
};
