import type { GeneratorTemplate } from '../types';
import { assertValidSeed, seededInteger } from '../random';

export const numberAlgebraTemplate: GeneratorTemplate = {
  id: 'p6-number-algebra-multiplication-v1',
  version: '1.0.0',
  strand: 'Number and Algebra',
  approved: true,
  generate(seed, objectiveId) {
    assertValidSeed(seed);
    const boxes = seededInteger(seed, 3, 18);
    const booksPerBox = seededInteger(seed + 17, 4, 24);
    const parameters = { boxes, booksPerBox };
    const answer = this.computeAnswer(parameters);
    return {
      id: `gen-${objectiveId}-number-algebra-${seed}`,
      objectiveId,
      templateId: this.id,
      templateVersion: this.version,
      strand: this.strand,
      prompt: `A library packs ${booksPerBox} books into each of ${boxes} boxes. How many books are packed altogether?`,
      answer,
      seed,
      parameters,
    };
  },
  computeAnswer(parameters) {
    const boxes = parameters.boxes;
    const booksPerBox = parameters.booksPerBox;
    if (typeof boxes !== 'number' || typeof booksPerBox !== 'number') {
      throw new TypeError('Number and Algebra parameters must be numbers.');
    }
    return String(boxes * booksPerBox);
  },
};
