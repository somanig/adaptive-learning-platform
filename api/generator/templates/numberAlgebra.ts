import type { GeneratorTemplate } from '../types';
import { assertValidSeed, seededInteger } from '../random';

export const numberAlgebraTemplate: GeneratorTemplate = {
  id: 'p6-number-algebra-whole-multiplication-division-v1',
  version: '1.0.0',
  strand: 'Number and Algebra',
  approved: true,
  generate(seed, objectiveId) {
    assertValidSeed(seed);
    const a = seededInteger(seed + 5, 2, 12);
    const b = seededInteger(seed + 19, 2, 12);
    const operation = seed % 2 === 0 ? 'multiply' : 'divide';
    const parameters = { a, b, operation };
    const product = a * b;
    const prompt = operation === 'multiply'
      ? `What is ${a} × ${b}?`
      : `What is ${product} ÷ ${a}?`;
    return {
      id: `gen-${objectiveId}-number-algebra-${seed}`,
      objectiveId,
      templateId: this.id,
      templateVersion: this.version,
      strand: this.strand,
      prompt,
      answer: this.computeAnswer(parameters),
      seed,
      parameters,
    };
  },
  computeAnswer(parameters) {
    const a = parameters.a;
    const b = parameters.b;
    const operation = parameters.operation;
    if (typeof a !== 'number' || typeof b !== 'number' || typeof operation !== 'string') {
      throw new TypeError('Number and Algebra parameters are invalid.');
    }
    if (operation === 'multiply') return String(a * b);
    if (operation === 'divide') return String(b);
    throw new TypeError('Unsupported Number and Algebra operation.');
  },
};
