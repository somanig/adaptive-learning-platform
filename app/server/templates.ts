import { formatFraction } from './answers';

export interface BuiltQuestion {
  stem: string;
  answer: string;
  distractors: string[];
  params: Record<string, number>;
  difficulty: number;
}

export interface QuestionTemplate {
  name: string;
  version: string;
  objectiveCode: string;
  level: string;
  strand: string;
  /** Every template computes its own answer from its own parameters. */
  build(random: () => number): BuiltQuestion;
}

/** Deterministic for a given seed, so a served question can be reproduced. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function intBetween(random: () => number, min: number, max: number): number {
  return min + Math.floor(random() * (max - min + 1));
}

function pick<T>(random: () => number, items: readonly T[]): T {
  return items[Math.floor(random() * items.length)] as T;
}

const addWithin20: QuestionTemplate = {
  name: 'add_within_20',
  version: '1.0.0',
  objectiveCode: 'P1-WN-01',
  level: 'P1',
  strand: 'Whole Numbers',
  build(random: () => number): BuiltQuestion {
    const a = intBetween(random, 2, 12);
    const b = intBetween(random, 2, 20 - a);
    return {
      stem: `What is ${a} + ${b}?`,
      answer: String(a + b),
      distractors: [String(a + b + 1), String(a + b - 1), String(a + b + 10)],
      params: { a, b },
      difficulty: a + b > 14 ? 3 : 2,
    };
  },
};

const timesTable: QuestionTemplate = {
  name: 'times_table_6_to_9',
  version: '1.0.0',
  objectiveCode: 'P3-WN-01',
  level: 'P3',
  strand: 'Whole Numbers',
  build(random: () => number): BuiltQuestion {
    const a = intBetween(random, 6, 9);
    const b = intBetween(random, 3, 9);
    return {
      stem: `What is ${a} × ${b}?`,
      answer: String(a * b),
      distractors: [String(a * b + a), String(a * b - b), String(a * b + 1)],
      params: { a, b },
      difficulty: 2,
    };
  },
};

const DENOMINATORS = [2, 3, 4, 5, 6, 8] as const;

const addUnlikeFractions: QuestionTemplate = {
  name: 'add_unlike_fractions',
  version: '1.0.0',
  objectiveCode: 'P6-FR-01',
  level: 'P6',
  strand: 'Fractions & Decimals',
  build(random: () => number): BuiltQuestion {
    const firstDenominator = pick(random, DENOMINATORS);
    let secondDenominator = pick(random, DENOMINATORS);
    while (secondDenominator === firstDenominator) {
      secondDenominator = pick(random, DENOMINATORS);
    }
    const firstNumerator = intBetween(random, 1, firstDenominator - 1);
    const secondNumerator = intBetween(random, 1, secondDenominator - 1);
    const numerator = firstNumerator * secondDenominator + secondNumerator * firstDenominator;
    const denominator = firstDenominator * secondDenominator;
    const answer = formatFraction(numerator, denominator);
    return {
      stem: `What is ${firstNumerator}/${firstDenominator} + ${secondNumerator}/${secondDenominator}? Give your answer as a fraction in its simplest form.`,
      answer,
      distractors: [
        formatFraction(numerator, denominator * 2),
        formatFraction(numerator + 1, denominator),
        formatFraction(firstNumerator + secondNumerator, firstDenominator + secondDenominator),
      ],
      params: { firstNumerator, firstDenominator, secondNumerator, secondDenominator },
      difficulty: 3,
    };
  },
};

export const TEMPLATES: readonly QuestionTemplate[] = [
  addWithin20,
  timesTable,
  addUnlikeFractions,
];

export function templateByName(name: string): QuestionTemplate | null {
  return TEMPLATES.find((template) => template.name === name) ?? null;
}
