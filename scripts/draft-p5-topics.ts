import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG } from '../src/data/mathTopicCatalog';
import { normalizeStudentFacingPrompt } from '../src/lib/questionBankPrompt';

export type P5Purpose = 'guided_practice' | 'independent_check' | 'transfer' | 'retention_check';

export const P5_PURPOSES: readonly P5Purpose[] = [
  'guided_practice', 'independent_check', 'transfer', 'retention_check',
];

/** The draft validator requires exactly 20 questions per purpose in a non-P6 batch. */
export const PER_PURPOSE = 20;
const ARCHETYPES_PER_PURPOSE = 5;
const VARIANTS_PER_LEVEL = PER_PURPOSE / ARCHETYPES_PER_PURPOSE;

export interface DraftTask {
  prompt: string;
  answer: number;
  solution: string;
}

/**
 * One question archetype. `k` runs from 1 to 40 across the ten internal levels,
 * four variants per level, so each archetype meets forty distinct parameter sets.
 */
export type Archetype = (k: number) => DraftTask;

export interface TopicAuthor {
  archetypes: Record<P5Purpose, readonly Archetype[]>;
  hints: { identify: string; method: string; apply: string; check: string };
}

const task = (prompt: string, answer: number, solution: string): DraftTask => ({ prompt, answer, solution });

/**
 * Distinct offsets per archetype keep parameter sets apart so two archetypes
 * that share a prompt skeleton never generate the same numbers.
 */
function parameters(k: number, offset: number) {
  const key = k + offset;
  return {
    a: key + 3,
    b: 4 + ((key * 7) % 6),
    c: 3 + ((key * 5) % 7),
    d: 2 + ((key * 11) % 9),
  };
}

const OFFSET = (purposeIndex: number, archetypeIndex: number) => purposeIndex * 41 + archetypeIndex * 7;

const ORDER_OF_OPERATIONS: TopicAuthor = {
  hints: {
    identify: 'Find the operations in the expression and check for brackets before anything else.',
    method: 'Work out brackets first, then multiplication and division, and only then addition and subtraction.',
    apply: 'Mark the part you work out first, replace it with its value, then work left to right through what is left.',
    check: 'Re-read the expression with your value in place of the part you replaced and confirm the order still holds.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const { a, b, c } = parameters(k, OFFSET(0, 0)); return task(`Evaluate ${a} + ${b} × ${c}.`, a + b * c, `Multiply first: ${b} × ${c} = ${b * c}, then add ${a} to get ${a + b * c}.`); },
      (k) => { const { a, b, c } = parameters(k, OFFSET(0, 1)); return task(`Evaluate ${a} × ${b} − ${c}.`, a * b - c, `Multiply first: ${a} × ${b} = ${a * b}, then subtract ${c} to get ${a * b - c}.`); },
      (k) => { const { a, b, c } = parameters(k, OFFSET(0, 2)); return task(`Evaluate (${a} + ${b}) × ${c}, starting with the bracket.`, (a + b) * c, `Bracket first: ${a} + ${b} = ${a + b}. Then ${a + b} × ${c} = ${(a + b) * c}.`); },
      (k) => { const { a, b, c, d } = parameters(k, OFFSET(0, 3)); return task(`Evaluate ${b} × ${c} + ${a} × ${d}.`, b * c + a * d, `Both products come before the addition: ${b * c} + ${a * d} = ${b * c + a * d}.`); },
      (k) => { const { a, b, c, d } = parameters(k, OFFSET(0, 4)); return task(`Evaluate ${a} + ${b} × ${c} − ${d}.`, a + b * c - d, `Multiply first: ${b * c}. Then ${a} + ${b * c} − ${d} = ${a + b * c - d}.`); },
    ],
    independent_check: [
      (k) => { const { a, b, c } = parameters(k, OFFSET(1, 0)); return task(`Work out ${c} × (${a} + ${b}), starting with the bracket.`, c * (a + b), `The bracket is worked out first: ${a + b}. Then ${c} × ${a + b} = ${c * (a + b)}.`); },
      (k) => { const { a, b, c, d } = parameters(k, OFFSET(1, 1)); return task(`Work out ${a} × ${b} + ${c} × ${d}.`, a * b + c * d, `Multiply before adding: ${a * b} + ${c * d} = ${a * b + c * d}.`); },
      (k) => { const { a, b, c } = parameters(k, OFFSET(1, 2)); return task(`Work out ${a} × ${b} − ${c}.`, a * b - c, `Multiply before subtracting: ${a * b} − ${c} = ${a * b - c}.`); },
      (k) => { const { a, b, c, d } = parameters(k, OFFSET(1, 3)); return task(`Work out ${d} × (${a} + ${b}) − ${c}.`, d * (a + b) - c, `Bracket first: ${a + b}. Then ${d} × ${a + b} − ${c} = ${d * (a + b) - c}.`); },
      (k) => { const { a, b, c, d } = parameters(k, OFFSET(1, 4)); return task(`Work out ${d} + ${a} × ${b} − ${c}.`, d + a * b - c, `Multiply first: ${a * b}. Then ${d} + ${a * b} − ${c} = ${d + a * b - c}.`); },
    ],
    transfer: [
      (k) => { const { a, b, c } = parameters(k, OFFSET(2, 0)); return task(`A box holds ${a} pencils. ${b} full boxes are packed, then ${c} loose pencils are added. How many pencils are packed in total?`, a * b + c, `${b} × ${a} = ${a * b} pencils in the boxes, then add ${c}: ${a * b + c}.`); },
      (k) => { const { a, b, c } = parameters(k, OFFSET(2, 1)); return task(`Each notebook costs $${a}. A pupil buys ${b} notebooks and pays with $${a * b + c}. How many dollars of change should the pupil receive?`, c, `Cost is ${b} × $${a} = $${a * b}. Change is $${a * b + c} − $${a * b} = $${c}.`); },
      (k) => { const { a, b, c } = parameters(k, OFFSET(2, 2)); return task(`${b} rows of ${c} chairs are set up, and ${a} more chairs are added in front. How many chairs are there?`, b * c + a, `${b} × ${c} = ${b * c} chairs in rows, then add ${a}: ${b * c + a}.`); },
      (k) => { const { a, b, c, d } = parameters(k, OFFSET(2, 3)); return task(`Pens cost $${a} each and rulers cost $${b} each. What is the total cost in dollars of ${c} pens and ${d} rulers?`, a * c + b * d, `Pens: ${c} × $${a} = $${a * c}. Rulers: ${d} × $${b} = $${b * d}. Total $${a * c + b * d}.`); },
      (k) => { const { a, b, c } = parameters(k, OFFSET(2, 4)); return task(`A baker fills ${b} trays with ${c} buns each and then sells ${a} buns. How many buns are left?`, b * c - a, `${b} × ${c} = ${b * c} buns baked. ${b * c} − ${a} = ${b * c - a} left.`); },
    ],
    retention_check: [
      (k) => { const { a, b, c } = parameters(k, OFFSET(3, 0)); return task(`In ${a} + ${b} × ${c}, which operation is worked out first? Give the value of that operation.`, b * c, `Multiplication comes before addition, so ${b} × ${c} = ${b * c}.`); },
      (k) => { const { a, b, c } = parameters(k, OFFSET(3, 1)); return task(`In the bracketed expression (${a} + ${b}) × ${c}, which operation is worked out first? Give the value of that operation.`, a + b, `The bracket is worked out first, so ${a} + ${b} = ${a + b}.`); },
      (k) => { const { a, b, c } = parameters(k, OFFSET(3, 2)); return task(`Recall the precedence rule, then work out ${b} × ${c} + ${a}.`, b * c + a, `Multiply first: ${b * c}. Then add ${a} to get ${b * c + a}.`); },
      (k) => { const { a, c, d } = parameters(k, OFFSET(3, 3)); return task(`Recall the precedence rule, then work out ${a} + ${d} × ${c}.`, a + d * c, `Multiply first: ${d * c}. Then add ${a} to get ${a + d * c}.`); },
      (k) => { const { a, b, c } = parameters(k, OFFSET(3, 4)); return task(`Compare (${a} + ${b}) × ${c} with ${a} + ${b} × ${c}. Which value is larger? Give the larger value.`, (a + b) * c, `The bracketed expression is larger: ${a + b} × ${c} = ${(a + b) * c}, against ${a + b * c}.`); },
    ],
  },
};

const PERCENTAGE: TopicAuthor = {
  hints: {
    identify: 'Decide what the whole amount is and what part of it the question describes.',
    method: 'A percentage is a number of hundredths: multiply the amount by the percentage and divide by one hundred.',
    apply: 'Write the percentage as a hundredth part of the amount, multiply, then simplify the calculation.',
    check: 'Compare the answer with the whole amount: a percentage below the whole gives a part smaller than the whole.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const p = 10 * (1 + (k % 5)), n = 20 * (k + 1); return task(`Find ${p}% of ${n}.`, (n * p) / 100, `${p}% means ${p}/100, so ${n} × ${p}/100 = ${(n * p) / 100}.`); },
      (k) => { const n = 4 * (k + 2); return task(`A pack holds ${n} cards and 25% of the cards are gold. How many gold cards are in the pack?`, n / 4, `25% is one quarter, so ${n} ÷ 4 = ${n / 4} gold cards.`); },
      (k) => { const n = 2 * (k + 3); return task(`Find 50% of ${n} cm.`, n / 2, `50% is one half, so ${n} ÷ 2 = ${n / 2} cm.`); },
      (k) => { const p = 20 * (1 + (k % 4)), n = 5 * (k + 1); return task(`What is ${p}% of ${n} kg?`, (n * p) / 100, `${p}% of ${n} is ${n} × ${p}/100 = ${(n * p) / 100} kg.`); },
      (k) => { const n = 4 * (k + 2); return task(`What is 75% of ${n} litres?`, (n * 75) / 100, `75% is three quarters, so ${n} × 3 ÷ 4 = ${(n * 75) / 100} litres.`); },
    ],
    independent_check: [
      (k) => { const p = 5 * (1 + (k % 6)), n = 20 * (k + 1); return task(`Work out ${p}% of ${n}.`, (n * p) / 100, `${n} × ${p}/100 = ${(n * p) / 100}.`); },
      (k) => { const p = 10 * (1 + (k % 5)), n = 10 * (k + 2); return task(`A shop has ${n} items and ${p}% of them are sold. How many items are sold?`, (n * p) / 100, `${p}% of ${n} is ${n} × ${p}/100 = ${(n * p) / 100} items.`); },
      (k) => { const n = 5 * (k + 1); return task(`Work out 40% of ${n} m.`, (n * 40) / 100, `40% of ${n} is ${n} × 40/100 = ${(n * 40) / 100} m.`); },
      (k) => { const n = 5 * (k + 2); return task(`Work out 60% of ${n} g.`, (n * 60) / 100, `60% of ${n} is ${n} × 60/100 = ${(n * 60) / 100} g.`); },
      (k) => { const p = 25 * (1 + (k % 3)), n = 4 * (k + 3); return task(`Work out ${p}% of ${n} marks.`, (n * p) / 100, `${n} × ${p}/100 = ${(n * p) / 100} marks.`); },
    ],
    transfer: [
      (k) => { const p = 10 * (1 + (k % 5)), n = 200 * (k + 1); return task(`${n} learners were asked about transport and ${p}% of them walk to school. How many learners walk?`, (n * p) / 100, `${p}% of ${n} is ${n} × ${p}/100 = ${(n * p) / 100} learners.`); },
      (k) => { const price = 4 * (k + 1) * 10; return task(`A bag costs $${price} and the price is reduced by 25%. How many dollars is the reduction?`, price / 4, `25% of $${price} is $${price} ÷ 4 = $${price / 4}.`); },
      (k) => { const saving = 10 * (k + 5); return task(`A family saves 10% of $${saving} each month. How many dollars do they save each month?`, saving / 10, `10% of $${saving} is $${saving} ÷ 10 = $${saving / 10}.`); },
      (k) => { const whole = 2 * (k + 7) * 10; return task(`Half of the ${whole} stickers in a pack are round. What percentage of the stickers in the pack are round?`, 50, `${whole} ÷ 2 = ${whole / 2} round stickers out of ${whole}, which is 50%.`); },
      (k) => { const p = 20 * (1 + (k % 4)), base = 5 * (k + 2) * 10; return task(`A shop sells ${p}% of its ${base} books in one week. How many books are sold?`, (base * p) / 100, `${p}% of ${base} is ${base} × ${p}/100 = ${(base * p) / 100} books.`); },
    ],
    retention_check: [
      (k) => { const p = 2 * k + 1; return task(`Recall the meaning of percent: how many hundredths is ${p}%? Give the value as a decimal.`, p / 100, `${p}% means ${p} out of 100, which is ${p / 100} as a decimal.`); },
      (k) => { const n = 4 * (k + 1); return task(`Recall the quarter fact: what is 25% of ${n}?`, n / 4, `25% is one quarter, so ${n} ÷ 4 = ${n / 4}.`); },
      (k) => { const n = 2 * (k + 1); return task(`Recall the half fact: what is 50% of ${n}?`, n / 2, `50% is one half, so ${n} ÷ 2 = ${n / 2}.`); },
      (k) => { const n = 3 * (k + 1); return task(`Recall the whole fact: what is 100% of ${n}?`, n, `100% is the whole amount, so the answer is ${n}.`); },
      (k) => { const n = 4 * (k + 1); return task(`Recall the three-quarter fact: what is 75% of ${n}?`, (n * 75) / 100, `75% is three quarters, so ${n} × 3 ÷ 4 = ${(n * 75) / 100}.`); },
    ],
  },
};

function triangle(a: number, b: number, c: number) {
  return { base: 2 * (a + 1), height: 2 * (b + 1), side: 2 * (c + 1) };
}

const TRIANGLE_AREA: TopicAuthor = {
  hints: {
    identify: 'Find the base and the perpendicular height that belong together, and check that the height meets the base at a right angle.',
    method: 'The area of a triangle is half of base × height.',
    apply: 'Multiply the base by the perpendicular height, then halve the product.',
    check: 'The area should be half the area of the rectangle drawn around the same base and height.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const { base, height } = triangle(k, k + 2, k + 4); return task(`A triangle has base ${base} cm and perpendicular height ${height} cm. Find its area in cm².`, (base * height) / 2, `Area = ½ × ${base} × ${height} = ${(base * height) / 2} cm².`); },
      (k) => { const { base, height } = triangle(k + 1, k, k + 3); return task(`Find the area in cm² of a triangle with base ${base} cm and height ${height} cm.`, (base * height) / 2, `Area = ½ × ${base} × ${height} = ${(base * height) / 2} cm².`); },
      (k) => { const { base, height } = triangle(k + 2, k + 1, k); return task(`A triangular flag has base ${base} cm and perpendicular height ${height} cm. What is its area in cm²?`, (base * height) / 2, `Area = ½ × ${base} × ${height} = ${(base * height) / 2} cm².`); },
      (k) => { const { base, height } = triangle(k, k + 3, k + 1); return task(`Find the area in cm² of a triangle whose base is ${base} cm and whose perpendicular height is ${height} cm.`, (base * height) / 2, `Area = ½ × ${base} × ${height} = ${(base * height) / 2} cm².`); },
      (k) => { const { base, height } = triangle(k + 1, k + 2, k + 5); return task(`A triangle is drawn with base ${base} cm and perpendicular height ${height} cm. Work out its area in cm².`, (base * height) / 2, `Area = ½ × ${base} × ${height} = ${(base * height) / 2} cm².`); },
    ],
    independent_check: [
      (k) => { const { base, height } = triangle(k + 3, k, k + 2); const area = (base * height) / 2; return task(`A triangle has area ${area} cm² and base ${base} cm. Find its perpendicular height in cm.`, height, `Height = 2 × ${area} ÷ ${base} = ${height} cm.`); },
      (k) => { const { base, height } = triangle(k, k + 4, k + 1); const area = (base * height) / 2; return task(`A triangle has area ${area} cm² and perpendicular height ${height} cm. Find its base in cm.`, base, `Base = 2 × ${area} ÷ ${height} = ${base} cm.`); },
      (k) => { const { base, height } = triangle(k + 2, k + 2, k); return task(`Work out the area in cm² of a triangle with base ${base} cm and perpendicular height ${height} cm.`, (base * height) / 2, `Area = ½ × ${base} × ${height} = ${(base * height) / 2} cm².`); },
      (k) => { const { base, height } = triangle(k + 4, k + 1, k); const area = (base * height) / 2; return task(`A triangle of area ${area} cm² has base ${base} cm. What is its perpendicular height in cm?`, height, `Height = 2 × ${area} ÷ ${base} = ${height} cm.`); },
      (k) => { const { base, height } = triangle(k + 1, k + 5, k); const area = (base * height) / 2; return task(`A triangle of area ${area} cm² has perpendicular height ${height} cm. What is its base in cm?`, base, `Base = 2 × ${area} ÷ ${height} = ${base} cm.`); },
    ],
    transfer: [
      (k) => { const { base, height } = triangle(k, k + 1, k + 3); const rect = base * height; return task(`A rectangle ${base} cm by ${height} cm is cut along a diagonal into two equal triangles. What is the area in cm² of one triangle?`, rect / 2, `The rectangle area is ${rect} cm², so one triangle is half of it: ${rect / 2} cm².`); },
      (k) => { const { base, height, side } = triangle(k + 1, k + 2, k); const area = (base * height) / 2; return task(`A garden is shaped like a triangle with base ${base} m and perpendicular height ${height} m. One packet of grass seed covers 1 m². How many packets are needed?`, area, `Area = ½ × ${base} × ${height} = ${area} m², so ${area} packets are needed. The side of ${side} m is not the perpendicular height.`); },
      (k) => { const { base, height } = triangle(k + 2, k, k + 4); const one = (base * height) / 2; return task(`Three identical triangles each have base ${base} cm and perpendicular height ${height} cm. What is their total area in cm²?`, one * 3, `One triangle is ${one} cm², so three are ${one * 3} cm².`); },
      (k) => { const { base, height } = triangle(k, k + 2, k); const area = (base * height) / 2; return task(`A triangular pennant has area ${area} cm² and base ${base} cm. Ribbon is sewn along its perpendicular height. How many cm of ribbon are needed?`, height, `Height = 2 × ${area} ÷ ${base} = ${height} cm.`); },
      (k) => { const { base, height } = triangle(k + 3, k + 1, k + 2); const area = (base * height) / 2; return task(`A triangular sign has area ${area} cm² and perpendicular height ${height} cm. Trim costs $1 per cm of base length. What is the cost in dollars to trim the base?`, base, `Base = 2 × ${area} ÷ ${height} = ${base} cm, so the cost is $${base}.`); },
    ],
    retention_check: [
      (k) => { const { base, height } = triangle(k, k, k + 1); const rect = base * height; return task(`Recall the triangle area rule: a rectangle ${base} cm by ${height} cm is halved. What is the area of one half in cm²?`, rect / 2, `${base} × ${height} = ${rect}, and half of ${rect} is ${rect / 2}.`); },
      (k) => { const { base, height } = triangle(k + 1, k + 2, k); return task(`Recall the halving step: work out half of ${base * height}.`, (base * height) / 2, `Half of ${base * height} is ${(base * height) / 2}.`); },
      (k) => { const { base, height } = triangle(k + 2, k + 1, k + 3); const half = (base * height) / 2; return task(`Recall the doubling step: work out 2 × ${half}.`, base * height, `Doubling ${half} gives ${base * height}.`); },
      (k) => { const { base } = triangle(k + 3, k, k); return task(`Recall the area unit: a triangle with base ${base} cm and perpendicular height 2 cm has an area in cm². Give the area.`, base, `½ × ${base} × 2 = ${base} cm².`); },
      (k) => { const { height } = triangle(k, k + 4, k); return task(`Recall the area unit: a triangle with perpendicular height ${height} cm and base 2 cm has an area in cm². Give the area.`, height, `½ × 2 × ${height} = ${height} cm².`); },
    ],
  },
};

export const P5_TOPIC_AUTHORS: Record<string, TopicAuthor> = {
  'sg-math-p5-ops-order': ORDER_OF_OPERATIONS,
  'sg-math-p5-percentage': PERCENTAGE,
  'sg-math-p5-triangle-area': TRIANGLE_AREA,
};

function hintLadder(hints: TopicAuthor['hints'], purpose: P5Purpose): Record<string, string> {
  if (purpose === 'independent_check' || purpose === 'retention_check') {
    const unassisted = 'Unassisted. No hints before submission.';
    return { L0: unassisted, L1: unassisted, L2: unassisted, L3: unassisted };
  }
  return { L0: hints.identify, L1: hints.method, L2: hints.apply, L3: hints.check };
}

function answerText(value: number): string {
  if (!Number.isFinite(value)) throw new Error('Non-finite answer: ' + value);
  return String(Number(value.toFixed(10)));
}

export function buildP5Batches(topicId: string): { batches: Record<string, unknown>[]; questions: number } {
  const topic = SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.find((entry) => entry.id === topicId);
  if (!topic) throw new Error('Unknown micro topic ' + topicId);
  if (topic.grade !== 'P5') throw new Error(topicId + ' is not a P5 topic');
  const author = P5_TOPIC_AUTHORS[topicId];
  if (!author) throw new Error('No P5 author registered for ' + topicId);
  for (const purpose of P5_PURPOSES) {
    if (author.archetypes[purpose].length !== ARCHETYPES_PER_PURPOSE) {
      throw new Error(topicId + ' needs ' + ARCHETYPES_PER_PURPOSE + ' archetypes for ' + purpose);
    }
  }

  const batches: Record<string, unknown>[] = [];
  const seenPrompts = new Map<string, string>();
  for (let level = 1; level <= 10; level += 1) {
    const band = level <= 3 ? 'Basic' : level <= 7 ? 'Medium' : 'Expert';
    const questions = P5_PURPOSES.flatMap((purpose, purposeIndex) =>
      author.archetypes[purpose].flatMap((archetype, archetypeIndex) =>
        Array.from({ length: VARIANTS_PER_LEVEL }, (_, variant) => {
          const k = (level - 1) * VARIANTS_PER_LEVEL + variant + 1;
          const built = archetype(k);
          const answer = answerText(built.answer);
          const questionId = 'draft_' + topicId.replace(/-/g, '_') + '_l' +
            String(level).padStart(2, '0') + '_' + purposeIndex + '_' + archetypeIndex + '_' + variant;
          const normalized = normalizeStudentFacingPrompt(built.prompt);
          const clash = seenPrompts.get(normalized);
          if (clash) throw new Error(topicId + ' repeats a prompt: "' + built.prompt + '" (built again by ' + clash + ')');
          seenPrompts.set(normalized, purpose + '/' + archetypeIndex + '/k' + k);
          const demand = Math.min(4, Math.ceil(level / 3)) as 1 | 2 | 3 | 4;
          return {
            microTopicId: topic.id, grade: topic.grade, pathway: topic.pathway, strand: topic.strand,
            parentTopic: topic.parentTopic, microTopicTitle: topic.title,
            officialTopicId: topic.officialTopicId, officialSyllabusRef: topic.officialSyllabusRef,
            publicationStatus: 'unpublished_draft', sourceProvenance: 'ai_generated', requiresHumanReview: true,
            difficultyLevel: level, studentFacingDifficulty: band,
            difficultyCalibrationNote: 'Uncalibrated draft tier ' + level + ' of ten. The generated numeric complexity is not evidence of learning difficulty; curriculum and assessment reviewers must verify progression against prerequisite knowledge, reasoning steps and student-response evidence.',
            questionId,
            variantFamilyId: 'vf_' + topicId.replace(/-/g, '_') + '_skill_' + purposeIndex + '_' + archetypeIndex,
            purpose,
            studentHintPolicy: purpose === 'independent_check' || purpose === 'retention_check'
              ? 'Unassisted. No hints before submission.'
              : 'Hints may guide the learner to the relevant relationship.',
            format: 'numeric_input', prompt: built.prompt, options: [], answer,
            workedSolution: built.solution,
            hintLadder: hintLadder(author.hints, purpose),
            evaluator: { type: 'deterministic_numeric', canonicalAnswer: answer, acceptedEquivalentAnswers: [] },
            misconceptionTags: ['incorrect_operation_order'],
            representation: topic.parentTopic,
            difficulty: {
              numberComplexity: demand, steps: demand, abstraction: demand, representation: 2,
              contextFamiliarity: purpose === 'transfer' ? 3 : 2, reasoningDemand: demand, languageLoad: 2,
              scaffolding: 5 - demand, transferDemand: purpose === 'transfer' ? demand : Math.max(1, demand - 1),
            },
            curriculumReviewStatus: 'pending', mathematicsReviewStatus: 'pending', hintLeakReviewStatus: 'pending',
          };
        })));
    batches.push({
      schemaVersion: 'question-authoring-draft-v1',
      batchId: topicId.replace(/^sg-math-/, '') + '_l' + level,
      status: 'draft_requires_curriculum_and_math_review',
      createdAt: '2026-01-02',
      target: {
        microTopicId: topic.id, internalDifficultyLevel: level, studentFacingDifficulty: band,
        questionsPerPurpose: PER_PURPOSE, totalQuestions: PER_PURPOSE * P5_PURPOSES.length,
        purposeCounts: Object.fromEntries(P5_PURPOSES.map((purpose) => [purpose, PER_PURPOSE])),
      },
      researchBasis: {
        official: topic.officialSyllabusRef,
        researchUse: 'Original draft mapped to the official topic catalogue. Independent curriculum and mathematics review required.',
      },
      subtopicCoverage: topic.learningFocus.map((focus) => ({ outcome: focus })),
      questions,
    });
  }
  return { batches, questions: batches.length * PER_PURPOSE * P5_PURPOSES.length };
}

export function draftP5Topics(topicIds: readonly string[], write: boolean) {
  const root = join(process.cwd(), 'content', 'drafts', 'question-bank');
  return topicIds.map((topicId) => {
    const { batches, questions } = buildP5Batches(topicId);
    if (write) {
      const dir = join(root, topicId.replace(/^sg-math-/, ''));
      if (existsSync(dir)) throw new Error('Refusing to overwrite the existing draft directory ' + dir);
      mkdirSync(dir, { recursive: true });
      batches.forEach((batch, index) => {
        const name = 'level-' + String(index + 1).padStart(2, '0') + '.json';
        writeFileSync(join(dir, name), JSON.stringify(batch, null, 2) + '\n', { flag: 'wx' });
      });
    }
    return { topicId, batches: batches.length, questions };
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const requested = process.argv.slice(2).filter((argument) => !argument.startsWith('--'));
  const topicIds = requested.length > 0 ? requested : Object.keys(P5_TOPIC_AUTHORS);
  const report = draftP5Topics(topicIds, process.argv.includes('--write'));
  console.log(JSON.stringify({
    mode: process.argv.includes('--write') ? 'write' : 'dry_run',
    topics: report,
    questions: report.reduce((total, entry) => total + entry.questions, 0),
  }, null, 2));
}
