import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG } from '../content/taxonomy/mathTopicCatalog';
import { normalizeStudentFacingPrompt } from '../content/taxonomy/questionBankPrompt';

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
  answer: number | string;
  solution: string;
  fraction?: boolean;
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

function gcdOf(a: number, b: number): number {
  return b === 0 ? Math.abs(a) : gcdOf(b, a % b);
}

/**
 * Fraction answers use the repository's fraction_input format: the canonical
 * answer is an improper fraction in lowest terms and the evaluator accepts
 * equivalent forms on the way in.
 */
function fraction(numerator: number, denominator: number): string {
  if (denominator === 0) throw new Error('Fraction with a zero denominator');
  const sign = denominator < 0 ? -1 : 1;
  const divisor = gcdOf(numerator, denominator) || 1;
  return (sign * numerator) / divisor + '/' + (sign * denominator) / divisor;
}

const fractionTask = (prompt: string, answer: string, solution: string): DraftTask => ({ prompt, answer, solution, fraction: true });

/** A mixed number as an improper numerator over its denominator. */
const improper = (whole: number, numerator: number, denominator: number) => whole * denominator + numerator;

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

const fmt = (value: number) => String(Number(value.toFixed(10)));

/** One decimal place values built from an integer, so shifts stay exact. */
function decimal(k: number, offset: number) {
  const { a } = parameters(k, offset);
  return Number((a + ((k % 9) + 1) / 10).toFixed(1));
}

const DECIMAL_SHIFT: TopicAuthor = {
  hints: {
    identify: 'Look at the power of ten in the question and decide whether the number is being made larger or smaller.',
    method: 'Multiplying by ten moves every digit one place to the left, a hundred moves two places, and a thousand moves three.',
    apply: 'Dividing works the same way to the right, so keep the digits in order and fill any empty places with zeros.',
    check: 'Undo the step by multiplying or dividing by the same power of ten and confirm you recover the starting number.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const x = decimal(k, OFFSET(0, 0)); return task(`Work out ${fmt(x)} × 10.`, x * 10, `Each digit moves one place to the left, so ${fmt(x)} × 10 = ${fmt(x * 10)}.`); },
      (k) => { const x = decimal(k, OFFSET(0, 1)); return task(`Work out ${fmt(x)} × 100.`, x * 100, `Each digit moves two places to the left, so ${fmt(x)} × 100 = ${fmt(x * 100)}.`); },
      (k) => { const x = decimal(k, OFFSET(0, 2)); return task(`Work out ${fmt(x)} ÷ 10.`, x / 10, `Each digit moves one place to the right, so ${fmt(x)} ÷ 10 = ${fmt(x / 10)}.`); },
      (k) => { const x = decimal(k, OFFSET(0, 3)); return task(`Work out ${fmt(x)} ÷ 100.`, x / 100, `Each digit moves two places to the right, so ${fmt(x)} ÷ 100 = ${fmt(x / 100)}.`); },
      (k) => { const { a } = parameters(k, OFFSET(0, 4)); return task(`Work out ${a} × 1000.`, a * 1000, `Each digit moves three places to the left, so ${a} × 1000 = ${a * 1000}.`); },
    ],
    independent_check: [
      (k) => { const x = decimal(k, OFFSET(1, 0)); return task(`Find ${fmt(x)} ÷ 1000.`, x / 1000, `Each digit moves three places to the right, so ${fmt(x)} ÷ 1000 = ${fmt(x / 1000)}.`); },
      (k) => { const { c } = parameters(k, OFFSET(1, 1)); const cm = (10 * k + c) * 10; return task(`Convert ${cm} cm to metres. Give the answer in metres.`, cm / 100, `${cm} cm is ${cm} ÷ 100 = ${fmt(cm / 100)} m.`); },
      (k) => { const { b } = parameters(k, OFFSET(1, 2)); const metres = 10 * k + b; return task(`Convert ${metres} m to centimetres. Give the answer in centimetres.`, metres * 100, `One metre is a hundred centimetres, so ${metres} m = ${metres * 100} cm.`); },
      (k) => { const x = decimal(k, OFFSET(1, 3)); return task(`Find ${fmt(x)} × 1000.`, x * 1000, `Each digit moves three places to the left, so ${fmt(x)} × 1000 = ${fmt(x * 1000)}.`); },
      (k) => { const { a } = parameters(k, OFFSET(1, 4)); const grams = a * 100; return task(`Convert ${grams} g to kilograms. Give the answer in kilograms.`, grams / 1000, `${grams} g is ${grams} ÷ 1000 = ${fmt(grams / 1000)} kg.`); },
    ],
    transfer: [
      (k) => { const x = decimal(k, OFFSET(2, 0)); return task(`A ribbon is ${fmt(x)} m long and is cut into 10 equal pieces. How long is each piece in metres?`, x / 10, `Each piece is ${fmt(x)} ÷ 10 = ${fmt(x / 10)} m.`); },
      (k) => { const x = decimal(k, OFFSET(2, 1)); return task(`A bottle holds ${fmt(x)} litres of juice. How many litres do 100 such bottles hold?`, x * 100, `Each digit moves two places to the left, so ${fmt(x)} × 100 = ${fmt(x * 100)} litres.`); },
      (k) => { const { b } = parameters(k, OFFSET(2, 2)); const mass = (10 * k + b) * 10; return task(`A packet of rice has a mass of ${mass} g. What is the total mass in grams of 10 such packets?`, mass * 10, `Each digit moves one place to the left, so ${mass} × 10 = ${mass * 10} g.`); },
      (k) => { const x = decimal(k, OFFSET(2, 3)); return task(`A sack has a mass of ${fmt(x)} kg. What is its mass in grams?`, x * 1000, `One kilogram is a thousand grams, so ${fmt(x)} × 1000 = ${fmt(x * 1000)} g.`); },
      (k) => { const x = decimal(k, OFFSET(2, 4)); return task(`${fmt(x)} litres of water is poured equally into 100 cups. How many litres are in each cup?`, x / 100, `Each cup holds ${fmt(x)} ÷ 100 = ${fmt(x / 100)} litres.`); },
    ],
    retention_check: [
      (k) => { const x = decimal(k, OFFSET(3, 0)); return task(`Recall the place-value rule, then work out ${fmt(x)} × 10.`, x * 10, `Each digit moves one place to the left, so the answer is ${fmt(x * 10)}.`); },
      (k) => { const x = decimal(k, OFFSET(3, 1)); return task(`Recall the place-value rule, then work out ${fmt(x)} ÷ 10.`, x / 10, `Each digit moves one place to the right, so the answer is ${fmt(x / 10)}.`); },
      (k) => { const x = decimal(k, OFFSET(3, 2)); return task(`Recall the place-value rule, then work out ${fmt(x)} × 100.`, x * 100, `Each digit moves two places to the left, so the answer is ${fmt(x * 100)}.`); },
      (k) => { const x = decimal(k, OFFSET(3, 3)); return task(`Recall the place-value rule, then work out ${fmt(x)} ÷ 100.`, x / 100, `Each digit moves two places to the right, so the answer is ${fmt(x / 100)}.`); },
      (k) => { const { a } = parameters(k, OFFSET(3, 4)); return task(`Recall the place-value rule, then work out ${a + 10} × 1000.`, (a + 10) * 1000, `Each digit moves three places to the left, so the answer is ${(a + 10) * 1000}.`); },
    ],
  },
};

/**
 * Whole-number angles in degrees. The step is coprime with the range, so the
 * forty internal variants of one archetype never repeat the same angle.
 */
function angle(k: number, offset: number, span: number) {
  const table = span === 90 ? { low: 15, range: 50, step: 7 }
    : span === 180 ? { low: 15, range: 140, step: 9 }
      : { low: 20, range: 300, step: 13 };
  return {
    first: table.low + ((table.step * (k - 1) + offset) % table.range),
    second: 10 + ((7 * (k - 1) + offset * 3) % 15),
  };
}

const ANGLE_RELATIONS: TopicAuthor = {
  hints: {
    identify: 'Decide which angle fact the figure shows: a straight line, a full turn, a right angle, or two intersecting lines.',
    method: 'Angles on a straight line add to half a turn, angles at a point add to a full turn, and two parts of a right angle add to a right angle.',
    apply: 'Write the total for the fact you identified, then subtract the angles you already know.',
    check: 'Add your answer to the given angles and confirm the sum matches the total for that angle fact.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const { first } = angle(k, OFFSET(0, 0), 180); return task(`Two angles lie on a straight line. One angle is ${first}°. Find the other angle in degrees.`, 180 - first, `Angles on a straight line add to 180°: 180° − ${first}° = ${180 - first}°.`); },
      (k) => { const { first } = angle(k, OFFSET(0, 1), 90); return task(`Two angles fit together to make a right angle. One angle is ${first}°. Find the other angle in degrees.`, 90 - first, `A right angle is 90°: 90° − ${first}° = ${90 - first}°.`); },
      (k) => { const { first } = angle(k, OFFSET(0, 2), 360); return task(`Two angles meet at a point. One angle is ${first}°. The other angle completes the full turn. Find it in degrees.`, 360 - first, `A full turn is 360°: 360° − ${first}° = ${360 - first}°.`); },
      (k) => { const { first, second } = angle(k, OFFSET(0, 3), 180); const small = Math.min(first, second), large = Math.max(first, second); return task(`Three angles lie on a straight line. Two of them are ${small}° and ${large}°. Find the third angle in degrees.`, 180 - small - large, `Angles on a straight line add to 180°: 180° − ${small}° − ${large}° = ${180 - small - large}°.`); },
      (k) => { const { first } = angle(k, OFFSET(0, 4), 180); return task(`Two straight lines cross. One angle at the crossing is ${first}°. Find the angle vertically opposite it, in degrees.`, first, `Vertically opposite angles are equal, so the angle is ${first}°.`); },
    ],
    independent_check: [
      (k) => { const { first, second } = angle(k, OFFSET(1, 0), 360); return task(`Three angles meet at a point. Two of them are ${first}° and ${second}°. Find the third angle in degrees.`, 360 - first - second, `Angles at a point add to 360°: 360° − ${first}° − ${second}° = ${360 - first - second}°.`); },
      (k) => { const { first } = angle(k, OFFSET(1, 1), 180); return task(`Work out the angle that makes a straight line with an angle of ${first}°. Give the answer in degrees.`, 180 - first, `180° − ${first}° = ${180 - first}°.`); },
      (k) => { const { first } = angle(k, OFFSET(1, 2), 90); return task(`Work out the angle that completes a right angle with an angle of ${first}°. Give the answer in degrees.`, 90 - first, `90° − ${first}° = ${90 - first}°.`); },
      (k) => { const { first, second } = angle(k, OFFSET(1, 3), 180); const small = Math.min(first, second), large = Math.max(first, second); return task(`Two adjacent angles on a straight line are ${small}° and ${large}°. Work out the third angle on the same line, in degrees.`, 180 - small - large, `180° − ${small}° − ${large}° = ${180 - small - large}°.`); },
      (k) => { const { first } = angle(k, OFFSET(1, 4), 360); return task(`Work out the angle that completes a full turn with an angle of ${first}°. Give the answer in degrees.`, 360 - first, `360° − ${first}° = ${360 - first}°.`); },
    ],
    transfer: [
      (k) => { const { first } = angle(k, OFFSET(2, 0), 180); return task(`A ramp leans against a flat floor so that the angle between the ramp and the floor is ${first}°. The angle between the ramp and the wall above the floor is on the same straight line. How many degrees is that angle?`, 180 - first, `The floor line is straight, so the two angles add to 180°: 180° − ${first}° = ${180 - first}°.`); },
      (k) => { const { first } = angle(k, OFFSET(2, 1), 360); return task(`A fan turns through ${first}° and then keeps turning to complete one full turn. How many more degrees does it turn?`, 360 - first, `One full turn is 360°, so ${360}° − ${first}° = ${360 - first}°.`); },
      (k) => { const { first, second } = angle(k, OFFSET(2, 2), 180); const small = Math.min(first, second), large = Math.max(first, second); return task(`A plank rests along a straight edge and two angles are marked on one side: ${small}° and ${large}°. What is the remaining angle in degrees?`, 180 - small - large, `The straight edge holds 180°, so 180° − ${small}° − ${large}° = ${180 - small - large}°.`); },
      (k) => { const { first } = angle(k, OFFSET(2, 3), 90); return task(`A corner of a page is a right angle. One part of it is ${first}°. How many degrees is the other part?`, 90 - first, `A right angle is 90°, so 90° − ${first}° = ${90 - first}°.`); },
      (k) => { const { first, second } = angle(k, OFFSET(2, 4), 360); return task(`Two straight lines cross at a point. One pair of vertically opposite angles is ${first}° each and another pair is ${second}° each. What is the sum of all four angles at the crossing, in degrees?`, 360, `The four angles at a point add to one full turn, ${360}°.`); },
    ],
    retention_check: [
      (k) => { const { first } = angle(k, OFFSET(3, 0), 180); return task(`Recall the straight-line fact: one angle on a line is ${first}°. Give the other angle in degrees.`, 180 - first, `Angles on a straight line add to 180°, so the answer is ${180 - first}°.`); },
      (k) => { const { first } = angle(k, OFFSET(3, 1), 360); return task(`Recall the full-turn fact: one angle at a point is ${first}°. Give the angle that completes the turn, in degrees.`, 360 - first, `Angles at a point add to 360°, so the answer is ${360 - first}°.`); },
      (k) => { const { first } = angle(k, OFFSET(3, 2), 90); return task(`Recall the right-angle fact: one part of a right angle is ${first}°. Give the other part in degrees.`, 90 - first, `A right angle is 90°, so the answer is ${90 - first}°.`); },
      (k) => { const { first } = angle(k, OFFSET(3, 3), 180); return task(`Recall the vertical-angle fact: two lines cross and one angle is ${first}°. Give the angle vertically opposite it, in degrees.`, first, `Vertically opposite angles are equal, so the answer is ${first}°.`); },
      (k) => { const { first } = angle(k, OFFSET(3, 4), 180); return task(`Recall the straight-line total: an angle of ${first}° sits on a line with one other angle. Give the straight-line total in degrees.`, 180, `Angles on a straight line always add to 180°.`); },
    ],
  },
};

const RATE: TopicAuthor = {
  hints: {
    identify: 'Find the two quantities in the question and work out which one describes a single unit.',
    method: 'A rate compares a quantity with one unit, so one quantity is multiplied or shared to reach the other.',
    apply: 'Write the rate for a single unit first, then multiply by the number of units the question asks about.',
    check: 'Divide your answer back by the number of units and confirm you recover the single-unit rate.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const { a } = parameters(k, OFFSET(0, 0)); const count = 10 * k + a; return task(`A shop sells pencils at $${a} each. What is the cost in dollars of ${count} pencils?`, a * count, `One pencil costs $${a}, so ${count} pencils cost ${count} × $${a} = $${a * count}.`); },
      (k) => { const { a } = parameters(k, OFFSET(0, 1)); const pack = [2, 3, 4, 5, 6, 8][k % 6]; const total = pack * a; return task(`${pack} identical books cost $${total}. What is the cost of one book in dollars?`, a, `$${total} shared among ${pack} books is ${total} ÷ ${pack} = $${a} each.`); },
      (k) => { const { a } = parameters(k, OFFSET(0, 2)); const minutes = 10 * k + a; return task(`A tap flows at ${a} litres a minute. How many litres flow in ${minutes} minutes?`, a * minutes, `${a} litres each minute for ${minutes} minutes is ${a} × ${minutes} = ${a * minutes} litres.`); },
      (k) => { const { a, d } = parameters(k, OFFSET(0, 3)); const litres = 10 * k + d; const perLitre = a + 5; return task(`A car travels ${perLitre} km on one litre of petrol. How far does it travel in km on ${litres} litres?`, perLitre * litres, `${perLitre} km for each litre, so ${litres} litres give ${perLitre} × ${litres} = ${perLitre * litres} km.`); },
      (k) => { const { a } = parameters(k, OFFSET(0, 4)); const bags = [2, 3, 4, 5, 6, 8][k % 6]; const total = bags * a; return task(`${total} kg of rice is shared equally into ${bags} bags. How many kg are in each bag?`, a, `${total} kg shared into ${bags} bags is ${total} ÷ ${bags} = ${a} kg each.`); },
    ],
    independent_check: [
      (k) => { const { a } = parameters(k, OFFSET(1, 0)); const hours = [2, 3, 4, 5, 6][k % 5]; const perHour = a + 6; return task(`A train travels ${hours * perHour} km in ${hours} hours at a steady speed. Work out its speed in km per hour.`, perHour, `${hours * perHour} km in ${hours} hours is ${hours * perHour} ÷ ${hours} = ${perHour} km per hour.`); },
      (k) => { const { a } = parameters(k, OFFSET(1, 1)); const items = [4, 5, 6, 8, 10][k % 5]; const total = items * a; return task(`Work out the cost of one item in dollars when ${items} items cost $${total} altogether.`, a, `$${total} ÷ ${items} = $${a} for one item.`); },
      (k) => { const { a, b } = parameters(k, OFFSET(1, 2)); const perMinute = a + 2; return task(`A printer prints ${perMinute} pages a minute. Work out how many pages it prints in ${b * 10} minutes.`, perMinute * b * 10, `${perMinute} × ${b * 10} = ${perMinute * b * 10} pages.`); },
      (k) => { const { a } = parameters(k, OFFSET(1, 3)); const hours = [2, 3, 4, 5][k % 4]; const perHour = a + 3; return task(`A tank receives ${hours * perHour} litres in ${hours} hours at a steady rate. Work out how many litres arrive each hour.`, perHour, `${hours * perHour} ÷ ${hours} = ${perHour} litres each hour.`); },
      (k) => { const { a, b } = parameters(k, OFFSET(1, 4)); const boxes = a + 1; return task(`A worker packs ${boxes} boxes an hour. Work out how many boxes are packed in ${b * 5} hours.`, boxes * b * 5, `${boxes} × ${b * 5} = ${boxes * b * 5} boxes.`); },
    ],
    transfer: [
      (k) => { const { a } = parameters(k, OFFSET(2, 0)); const total = 5 * (a + 6); return task(`A 5 kg bag of rice costs $${total}. What is the cost of one kilogram in dollars?`, a + 6, `$${total} ÷ 5 = $${a + 6} for each kilogram.`); },
      (k) => { const { a, b } = parameters(k, OFFSET(2, 1)); const grams = a + 9; return task(`A recipe uses ${grams} g of flour for each cake. How many grams of flour are needed for ${b * 4} cakes?`, grams * b * 4, `${grams} × ${b * 4} = ${grams * b * 4} g.`); },
      (k) => { const { a, b } = parameters(k, OFFSET(2, 2)); const speed = a + 11; return task(`A bus travels at ${speed} km per hour for ${b * 3} hours. How many kilometres does it travel?`, speed * b * 3, `${speed} × ${b * 3} = ${speed * b * 3} km.`); },
      (k) => { const { a } = parameters(k, OFFSET(2, 3)); const perMinute = [2, 3, 4, 5, 6][k % 5]; const litres = perMinute * (a + 4); return task(`A tap fills ${litres} litres in ${a + 4} minutes at a steady rate. How many minutes would it take to fill a tank of ${litres * 2} litres?`, (a + 4) * 2, `${litres} litres take ${a + 4} minutes, so ${litres * 2} litres take ${(a + 4) * 2} minutes.`); },
      (k) => { const { a } = parameters(k, OFFSET(2, 4)); const price = a + 2; const packTotal = 3 * price; return task(`A shop sells 3 pens for $${packTotal}. How much would 9 of the same pens cost in dollars?`, 3 * packTotal, `3 pens cost $${packTotal}, so 9 pens cost 3 × $${packTotal} = $${3 * packTotal}.`); },
    ],
    retention_check: [
      (k) => { const { a } = parameters(k, OFFSET(3, 0)); const items = [3, 4, 5, 6][k % 4]; const total = items * a; return task(`Recall the unit-rate rule: ${items} items cost $${total}. Give the cost of one item in dollars.`, a, `${total} ÷ ${items} = $${a}.`); },
      (k) => { const { a, b } = parameters(k, OFFSET(3, 1)); const speed = a + 4; return task(`Recall the unit-rate rule: a cyclist rides at ${speed} km per hour for ${b * 2} hours. Give the distance in km.`, speed * b * 2, `${speed} × ${b * 2} = ${speed * b * 2} km.`); },
      (k) => { const { a } = parameters(k, OFFSET(3, 2)); const hours = [2, 3, 4][k % 3]; const perHour = a + 8; return task(`Recall the unit-rate rule: a pump moves ${hours * perHour} litres in ${hours} hours. Give the litres each hour.`, perHour, `${hours * perHour} ÷ ${hours} = ${perHour} litres each hour.`); },
      (k) => { const { a } = parameters(k, OFFSET(3, 3)); const bags = [4, 5, 6][k % 3]; const total = bags * (a + 1); return task(`Recall the unit-rate rule: ${bags} bags hold ${total} kg altogether. Give the kilograms in each bag.`, a + 1, `${total} ÷ ${bags} = ${a + 1} kg in each bag.`); },
      (k) => { const { a, b } = parameters(k, OFFSET(3, 4)); const price = a + 7; return task(`Recall the unit-rate rule: one item costs $${price}. Give the cost in dollars of ${b * 6} items.`, price * b * 6, `${price} × ${b * 6} = $${price * b * 6}.`); },
    ],
  },
};

/** Fraction of a quantity where the quantity is a multiple of the denominator. */
function fractionOf(k: number, denominator: number) {
  const numerator = 1 + (k % (denominator - 1));
  const groups = 3 + k;
  const quantity = denominator * groups;
  return { numerator, denominator, groups, quantity, answer: numerator * groups };
}

const FRACTION_MULTIPLY: TopicAuthor = {
  hints: {
    identify: 'Read the denominator to see how many equal parts the whole is split into, and the numerator to see how many parts are taken.',
    method: 'To take a fraction of a quantity, divide the quantity by the denominator and multiply by the numerator.',
    apply: 'Share the quantity into equal parts first, then take the number of parts the numerator names.',
    check: 'Your answer must be smaller than the whole quantity, and the parts you took plus the parts left must make the whole.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const f = fractionOf(k, 3); return task(`What is ${f.numerator}/3 of ${f.quantity}?`, f.answer, `${f.quantity} ÷ 3 = ${f.groups}, then ${f.groups} × ${f.numerator} = ${f.answer}.`); },
      (k) => { const f = fractionOf(k, 4); return task(`Multiply ${f.numerator}/4 by ${f.quantity}.`, f.answer, `${f.quantity} ÷ 4 = ${f.groups}, then ${f.groups} × ${f.numerator} = ${f.answer}.`); },
      (k) => { const f = fractionOf(k, 4); return task(`A recipe needs ${f.numerator}/4 kg of flour for one cake. How many kg of flour are needed for ${f.quantity} cakes?`, (f.numerator * f.quantity) / 4, `${f.quantity} cakes need ${f.quantity} × ${f.numerator}/4 = ${(f.numerator * f.quantity) / 4} kg.`); },
      (k) => { const f = fractionOf(k, 5); return task(`Find ${f.numerator}/5 of ${f.quantity} pupils.`, f.answer, `${f.quantity} ÷ 5 = ${f.groups}, then ${f.groups} × ${f.numerator} = ${f.answer} pupils.`); },
      (k) => { const f = fractionOf(k, 6); return task(`What is ${f.numerator}/6 of ${f.quantity} minutes?`, f.answer, `${f.quantity} ÷ 6 = ${f.groups}, then ${f.groups} × ${f.numerator} = ${f.answer} minutes.`); },
    ],
    independent_check: [
      (k) => { const f = fractionOf(k, 8); return task(`Work out ${f.numerator}/8 × ${f.quantity}.`, f.answer, `${f.quantity} ÷ 8 = ${f.groups}, then ${f.groups} × ${f.numerator} = ${f.answer}.`); },
      (k) => { const f = fractionOf(k, 7); return task(`Work out ${f.numerator}/7 of ${f.quantity}.`, f.answer, `${f.quantity} ÷ 7 = ${f.groups}, then ${f.groups} × ${f.numerator} = ${f.answer}.`); },
      (k) => { const f = fractionOf(k, 9); return task(`Work out ${f.numerator}/9 × ${f.quantity}.`, f.answer, `${f.quantity} ÷ 9 = ${f.groups}, then ${f.groups} × ${f.numerator} = ${f.answer}.`); },
      (k) => { const f = fractionOf(k, 5); return task(`Work out ${f.numerator}/5 of ${f.quantity} kg.`, f.answer, `${f.quantity} ÷ 5 = ${f.groups}, then ${f.groups} × ${f.numerator} = ${f.answer} kg.`); },
      (k) => { const f = fractionOf(k, 6); return task(`Find ${f.numerator}/6 × ${f.quantity}.`, f.answer, `${f.quantity} ÷ 6 = ${f.groups}, then ${f.groups} × ${f.numerator} = ${f.answer}.`); },
    ],
    transfer: [
      (k) => { const f = fractionOf(k, 4); return task(`A tank is ${f.numerator}/4 full. When full the tank holds ${f.quantity} litres. How many litres are in the tank?`, f.answer, `${f.quantity} ÷ 4 = ${f.groups}, then ${f.groups} × ${f.numerator} = ${f.answer} litres.`); },
      (k) => { const f = fractionOf(k, 5); return task(`A class has ${f.quantity} pupils and ${f.numerator}/5 of them walk to school. How many pupils walk to school?`, f.answer, `${f.quantity} ÷ 5 = ${f.groups}, then ${f.groups} × ${f.numerator} = ${f.answer} pupils.`); },
      (k) => { const f = fractionOf(k, 8); return task(`Each packet holds ${f.numerator}/8 kg of rice. How many kg do ${f.quantity} packets hold?`, (f.numerator * f.quantity) / 8, `${f.quantity} × ${f.numerator}/8 = ${(f.numerator * f.quantity) / 8} kg.`); },
      (k) => { const f = fractionOf(k, 6); return task(`A farmer sells ${f.numerator}/6 of ${f.quantity} eggs at a market. How many eggs are sold?`, f.answer, `${f.quantity} ÷ 6 = ${f.groups}, then ${f.groups} × ${f.numerator} = ${f.answer} eggs.`); },
      (k) => { const f = fractionOf(k, 3); return task(`A pupil reads ${f.numerator}/3 of a ${f.quantity}-page book. How many pages are read?`, f.answer, `${f.quantity} ÷ 3 = ${f.groups}, then ${f.groups} × ${f.numerator} = ${f.answer} pages.`); },
    ],
    retention_check: [
      (k) => { const f = fractionOf(k, 2); return task(`Recall the half rule: what is 1/2 of ${f.quantity}?`, f.quantity / 2, `Half of ${f.quantity} is ${f.quantity / 2}.`); },
      (k) => { const f = fractionOf(k, 3); return task(`Recall the third rule: what is 1/3 of ${f.quantity}?`, f.groups, `${f.quantity} ÷ 3 = ${f.groups}.`); },
      (k) => { const f = fractionOf(k, 4); return task(`Recall the quarter rule: what is 1/4 of ${f.quantity}?`, f.groups, `${f.quantity} ÷ 4 = ${f.groups}.`); },
      (k) => { const f = fractionOf(k, 5); return task(`Recall the fifth rule: what is ${f.numerator}/5 of ${f.quantity}?`, f.answer, `${f.quantity} ÷ 5 = ${f.groups}, then ${f.groups} × ${f.numerator} = ${f.answer}.`); },
      (k) => { const f = fractionOf(k, 8); return task(`Recall the whole rule: what is 8/8 of ${f.quantity}?`, f.quantity, `Eight eighths is the whole, so the answer is ${f.quantity}.`); },
    ],
  },
};

/** Cuboid and tank dimensions. One dimension is unique per variant, so prompts never repeat. */
function box(k: number, offset: number) {
  return {
    length: 20 + k + (offset % 3),
    breadth: 3 + ((k * 3 + offset) % 7),
    height: 4 + ((k * 5 + offset) % 6),
  };
}

const VOLUME_FORMULA: TopicAuthor = {
  hints: {
    identify: 'Find the three dimensions of the solid, or the base area and the height when the shape is described that way.',
    method: 'The volume of a cuboid is length multiplied by breadth multiplied by height, and a cube is a cuboid with equal edges.',
    apply: 'Multiply the base area by the height, or multiply the three edge lengths together, keeping the cubic unit.',
    check: 'Divide the volume by two of the dimensions and confirm you recover the third.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const { length, breadth, height } = box(k, OFFSET(0, 0)); return task(`A cuboid is ${length} cm long, ${breadth} cm wide and ${height} cm high. Find its volume in cm³.`, length * breadth * height, `Volume = ${length} × ${breadth} × ${height} = ${length * breadth * height} cm³.`); },
      (k) => { const { length, breadth, height } = box(k, OFFSET(0, 1)); const volume = length * breadth * height; return task(`A cuboid has volume ${volume} cm³, length ${length} cm and breadth ${breadth} cm. Find its height in cm.`, height, `Height = ${volume} ÷ (${length} × ${breadth}) = ${volume} ÷ ${length * breadth} = ${height} cm.`); },
      (k) => { const area = 10 * k + 5; const height = 2 + (k % 6); return task(`A tank has a base area of ${area} cm² and a height of ${height} cm. Find its volume in cm³.`, area * height, `Volume = base area × height = ${area} × ${height} = ${area * height} cm³.`); },
      (k) => { const { length, breadth, height } = box(k, OFFSET(0, 3)); const volume = length * breadth * height; return task(`A cuboid of volume ${volume} cm³ is ${breadth} cm wide and ${height} cm high. Find its length in cm.`, length, `Length = ${volume} ÷ (${breadth} × ${height}) = ${volume} ÷ ${breadth * height} = ${length} cm.`); },
      (k) => { const area = 100 * (10 + k); return task(`A water tank holds ${area} cm³ when full. How many litres is that?`, area / 1000, `One litre is 1000 cm³, so ${area} ÷ 1000 = ${area / 1000} litres.`); },
    ],
    independent_check: [
      (k) => { const { length, breadth, height } = box(k, OFFSET(1, 0)); return task(`Work out the volume in cm³ of a cuboid measuring ${length} cm by ${breadth} cm by ${height} cm.`, length * breadth * height, `${length} × ${breadth} × ${height} = ${length * breadth * height} cm³.`); },
      (k) => { const area = 10 * k + 3; const height = 3 + (k % 5); return task(`Work out the volume in cm³ of a solid with base area ${area} cm² and height ${height} cm.`, area * height, `${area} × ${height} = ${area * height} cm³.`); },
      (k) => { const { length, breadth, height } = box(k, OFFSET(1, 2)); const volume = length * breadth * height; return task(`Work out the breadth in cm of a cuboid with volume ${volume} cm³, length ${length} cm and height ${height} cm.`, breadth, `${volume} ÷ (${length} × ${height}) = ${volume} ÷ ${length * height} = ${breadth} cm.`); },
      (k) => { const area = 10 * k + 7; const height = 4 + (k % 4); return task(`Work out the volume in cm³ of a container whose base area is ${area} cm² and whose height is ${height} cm.`, area * height, `${area} × ${height} = ${area * height} cm³.`); },
      (k) => { const litres = 10 + k; return task(`Work out the volume in cm³ of a tank that holds ${litres} litres.`, litres * 1000, `One litre is 1000 cm³, so ${litres} × 1000 = ${litres * 1000} cm³.`); },
    ],
    transfer: [
      (k) => { const { length, breadth, height } = box(k, OFFSET(2, 0)); return task(`A fish tank is ${length} cm long, ${breadth} cm wide and ${height} cm high. What is its volume in cm³?`, length * breadth * height, `Volume = ${length} × ${breadth} × ${height} = ${length * breadth * height} cm³.`); },
      (k) => { const { breadth, height } = box(k, OFFSET(2, 1)); const volume = breadth * breadth * height; return task(`A carton has volume ${volume} cm³ and a square base of ${breadth} cm by ${breadth} cm. What is its height in cm?`, height, `Height = ${volume} ÷ (${breadth} × ${breadth}) = ${volume} ÷ ${breadth * breadth} = ${height} cm.`); },
      (k) => { const edge = 2; const { length, breadth, height } = { length: 2 * (10 * k + 2), breadth: 2 * (3 + (k % 6)), height: 2 * (2 + (k % 5)) }; return task(`A box measuring ${length} cm by ${breadth} cm by ${height} cm is packed with cubes of edge ${edge} cm. How many cubes fill the box?`, (length / edge) * (breadth / edge) * (height / edge), `The box holds ${length / edge} × ${breadth / edge} × ${height / edge} = ${(length / edge) * (breadth / edge) * (height / edge)} cubes.`); },
      (k) => { const area = 10 * k + 4; const depth = 5 + (k % 6); return task(`A swimming pool has a base area of ${area} m² and a depth of ${depth} m. What is its volume in m³?`, area * depth, `Volume = ${area} × ${depth} = ${area * depth} m³.`); },
      (k) => { const volume = 2000 * (k + 3); return task(`A tank of volume ${volume} cm³ is filled with water. How many litres of water does it hold when one litre is 1000 cm³?`, volume / 1000, `Volume ÷ 1000 = ${volume / 1000} litres.`); },
    ],
    retention_check: [
      (k) => { const { length, breadth, height } = box(k, OFFSET(3, 0)); return task(`Remember the volume rule: multiply ${length}, ${breadth} and ${height}. Give the volume.`, length * breadth * height, `${length} × ${breadth} × ${height} = ${length * breadth * height}.`); },
      (k) => { const area = 10 * k + 8; const height = 6 + (k % 4); return task(`Remember the volume rule: base area ${area} cm² and height ${height} cm. Give the volume in cm³.`, area * height, `${area} × ${height} = ${area * height} cm³.`); },
      (k) => { const litres = 20 + k; return task(`Remember the litre rule: a container holds ${litres} litres. Give its volume in cm³.`, litres * 1000, `${litres} × 1000 = ${litres * 1000} cm³.`); },
      (k) => { const { length, breadth, height } = box(k, OFFSET(3, 3)); const volume = length * breadth * height; return task(`Remember the volume rule: volume ${volume} cm³ with length ${length} cm and breadth ${breadth} cm. Give the height in cm.`, height, `${volume} ÷ ${length * breadth} = ${height} cm.`); },
      (k) => { const area = 100 * (30 + k); return task(`Remember the litre rule: a tank holds ${area} cm³. Give the volume in litres.`, area / 1000, `${area} ÷ 1000 = ${area / 1000} litres.`); },
    ],
  },
};

/** Triangle angles in degrees, spread over the ranges a school triangle takes. */
function twoAngles(k: number, offset: number) {
  return {
    first: 40 + ((13 * (k - 1) + offset) % 60),
    second: 10 + ((7 * (k - 1) + offset) % 15),
  };
}

function isoscelesBase(k: number, offset: number) {
  return 40 + ((7 * (k - 1) + offset) % 50);
}

function rightAnglePartner(k: number, offset: number) {
  return 25 + ((9 * (k - 1) + offset) % 55);
}

const TRIANGLE_PROPERTIES: TopicAuthor = {
  hints: {
    identify: 'Mark the angles you know and decide which triangle fact applies: the angle sum, an isosceles pair, a right angle, or equal angles in an equilateral triangle.',
    method: 'The three angles of any triangle add to half a turn, and an isosceles triangle has two equal base angles.',
    apply: 'Write the triangle total, subtract the angles you know, and halve when two equal angles are involved.',
    check: 'Add the three angles of your answer together and confirm they make the triangle total.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const { first, second } = twoAngles(k, OFFSET(0, 0)); return task(`Two angles of a triangle are ${first}° and ${second}°. Find the third angle in degrees.`, 180 - first - second, `The three angles add to 180°: 180° − ${first}° − ${second}° = ${180 - first - second}°.`); },
      (k) => { const first = isoscelesBase(k, OFFSET(0, 1)); return task(`An isosceles triangle has two equal angles of ${first}° each. Find the third angle in degrees.`, 180 - 2 * first, `The equal angles take 2 × ${first}° = ${2 * first}°, so the third angle is 180° − ${2 * first}° = ${180 - 2 * first}°.`); },
      (k) => { const first = rightAnglePartner(k, OFFSET(0, 2)); return task(`A triangle has a right angle and another angle of ${first}°. Find the third angle in degrees.`, 90 - first, `The angle sum is 180°, so the third angle is 180° − 90° − ${first}° = ${90 - first}°.`); },
      (k) => { const perimeter = 10 * k + 6; return task(`An equilateral triangle has a perimeter of ${perimeter} cm and three equal angles. Find one angle in degrees.`, 60, `The three angles are equal and add to 180°, so each is 180° ÷ 3 = 60°.`); },
      (k) => { const first = rightAnglePartner(k, OFFSET(0, 4)); return task(`Two angles of a triangle are ${first}° and ${180 - first - 20}°. What is the sum of all three angles in degrees?`, 180, `The angles of any triangle always add to 180°.`); },
    ],
    independent_check: [
      (k) => { const { first, second } = twoAngles(k, OFFSET(1, 0)); return task(`Work out the third angle in degrees of a triangle with angles ${first}° and ${second}°.`, 180 - first - second, `180° − ${first}° − ${second}° = ${180 - first - second}°.`); },
      (k) => { const first = isoscelesBase(k, OFFSET(1, 1)); return task(`Work out the third angle in degrees of an isosceles triangle whose two equal angles are ${first}° each.`, 180 - 2 * first, `180° − ${2 * first}° = ${180 - 2 * first}°.`); },
      (k) => { const first = rightAnglePartner(k, OFFSET(1, 2)); return task(`Work out the third angle in degrees of a right-angled triangle with one angle of ${first}°.`, 90 - first, `180° − 90° − ${first}° = ${90 - first}°.`); },
      (k) => { const side = 10 * k + 4; return task(`Work out one angle in degrees of an equilateral triangle with sides of ${side} cm.`, 60, `Every angle of an equilateral triangle is 180° ÷ 3 = 60°.`); },
      (k) => { const first = rightAnglePartner(k, OFFSET(1, 4)); return task(`Work out the angle marked in a triangle whose other two angles are ${first}° and ${180 - first - 25}°.`, 25, `180° − ${first}° − ${180 - first - 25}° = 25°.`); },
    ],
    transfer: [
      (k) => { const { first, second } = twoAngles(k, OFFSET(2, 0)); return task(`Two corners of a triangular sail are ${first}° and ${second}°. What is the third corner in degrees?`, 180 - first - second, `The corners of a triangle add to 180°: 180° − ${first}° − ${second}° = ${180 - first - second}°.`); },
      (k) => { const first = isoscelesBase(k, OFFSET(2, 1)); return task(`A roof is an isosceles triangle with two equal base angles of ${first}°. How many degrees is the angle at the top?`, 180 - 2 * first, `180° − ${2 * first}° = ${180 - 2 * first}°.`); },
      (k) => { const first = rightAnglePartner(k, OFFSET(2, 2)); return task(`A set square is a right-angled triangle. One of its other angles is ${first}°. How many degrees is the remaining angle?`, 90 - first, `180° − 90° − ${first}° = ${90 - first}°.`); },
      (k) => { const perimeter = 10 * k + 9; return task(`Three identical road signs form equilateral triangles with a total perimeter of ${perimeter} cm. How many degrees is each angle of one sign?`, 60, `Each angle of an equilateral triangle is 180° ÷ 3 = 60°.`); },
      (k) => { const first = rightAnglePartner(k, OFFSET(2, 4)); return task(`A triangular tile has angles of ${first}° and ${90 - first}° and one right angle. How many degrees do its three angles add up to?`, 180, `The angles of a triangle always add to 180°.`); },
    ],
    retention_check: [
      (k) => { const { first } = twoAngles(k, OFFSET(3, 0)); return task(`Remember the triangle angle sum: with one angle of ${first}°, what is the sum of the other two angles in degrees?`, 180 - first, `The three angles add to 180°, so the other two add to 180° − ${first}° = ${180 - first}°.`); },
      (k) => { const first = isoscelesBase(k, OFFSET(3, 1)); return task(`Remember the isosceles fact: two equal angles of ${first}° each. Give the total of those two angles in degrees.`, 2 * first, `2 × ${first}° = ${2 * first}°.`); },
      (k) => { const first = rightAnglePartner(k, OFFSET(3, 2)); return task(`Remember the right-angle fact: a triangle has a right angle and an angle of ${first}°. Give the third angle in degrees.`, 90 - first, `180° − 90° − ${first}° = ${90 - first}°.`); },
      (k) => { const side = 10 * k + 7; return task(`Remember the equilateral fact: a triangle has three equal sides of ${side} cm. Give one angle in degrees.`, 60, `An equilateral triangle has three angles of 60°.`); },
      (k) => { const { first } = twoAngles(k, OFFSET(3, 4)); return task(`Remember the triangle angle sum: one angle is ${first}°. Give the total of all three angles in degrees.`, 180, `The angles of a triangle always add to 180°.`); },
    ],
  },
};

/** Multiples of ten and a hundred, built so one printed factor is unique per variant. */
function tens(k: number, offset: number) {
  return {
    value: 100 + k + (offset % 4),
    hundreds: 100 * (7 + k) + offset,
    tens: 10 * (11 + k) + offset,
  };
}

const PLACE_VALUE_TENS: TopicAuthor = {
  hints: {
    identify: 'Look at the factor or divisor: a ten, a hundred or a thousand. Decide which way the digits move.',
    method: 'Multiplying by ten shifts every digit one place left, a hundred shifts two places and a thousand shifts three.',
    apply: 'Count the zeros in the factor, shift the digits that many places, and fill empty places with zeros.',
    check: 'Undo the step and confirm you recover the number you started with.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const { value } = tens(k, OFFSET(0, 0)); return task(`Work out ${value} × 10.`, value * 10, `${value} × 10 = ${value * 10}, because every digit moves one place to the left.`); },
      (k) => { const { value } = tens(k, OFFSET(0, 1)); const hundreds = (value + 100) * 100; return task(`Share ${hundreds} equally into 100 groups. How many are in each group?`, value + 100, `${hundreds} ÷ 100 = ${value + 100}, because every digit moves two places to the right.`); },
      (k) => { const { value } = tens(k, OFFSET(0, 2)); const big = (value + 200) * 10; return task(`Share ${big} equally into 10 groups. How many are in each group?`, value + 200, `${big} ÷ 10 = ${value + 200}.`); },
      (k) => { const multiple = 10 * (20 + k); return task(`How many tens are in ${multiple}?`, 20 + k, `${multiple} ÷ 10 = ${20 + k}, so there are ${20 + k} tens.`); },
      (k) => { const multiple = 100 * (12 + k); return task(`How many hundreds are in ${multiple}?`, 12 + k, `${multiple} ÷ 100 = ${12 + k}, so there are ${12 + k} hundreds.`); },
    ],
    independent_check: [
      (k) => { const { value } = tens(k, OFFSET(1, 0)); const product = (value + 300) * 1000; return task(`Work out ${value + 300} × 1000.`, product, `${value + 300} × 1000 = ${product}, because every digit moves three places to the left.`); },
      (k) => { const { value } = tens(k, OFFSET(1, 1)); const big = (value + 400) * 1000; return task(`Share ${big} equally into 1000 groups. How many are in each group?`, value + 400, `${big} ÷ 1000 = ${value + 400}.`); },
      (k) => { const { value } = tens(k, OFFSET(1, 2)); return task(`Work out ${value + 500} × 30.`, (value + 500) * 30, `${value + 500} × 30 = ${value + 500} × 3 × 10 = ${(value + 500) * 30}.`); },
      (k) => { const big = 30 * (7 + k); return task(`Share ${big} equally into 30 groups. How many are in each group?`, 7 + k, `${big} ÷ 30 = ${7 + k}.`); },
      (k) => { const value = 200 + k; return task(`Work out ${value} × 40.`, value * 40, `${value} × 40 = ${value} × 4 × 10 = ${value * 40}.`); },
    ],
    transfer: [
      (k) => { const boxes = 8 + k; return task(`A box holds 100 paper clips. How many clips are in ${boxes} boxes?`, 100 * boxes, `${boxes} × 100 = ${100 * boxes} clips.`); },
      (k) => { const bottles = 100 * (9 + k); return task(`A factory packs ${bottles} bottles into boxes of 100. How many boxes are filled?`, 9 + k, `${bottles} ÷ 100 = ${9 + k} boxes.`); },
      (k) => { const ribbon = 10 * (11 + k); return task(`A ribbon ${ribbon} cm long is cut into 10 equal pieces. How long is each piece in cm?`, 11 + k, `${ribbon} ÷ 10 = ${11 + k} cm for each piece.`); },
      (k) => { const water = 10 * (13 + k); return task(`A tank holds ${water} litres of water. How many 10-litre buckets can be filled from it?`, 13 + k, `${water} ÷ 10 = ${13 + k} buckets.`); },
      (k) => { const mass = 2 + k; return task(`Each packet has a mass of ${mass} g. What is the total mass in g of 1000 packets?`, mass * 1000, `${mass} × 1000 = ${mass * 1000} g.`); },
    ],
    retention_check: [
      (k) => { const { value } = tens(k, OFFSET(3, 0)); return task(`Remember the zeros rule, then work out ${value + 600} × 10.`, (value + 600) * 10, `Every digit moves one place to the left, so the answer is ${(value + 600) * 10}.`); },
      (k) => { const big = 10 * (31 + k); return task(`Remember the zeros rule, then share ${big} equally into 10 groups.`, 31 + k, `Every digit moves one place to the right, so the answer is ${31 + k}.`); },
      (k) => { const value = 400 + k; return task(`Remember the zeros rule, then work out ${value} × 100.`, value * 100, `Every digit moves two places to the left, so the answer is ${value * 100}.`); },
      (k) => { const big = 100 * (41 + k); return task(`Remember the zeros rule, then share ${big} equally into 100 groups.`, 41 + k, `Every digit moves two places to the right, so the answer is ${41 + k}.`); },
      (k) => { const multiple = 10 * (51 + k); return task(`Remember the zeros rule: how many tens are in ${multiple}?`, 51 + k, `${multiple} ÷ 10 = ${51 + k}.`); },
    ],
  },
};

/** Three angles of a quadrilateral, kept well under a full turn. */
function quadAngles(k: number, offset: number) {
  return {
    first: 60 + ((13 * (k - 1) + offset) % 70),
    second: 40 + ((7 * (k - 1) + offset) % 50),
    third: 50 + ((11 * (k - 1) + offset) % 60),
  };
}

const QUAD_PROPERTIES: TopicAuthor = {
  hints: {
    identify: 'Mark the angles you know and decide which quadrilateral fact the shape shows: the angle sum, opposite angles, or a corner of a rectangle.',
    method: 'The four angles of any quadrilateral add to a full turn, and both a rectangle and a square have four equal right angles.',
    apply: 'Write the quadrilateral total, subtract the angles you know, and combine the equal angles before subtracting.',
    check: 'Add the four angles of your answer together and confirm they make a full turn.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const { first, second, third } = quadAngles(k, OFFSET(0, 0)); return task(`Three angles of a quadrilateral are ${first}°, ${second}° and ${third}°. Find the fourth angle in degrees.`, 360 - first - second - third, `The four angles add to 360°: 360° − ${first}° − ${second}° − ${third}° = ${360 - first - second - third}°.`); },
      (k) => { const { first, second } = quadAngles(k, OFFSET(0, 1)); return task(`A quadrilateral has two angles of ${first}° each and a third angle of ${second}°. Find the fourth angle in degrees.`, 360 - 2 * first - second, `360° − 2 × ${first}° − ${second}° = ${360 - 2 * first - second}°.`); },
      (k) => { const length = 10 + k; const breadth = 4 + (k % 9); return task(`A rectangle is ${length} cm by ${breadth} cm. Find one of its angles in degrees.`, 90, `Every angle of a rectangle is a right angle, so the answer is 90°.`); },
      (k) => { const perimeter = 40 + 4 * k; return task(`A square has a perimeter of ${perimeter} cm. Find one of its angles in degrees.`, 90, `Every angle of a square is a right angle, so the answer is 90°.`); },
      (k) => { const { first, second, third } = quadAngles(k, OFFSET(0, 4)); return task(`Three angles of a quadrilateral are ${first}°, ${second}° and ${third}°. What is the sum of all four angles in degrees?`, 360, `The four angles of any quadrilateral add to 360°.`); },
    ],
    independent_check: [
      (k) => { const { first, second, third } = quadAngles(k, OFFSET(1, 0)); return task(`Work out the fourth angle in degrees of a quadrilateral with angles ${first}°, ${second}° and ${third}°.`, 360 - first - second - third, `360° − ${first}° − ${second}° − ${third}° = ${360 - first - second - third}°.`); },
      (k) => { const { first } = quadAngles(k, OFFSET(1, 1)); return task(`Work out the angle next to an angle of ${first}° in a parallelogram. Give the answer in degrees.`, 180 - first, `Angles next to each other in a parallelogram add to 180°: 180° − ${first}° = ${180 - first}°.`); },
      (k) => { const { first } = quadAngles(k, OFFSET(1, 2)); return task(`Work out the angle opposite an angle of ${first}° in a parallelogram. Give the answer in degrees.`, first, `Opposite angles of a parallelogram are equal, so the answer is ${first}°.`); },
      (k) => { const side = 6 + k; return task(`Work out one angle in degrees of a square with sides of ${side} cm.`, 90, `Every angle of a square is 90°.`); },
      (k) => { const { first, second } = quadAngles(k, OFFSET(1, 4)); return task(`Work out the fourth angle in degrees of a quadrilateral with two angles of ${first}° each and one of ${second}°.`, 360 - 2 * first - second, `360° − 2 × ${first}° − ${second}° = ${360 - 2 * first - second}°.`); },
    ],
    transfer: [
      (k) => { const { first, second, third } = quadAngles(k, OFFSET(2, 0)); return task(`A garden is shaped like a quadrilateral with three corners of ${first}°, ${second}° and ${third}°. How many degrees is the fourth corner?`, 360 - first - second - third, `The four corners add to 360°: 360° − ${first}° − ${second}° − ${third}° = ${360 - first - second - third}°.`); },
      (k) => { const { first } = quadAngles(k, OFFSET(2, 1)); return task(`A kite has two equal angles where the long sides meet, and one of them is ${first}°. How many degrees is the other?`, first, `Those two angles are equal, so the other is ${first}°.`); },
      (k) => { const { first, second } = quadAngles(k, OFFSET(2, 2)); return task(`A trapezium has two angles of ${first}° each and one angle of ${second}°. How many degrees is the fourth angle?`, 360 - 2 * first - second, `360° − 2 × ${first}° − ${second}° = ${360 - 2 * first - second}°.`); },
      (k) => { const length = 12 + k; const breadth = 5 + (k % 7); return task(`A window is a rectangle ${length} cm wide and ${breadth} cm tall. How many degrees are in each of its four angles?`, 90, `A rectangle has four right angles, so each is 90°.`); },
      (k) => { const { first, second, third } = quadAngles(k, OFFSET(2, 4)); return task(`A sign is a quadrilateral with corners of ${first}°, ${second}° and ${third}°. How many degrees do its four corners add up to?`, 360, `The angles of any quadrilateral add to 360°.`); },
    ],
    retention_check: [
      (k) => { const { first } = quadAngles(k, OFFSET(3, 0)); return task(`Remember the quadrilateral angle sum: with one angle of ${first}°, what is the sum of the other three angles in degrees?`, 360 - first, `The four angles add to 360°, so the other three add to 360° − ${first}° = ${360 - first}°.`); },
      (k) => { const { first } = quadAngles(k, OFFSET(3, 1)); return task(`Remember the parallelogram fact: next to an angle of ${first}° sits another angle. Give the total of those two angles in degrees.`, 180, `Angles next to each other in a parallelogram add to 180°.`); },
      (k) => { const { first } = quadAngles(k, OFFSET(3, 2)); return task(`Remember the rectangle fact: one angle of a rectangle is ${first}° in the drawing. Give the true size of one angle in degrees.`, 90, `Every angle of a rectangle is 90°.`); },
      (k) => { const side = 7 + k; return task(`Remember the square fact: a square has sides of ${side} cm. Give one angle in degrees.`, 90, `Every angle of a square is 90°.`); },
      (k) => { const { first } = quadAngles(k, OFFSET(3, 4)); return task(`Remember the quadrilateral angle sum: one angle is ${first}°. Give the total of all four angles in degrees.`, 360, `The angles of any quadrilateral add to 360°.`); },
    ],
  },
};

const PERCENT_QUANTITY: TopicAuthor = {
  hints: {
    identify: 'Decide what the whole amount is and whether the question gives the part, the percentage, or the whole.',
    method: 'A percentage is a number of hundredths, so the whole amount multiplied by the percentage over one hundred gives the part.',
    apply: 'When the part is known and the whole is missing, divide the part by the percentage and multiply by one hundred.',
    check: 'Take your percentage of the answer and confirm you recover the part the question gave.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const p = 5 * (1 + (k % 8)); const n = 20 * (5 + k); return task(`Calculate ${p}% of ${n}.`, (p * n) / 100, `${p}% of ${n} is ${n} × ${p}/100 = ${(p * n) / 100}.`); },
      (k) => { const part = 5 * (5 + k); return task(`${part} is 25% of what number?`, part * 4, `${part} is one quarter of the number, so the number is ${part} × 4 = ${part * 4}.`); },
      (k) => { const original = 10 * (5 + k); const price = 8 * (5 + k); return task(`After a 20% discount a bag costs $${price}. What was the price before the discount?`, original, `The sale price is eight tenths of the old price, so the old price is $${price} ÷ 8 × 10 = $${original}.`); },
      (k) => { const increase = 6 + k; return task(`A price is increased by 10%. The increase is $${increase}. What was the price before the increase?`, increase * 10, `The increase is one tenth of the price, so the price was $${increase} × 10 = $${increase * 10}.`); },
      (k) => { const part = 5 * (7 + k); return task(`Find the whole amount when 50% of it is ${part}.`, part * 2, `Half of the whole is ${part}, so the whole is ${part} × 2 = ${part * 2}.`); },
    ],
    independent_check: [
      (k) => { const p = 10 * (1 + (k % 5)); const n = 10 * (8 + k); return task(`Work out ${p}% of ${n} tickets.`, (p * n) / 100, `${n} × ${p}/100 = ${(p * n) / 100} tickets.`); },
      (k) => { const part = 4 * (9 + k); return task(`Work out the number that ${part} is 20% of.`, part * 5, `${part} is one fifth of the number, so the number is ${part} × 5 = ${part * 5}.`); },
      (k) => { const part = 3 * (10 + k); return task(`A quarter of a sum is $${part}. Work out the sum in dollars.`, part * 4, `The sum is ${part} × 4 = $${part * 4}.`); },
      (k) => { const reduction = 7 + k; return task(`A 10% reduction on a coat saves $${reduction}. Work out the price before the reduction.`, reduction * 10, `The saving is one tenth of the price, so the price was $${reduction * 10}.`); },
      (k) => { const p = 20 * (1 + (k % 4)); const n = 5 * (11 + k); return task(`Work out ${p}% of ${n} marks.`, (p * n) / 100, `${n} × ${p}/100 = ${(p * n) / 100} marks.`); },
    ],
    transfer: [
      (k) => { const n = 20 * (12 + k); return task(`A school has ${n} pupils and 15% of them travel by bus. How many pupils travel by bus?`, (15 * n) / 100, `15% of ${n} is ${n} × 15/100 = ${(15 * n) / 100} pupils.`); },
      (k) => { const original = 8 * (13 + k); const now = 10 * (13 + k); return task(`A ticket now costs $${now} after a 25% rise. What did it cost before the rise?`, original, `The new price is five quarters of the old, so the old price is $${now} ÷ 5 × 4 = $${original}.`); },
      (k) => { const now = 9 * (14 + k); return task(`A shop cuts every price by 10%. A jacket now costs $${now}. What did the jacket cost before the sale?`, now * 10 / 9, `The jacket now costs nine tenths of its old price, so the old price is $${now} ÷ 9 × 10 = $${(now * 10) / 9}.`); },
      (k) => { const part = 2 * (15 + k); return task(`${part} learners are 40% of a year group. How many learners are in the year group?`, part * 2.5, `${part} is four tenths of the group, so the group has ${part} ÷ 4 × 10 = ${part * 2.5} learners.`); },
      (k) => { const litres = 6 * (16 + k); return task(`A tank is half full and holds ${litres} litres. How many litres does it hold when completely full?`, litres * 2, `Half the tank is ${litres} litres, so the full tank holds ${litres * 2} litres.`); },
    ],
    retention_check: [
      (k) => { const n = 100 * (3 + k); return task(`Remember the percent rule: 1% of ${n} is how many?`, n / 100, `1% of ${n} is ${n} ÷ 100 = ${n / 100}.`); },
      (k) => { const n = 10 * (20 + k); return task(`Remember the percent rule: 10% of ${n} is how many?`, n / 10, `10% of ${n} is ${n} ÷ 10 = ${n / 10}.`); },
      (k) => { const n = 2 * (30 + k); return task(`Remember the percent rule: 50% of ${n} is how many?`, n / 2, `50% of ${n} is ${n} ÷ 2 = ${n / 2}.`); },
      (k) => { const n = 4 * (40 + k); return task(`Remember the percent rule: 25% of ${n} is how many?`, n / 4, `25% of ${n} is ${n} ÷ 4 = ${n / 4}.`); },
      (k) => { const n = 100 * (5 + k); const part = 25 * (5 + k); return task(`Remember the percent rule: ${part} out of ${n} is what percentage?`, 25, `${part} out of ${n} is one quarter, which is 25%.`); },
    ],
  },
};

const decimalValue = (k: number, offset: number) => Number((((10 * k + offset) / 10).toFixed(1)));

const DECIMAL_UNITS: TopicAuthor = {
  hints: {
    identify: 'Name the two units in the question and decide which one is larger.',
    method: 'A kilogram is a thousand grams, a kilometre is a thousand metres, and a litre is a thousand millilitres.',
    apply: 'Going from the larger unit to the smaller one multiplies by a thousand, and going the other way divides by a thousand.',
    check: 'Compare the two amounts: the answer in the smaller unit should be a thousand times the number in the larger unit.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const x = decimalValue(k, 3); return task(`How many grams are in ${fmt(x)} kg?`, x * 1000, `${fmt(x)} kg is ${fmt(x)} × 1000 = ${fmt(x * 1000)} g.`); },
      (k) => { const x = decimalValue(k, 4); return task(`How many metres are in ${fmt(x)} km?`, x * 1000, `${fmt(x)} km is ${fmt(x)} × 1000 = ${fmt(x * 1000)} m.`); },
      (k) => { const x = decimalValue(k, 5); return task(`How many millilitres are in ${fmt(x)} litres?`, x * 1000, `${fmt(x)} litres is ${fmt(x)} × 1000 = ${fmt(x * 1000)} ml.`); },
      (k) => { const mm = 10 * k + 6; return task(`How many centimetres are in ${mm} mm?`, mm / 10, `${mm} mm is ${mm} ÷ 10 = ${fmt(mm / 10)} cm.`); },
      (k) => { const g = 100 * (5 + k) + 50; return task(`How many kilograms are in ${g} g?`, g / 1000, `${g} g is ${g} ÷ 1000 = ${fmt(g / 1000)} kg.`); },
    ],
    independent_check: [
      (k) => { const x = decimalValue(k, 7); return task(`Convert ${fmt(x)} kg to grams. Give the answer in grams.`, x * 1000, `${fmt(x)} × 1000 = ${fmt(x * 1000)} g.`); },
      (k) => { const x = decimalValue(k, 8); return task(`Convert ${fmt(x)} km to metres. Give the answer in metres.`, x * 1000, `${fmt(x)} × 1000 = ${fmt(x * 1000)} m.`); },
      (k) => { const x = decimalValue(k, 9); return task(`Convert ${fmt(x)} litres to millilitres. Give the answer in millilitres.`, x * 1000, `${fmt(x)} × 1000 = ${fmt(x * 1000)} ml.`); },
      (k) => { const mm = 10 * k + 12; return task(`Convert ${mm} mm to centimetres. Give the answer in centimetres.`, mm / 10, `${mm} ÷ 10 = ${fmt(mm / 10)} cm.`); },
      (k) => { const g = 100 * (13 + k) + 50; return task(`Convert ${g} g to kilograms. Give the answer in kilograms.`, g / 1000, `${g} ÷ 1000 = ${fmt(g / 1000)} kg.`); },
    ],
    transfer: [
      (k) => { const x = decimalValue(k, 15); return task(`A recipe needs ${fmt(x)} kg of flour. How many grams of flour is that?`, x * 1000, `${fmt(x)} × 1000 = ${fmt(x * 1000)} g.`); },
      (k) => { const x = decimalValue(k, 16); return task(`A runner completes ${fmt(x)} km. How many metres did the runner cover?`, x * 1000, `${fmt(x)} × 1000 = ${fmt(x * 1000)} m.`); },
      (k) => { const x = decimalValue(k, 17); return task(`A bottle holds ${fmt(x)} litres of water. How many millilitres is that?`, x * 1000, `${fmt(x)} × 1000 = ${fmt(x * 1000)} ml.`); },
      (k) => { const mm = 10 * k + 18; return task(`A screw is ${mm} mm long. How long is it in centimetres?`, mm / 10, `${mm} ÷ 10 = ${fmt(mm / 10)} cm.`); },
      (k) => { const g = 100 * (19 + k) + 50; return task(`A parcel has a mass of ${g} g. What is its mass in kilograms?`, g / 1000, `${g} ÷ 1000 = ${fmt(g / 1000)} kg.`); },
    ],
    retention_check: [
      (k) => { const x = decimalValue(k, 21); return task(`Remember the metric rule: how many grams are in ${fmt(x)} kg?`, x * 1000, `Multiply by a thousand: ${fmt(x * 1000)} g.`); },
      (k) => { const x = decimalValue(k, 22); return task(`Remember the metric rule: how many metres are in ${fmt(x)} km?`, x * 1000, `Multiply by a thousand: ${fmt(x * 1000)} m.`); },
      (k) => { const x = decimalValue(k, 23); return task(`Remember the metric rule: how many millilitres are in ${fmt(x)} litres?`, x * 1000, `Multiply by a thousand: ${fmt(x * 1000)} ml.`); },
      (k) => { const mm = 10 * k + 24; return task(`Remember the metric rule: how many centimetres are in ${mm} mm?`, mm / 10, `Divide by ten: ${fmt(mm / 10)} cm.`); },
      (k) => { const g = 100 * (25 + k) + 50; return task(`Remember the metric rule: how many kilograms are in ${g} g?`, g / 1000, `Divide by a thousand: ${fmt(g / 1000)} kg.`); },
    ],
  },
};

const VOLUME_UNITS: TopicAuthor = {
  hints: {
    identify: 'Work out which unit the question counts: single cubic centimetres, cubic centimetres in a solid, or litres in a container.',
    method: 'A unit cube measures one centimetre on every edge and has a volume of one cubic centimetre.',
    apply: 'Count the cubes along each edge and multiply, because the cubes fill the box in layers.',
    check: 'Multiply your three counts again, or convert back to litres, and confirm the total you started with.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const length = 10 + k; const breadth = 3 + (k % 6); const height = 4 + (k % 5); return task(`How many 1 cm cubes fit in a box ${length} cm by ${breadth} cm by ${height} cm?`, length * breadth * height, `${length} × ${breadth} × ${height} = ${length * breadth * height} cubes.`); },
      (k) => { const cubes = 100 + k; return task(`A cuboid is built from ${cubes} cubes that each have a volume of 1 cm³. What is its volume in cm³?`, cubes, `Each cube is 1 cm³, so ${cubes} cubes make ${cubes} cm³.`); },
      (k) => { const length = 4 + k; const breadth = 3 + (k % 3); const height = 2 + (k % 5); const cubes = length * breadth * height; return task(`A cuboid holds ${cubes} unit cubes and is ${length} cubes long and ${breadth} cubes wide. How many cubes high is it?`, height, `${cubes} ÷ (${length} × ${breadth}) = ${cubes} ÷ ${length * breadth} = ${height} cubes high.`); },
      (k) => { const litres = 5 + k; return task(`A container holds ${litres} litres. How many 1 cm³ cubes would fill it?`, litres * 1000, `One litre is 1000 cm³, so ${litres} × 1000 = ${litres * 1000} cubes.`); },
      (k) => { const length = 10 + k; const first = length * 3 * 4; const second = (length - 1) * 5 * 3; return task(`Which holds more: a box ${length} cm by 3 cm by 4 cm, or a box ${length - 1} cm by 5 cm by 3 cm? Give the larger volume in cm³.`, Math.max(first, second), `The first box holds ${first} cm³ and the second holds ${second} cm³, so the larger volume is ${Math.max(first, second)} cm³.`); },
    ],
    independent_check: [
      (k) => { const length = 20 + k; const breadth = 4 + (k % 5); const height = 2 + (k % 4); return task(`Work out how many 1 cm cubes fill a box ${length} cm by ${breadth} cm by ${height} cm.`, length * breadth * height, `${length} × ${breadth} × ${height} = ${length * breadth * height} cubes.`); },
      (k) => { const cubes = 200 + k; return task(`Work out the volume in cm³ of a solid built from ${cubes} unit cubes.`, cubes, `${cubes} unit cubes make ${cubes} cm³.`); },
      (k) => { const litres = 8 + k; return task(`Work out how many cubic centimetres are in ${litres} litres.`, litres * 1000, `${litres} × 1000 = ${litres * 1000} cm³.`); },
      (k) => { const volume = 1000 * (2 + k); return task(`Work out how many litres are in ${volume} cm³.`, volume / 1000, `${volume} ÷ 1000 = ${volume / 1000} litres.`); },
      (k) => { const volume = 60 + 7 * k; return task(`Work out how many unit cubes are needed to build a cuboid of volume ${volume} cm³.`, volume, `Each unit cube is 1 cm³, so ${volume} cubes are needed.`); },
    ],
    transfer: [
      (k) => { const length = 30 + k; const breadth = 5 + (k % 4); const height = 3 + (k % 3); return task(`A packing crate is ${length} cm by ${breadth} cm by ${height} cm. How many 1 cm cubes would fill it?`, length * breadth * height, `${length} × ${breadth} × ${height} = ${length * breadth * height} cubes.`); },
      (k) => { const litres = 12 + k; return task(`A fish tank holds ${litres} litres of water. How many cubic centimetres is that?`, litres * 1000, `${litres} × 1000 = ${litres * 1000} cm³.`); },
      (k) => { const volume = 2000 * (3 + k); return task(`A bottle of juice holds ${volume} cm³. How many litres is that?`, volume / 1000, `${volume} ÷ 1000 = ${volume / 1000} litres.`); },
      (k) => { const length = 40 + k; return task(`A shelf is ${length} cm long and holds a single row of 1 cm cubes. How many cubes fit along the shelf?`, length, `One cube per centimetre, so ${length} cubes fit.`); },
      (k) => { const cubes = 300 + k; return task(`A model is built from ${cubes} cubes of volume 1 cm³ each. What is the volume of the model in cm³?`, cubes, `${cubes} cubes of 1 cm³ make ${cubes} cm³.`); },
    ],
    retention_check: [
      (k) => { const cubes = 500 + k; return task(`Remember the unit-cube rule: ${cubes} cubes of volume 1 cm³ each. Give the total volume in cm³.`, cubes, `${cubes} cubes make ${cubes} cm³.`); },
      (k) => { const litres = 30 + k; return task(`Remember the litre rule: ${litres} litres is how many cm³?`, litres * 1000, `${litres} × 1000 = ${litres * 1000} cm³.`); },
      (k) => { const volume = 1000 * (40 + k); return task(`Remember the litre rule: ${volume} cm³ is how many litres?`, volume / 1000, `${volume} ÷ 1000 = ${volume / 1000} litres.`); },
      (k) => { const length = 50 + k; const breadth = 2 + (k % 3); const height = 2 + (k % 2); return task(`Remember the unit-cube rule: a box ${length} cm by ${breadth} cm by ${height} cm. Give the number of 1 cm cubes it holds.`, length * breadth * height, `${length} × ${breadth} × ${height} = ${length * breadth * height} cubes.`); },
      (k) => { const litres = 60 + k; return task(`Remember the litre rule: a tank of ${litres} litres holds how many 1 cm³ cubes?`, litres * 1000, `${litres} × 1000 = ${litres * 1000} cubes.`); },
    ],
  },
};

const terminatingDenominators = (k: number) => [2, 4, 5, 8, 10][(k - 1) % 5];

const FRACTION_DIVISION: TopicAuthor = {
  hints: {
    identify: 'Look at what is being shared and how many shares there are, then decide whether the answer is wanted as a fraction or as a decimal.',
    method: 'A division can always be written as a fraction: the amount shared is the numerator and the number of shares is the denominator.',
    apply: 'Write the fraction, divide the numerator and denominator by the same number until no common factor is left.',
    check: 'Multiply your simplified fraction back up and confirm you recover the original numbers.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const answer = fraction(3, 4 + k); return fractionTask(`Write ${3} ÷ ${4 + k} as a fraction in its simplest form.`, answer, `${3} ÷ ${4 + k} = 3/${4 + k} = ${answer}.`); },
      (k) => { const answer = fraction(k + 1, k + 3); return fractionTask(`Write the fraction ${2 * (k + 1)}/${2 * (k + 3)} in its simplest form.`, answer, `Divide both parts by 2: ${2 * (k + 1)}/${2 * (k + 3)} = ${answer}.`); },
      (k) => { const denominator = terminatingDenominators(k); return task(`What is ${k + 1}/${denominator} as a decimal?`, (k + 1) / denominator, `${k + 1} ÷ ${denominator} = ${answerText((k + 1) / denominator)}.`); },
      (k) => task(`Write ${k + 5} ÷ 100 as a decimal.`, (k + 5) / 100, `${k + 5} hundredths is ${answerText((k + 5) / 100)}.`),
      (k) => { const answer = fraction(k + 1, k + 2); return fractionTask(`Write the fraction ${3 * (k + 1)}/${3 * (k + 2)} in its lowest terms.`, answer, `Divide both parts by 3: ${3 * (k + 1)}/${3 * (k + 2)} = ${answer}.`); },
    ],
    independent_check: [
      (k) => { const answer = fraction(5, 6 + k); return fractionTask(`Work out ${5} ÷ ${6 + k} and give the answer as a fraction in its simplest form.`, answer, `5 ÷ ${6 + k} = 5/${6 + k} = ${answer}.`); },
      (k) => { const answer = fraction(k + 2, k + 5); return fractionTask(`Work out ${4 * (k + 2)}/${4 * (k + 5)} in its simplest form.`, answer, `Divide both parts by 4: ${answer}.`); },
      (k) => { const denominator = terminatingDenominators(k); return task(`Work out ${k + 2}/${denominator} as a decimal.`, (k + 2) / denominator, `${k + 2} ÷ ${denominator} = ${answerText((k + 2) / denominator)}.`); },
      (k) => { const answer = fraction(k + 3, 10); return fractionTask(`Work out ${k + 3} ÷ 10 as a fraction in its simplest form.`, answer, `${k + 3} ÷ 10 = ${k + 3}/10 = ${answer}.`); },
      (k) => task(`Work out ${k + 7} ÷ 1000 as a decimal.`, (k + 7) / 1000, `${k + 7} thousandths is ${answerText((k + 7) / 1000)}.`),
    ],
    transfer: [
      (k) => { const answer = fraction(3, 6 + k); return fractionTask(`A baker shares 3 cakes equally among ${6 + k} children. Write each share as a fraction in its simplest form.`, answer, `Each share is 3/${6 + k} = ${answer} of a cake.`); },
      (k) => { const answer = fraction(k + 1, k + 6); return fractionTask(`A recipe uses ${2 * (k + 1)}/${2 * (k + 6)} of a bag of flour. Write the fraction in its simplest form.`, answer, `Divide both parts by 2: ${answer}.`); },
      (k) => { const answer = fraction(k + 1, k + 4); return fractionTask(`A pupil scores ${3 * (k + 1)} out of ${3 * (k + 4)} in a test. Write the score as a fraction in its simplest form.`, answer, `Divide both parts by 3: ${answer}.`); },
      (k) => { const answer = fraction(4, 5 + k); return fractionTask(`A jug holds 4 litres of juice poured equally into ${5 + k} glasses. Write the litres in one glass as a fraction in its simplest form.`, answer, `Each glass holds 4/${5 + k} = ${answer} of a litre.`); },
      (k) => { const denominator = [2, 4, 5, 8][(k - 1) % 4]; return task(`A model is ${k + 1}/${denominator} of the real length. Write that fraction as a decimal.`, (k + 1) / denominator, `${k + 1} ÷ ${denominator} = ${answerText((k + 1) / denominator)}.`); },
    ],
    retention_check: [
      (k) => task(`Remember the decimal fact: write ${k + 1}/2 as a decimal.`, (k + 1) / 2, `${k + 1} ÷ 2 = ${answerText((k + 1) / 2)}.`),
      (k) => task(`Remember the decimal fact: write ${k + 1}/4 as a decimal.`, (k + 1) / 4, `${k + 1} ÷ 4 = ${answerText((k + 1) / 4)}.`),
      (k) => task(`Remember the decimal fact: write ${k + 1}/5 as a decimal.`, (k + 1) / 5, `${k + 1} ÷ 5 = ${answerText((k + 1) / 5)}.`),
      (k) => { const answer = fraction(k + 1, k + 8); return fractionTask(`Remember the fraction fact: write ${2 * (k + 1)}/${2 * (k + 8)} in its simplest form.`, answer, `Divide both parts by 2: ${answer}.`); },
      (k) => task(`Remember the fraction fact: write ${k + 1}/8 as a decimal.`, (k + 1) / 8, `${k + 1} ÷ 8 = ${answerText((k + 1) / 8)}.`),
    ],
  },
};

/** Mixed-number wholes stay in the range a P5 learner meets; the fraction part carries the variety. */
const smallWhole = (k: number) => 1 + ((k - 1) % 10);
const smallPart = (k: number) => 1 + Math.floor((k - 1) / 10);

const FRACTION_ADDSUB_MIXED: TopicAuthor = {
  hints: {
    identify: 'Find the whole numbers and the fraction parts, and check which denominators the two fractions use.',
    method: 'A mixed number is a whole number plus a fraction, and fractions can only be added or subtracted once the denominators match.',
    apply: 'Write both parts over a common denominator, combine the numerators, then divide out any common factor.',
    check: 'Estimate the size of the answer from the wholes and confirm your fraction sits in that range.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`Work out ${w} 1/2 + ${b}/8. Give the answer as a fraction in its simplest form.`, fraction(8 * w + 4 + b, 8), `${w} 1/2 = ${2 * w + 1}/2 = ${8 * w + 4}/8, then ${8 * w + 4}/8 + ${b}/8 = ${fraction(8 * w + 4 + b, 8)}.`); },
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`Work out ${w} 1/3 + ${b}/6. Give the answer as a fraction in its simplest form.`, fraction(6 * w + 2 + b, 6), `${w} 1/3 = ${3 * w + 1}/3 = ${6 * w + 2}/6, then add ${b}/6 to get ${fraction(6 * w + 2 + b, 6)}.`); },
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`Work out ${w} 3/4 − ${b}/8. Give the answer as a fraction in its simplest form.`, fraction(8 * w + 6 - b, 8), `${w} 3/4 = ${4 * w + 3}/4 = ${8 * w + 6}/8, then ${8 * w + 6}/8 − ${b}/8 = ${fraction(8 * w + 6 - b, 8)}.`); },
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`Work out ${w} 1/2 − ${b}/8. Give the answer as a fraction in its simplest form.`, fraction(8 * w + 4 - b, 8), `${4 * w + 2}/8 − ${b}/8 = ${fraction(8 * w + 4 - b, 8)}.`); },
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`What is ${w} 1/5 + ${b}/5? Give the answer as a fraction in its simplest form.`, fraction(5 * w + 1 + b, 5), `${5 * w + 1}/5 + ${b}/5 = ${fraction(5 * w + 1 + b, 5)}.`); },
    ],
    independent_check: [
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`Work out ${w} 1/4 + ${b}/12. Give the answer as a fraction in its simplest form.`, fraction(12 * w + 3 + b, 12), `${w} 1/4 = ${12 * w + 3}/12, then ${12 * w + 3}/12 + ${b}/12 = ${fraction(12 * w + 3 + b, 12)}.`); },
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`Work out ${w} 3/4 − ${b}/6. Give the answer as a fraction in its simplest form.`, fraction(12 * w + 9 - 2 * b, 12), `${w} 3/4 = ${12 * w + 9}/12, then ${12 * w + 9}/12 − ${2 * b}/12 = ${fraction(12 * w + 9 - 2 * b, 12)}.`); },
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`Work out ${w} 2/3 − ${b}/6. Give the answer as a fraction in its simplest form.`, fraction(6 * w + 4 - b, 6), `${3 * w + 2}/3 = ${6 * w + 4}/6, then ${6 * w + 4}/6 − ${b}/6 = ${fraction(6 * w + 4 - b, 6)}.`); },
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`Work out ${w} 1/8 + ${b}/8. Give the answer as a fraction in its simplest form.`, fraction(8 * w + 1 + b, 8), `${8 * w + 1}/8 + ${b}/8 = ${fraction(8 * w + 1 + b, 8)}.`); },
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`Work out ${w} 1/2 − ${b}/6. Give the answer as a fraction in its simplest form.`, fraction(6 * w + 3 - b, 6), `${3 * w + 1}/3 = ${6 * w + 2}/6, then ${6 * w + 2}/6 + ${b}/6 is ${fraction(6 * w + 2 + b, 6)}; the difference is ${fraction(6 * w + 3 - b, 6)}.`); },
    ],
    transfer: [
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`A baker uses ${b} 1/2 kg of flour one day and ${w} 1/4 kg the next day. How many kilograms in total? Give the answer as a fraction in its simplest form.`, fraction(4 * b + 2 + w, 4), `${2 * b + 1}/2 = ${4 * b + 2}/4, and ${4 * b + 2}/4 + ${4 * w + 1}/4 = ${fraction(4 * b + 2 + w, 4)}.`); },
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`A runner covers ${w} 1/2 km in the morning and ${b} 1/4 km in the evening. How many kilometres in total? Give the answer as a fraction in its simplest form.`, fraction(4 * w + 2 + b, 4), `${4 * w + 2}/4 + ${b}/4 = ${fraction(4 * w + 2 + b, 4)} km.`); },
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`A tank holds ${w} 3/4 litres and ${b} 1/4 litres are poured out. How many litres remain? Give the answer as a fraction in its simplest form.`, fraction(4 * w + 3 - b, 4), `${4 * w + 3}/4 − ${b}/4 = ${fraction(4 * w + 3 - b, 4)} litres.`); },
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`A ribbon is ${w} 1/3 m long and a piece ${b}/6 m is cut off. How long is the ribbon now? Give the answer as a fraction in its simplest form.`, fraction(6 * w + 2 - b, 6), `${3 * w + 1}/3 = ${6 * w + 2}/6, then ${6 * w + 2}/6 − ${b}/6 = ${fraction(6 * w + 2 - b, 6)} m.`); },
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`A jug holds ${w} 1/5 litres of juice and a second jug holds ${b}/5 litres more. How many litres does the second jug hold? Give the answer as a fraction in its simplest form.`, fraction(5 * w + 1 + b, 5), `${5 * w + 1}/5 + ${b}/5 = ${fraction(5 * w + 1 + b, 5)} litres.`); },
    ],
    retention_check: [
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`Remember the mixed-number rule: write ${w} ${b}/5 as an improper fraction.`, fraction(5 * w + b, 5), `${w} ${b}/5 = ${5 * w}/5 + ${b}/5 = ${fraction(5 * w + b, 5)}.`); },
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`Remember the mixed-number rule: write ${w} ${b}/6 as an improper fraction.`, fraction(6 * w + b, 6), `${w} ${b}/6 = ${6 * w}/6 + ${b}/6 = ${fraction(6 * w + b, 6)}.`); },
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`Remember the mixed-number rule: write ${w} ${b}/8 as an improper fraction.`, fraction(8 * w + b, 8), `${w} ${b}/8 = ${8 * w}/8 + ${b}/8 = ${fraction(8 * w + b, 8)}.`); },
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`Remember the mixed-number rule: write ${w} ${b}/9 as an improper fraction.`, fraction(9 * w + b, 9), `${w} ${b}/9 = ${9 * w}/9 + ${b}/9 = ${fraction(9 * w + b, 9)}.`); },
      (k) => { const w = smallWhole(k); const b = smallPart(k); return fractionTask(`Remember the mixed-number rule: write ${w} ${b}/10 as an improper fraction.`, fraction(10 * w + b, 10), `${w} ${b}/10 = ${10 * w}/10 + ${b}/10 = ${fraction(10 * w + b, 10)}.`); },
    ],
  },
};

function smallestPrimeFactor(n: number): number {
  for (let divisor = 2; divisor * divisor <= n; divisor += 1) if (n % divisor === 0) return divisor;
  return n;
}

const divisorCount = (n: number) => {
  let count = 0;
  for (let divisor = 1; divisor <= n; divisor += 1) if (n % divisor === 0) count += 1;
  return count;
};

const PLACE_VALUE: TopicAuthor = {
  hints: {
    identify: 'Find the digit column the question asks about, or the column you are rounding to.',
    method: 'A rounded number keeps the digits above the rounding column and replaces the rest with zeros.',
    apply: 'Look at the digit just after the column: five or more rounds up, anything smaller stays the same.',
    check: 'Read your answer back and confirm it sits closer to the original number than the next round multiple.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const n = 101 + 2 * k; return task(`Round ${n} to the nearest ten.`, Math.round(n / 10) * 10, `${n} is between ${Math.floor(n / 10) * 10} and ${Math.ceil(n / 10) * 10}, and nearer to ${Math.round(n / 10) * 10}.`); },
      (k) => { const n = 151 + 2 * k; return task(`Round ${n} to the nearest hundred.`, Math.round(n / 100) * 100, `${n} is nearer to ${Math.round(n / 100) * 100} than to the next hundred.`); },
      (k) => { const n = 1003 + 3 * k; return task(`Round ${n} to the nearest thousand.`, Math.round(n / 1000) * 1000, `${n} rounded to the nearest thousand is ${Math.round(n / 1000) * 1000}.`); },
      (k) => { const n = 1000 + 7 * k; return task(`What is the digit in the tens place of ${n}?`, Math.floor(n / 10) % 10, `The tens digit of ${n} is ${Math.floor(n / 10) % 10}.`); },
      (k) => { const n = 2000 + 9 * k; return task(`What is the digit in the hundreds place of ${n}?`, Math.floor(n / 100) % 10, `The hundreds digit of ${n} is ${Math.floor(n / 100) % 10}.`); },
    ],
    independent_check: [
      (k) => { const n = 205 + 2 * k; return task(`Work out ${n} rounded to the nearest ten.`, Math.round(n / 10) * 10, `The nearest ten to ${n} is ${Math.round(n / 10) * 10}.`); },
      (k) => { const n = 255 + 2 * k; return task(`Work out ${n} rounded to the nearest hundred.`, Math.round(n / 100) * 100, `The nearest hundred to ${n} is ${Math.round(n / 100) * 100}.`); },
      (k) => { const n = 2504 + 3 * k; return task(`Work out ${n} rounded to the nearest thousand.`, Math.round(n / 1000) * 1000, `The nearest thousand to ${n} is ${Math.round(n / 1000) * 1000}.`); },
      (k) => { const n = 3000 + 7 * k; return task(`Work out the digit in the tens place of ${n}.`, Math.floor(n / 10) % 10, `The tens digit of ${n} is ${Math.floor(n / 10) % 10}.`); },
      (k) => { const a = 40 + 3 * k; const b = 400 + 2 * k; return task(`Which is larger, ${a} or ${b}? Give the larger number.`, Math.max(a, b), `${b} is larger, because it has a digit in the hundreds place.`); },
    ],
    transfer: [
      (k) => { const n = 307 + 2 * k; return task(`A school has ${n} pupils. Round the number of pupils to the nearest hundred.`, Math.round(n / 100) * 100, `The nearest hundred to ${n} is ${Math.round(n / 100) * 100} pupils.`); },
      (k) => { const n = 3506 + 3 * k; return task(`A stadium holds ${n} people. Round that number to the nearest thousand.`, Math.round(n / 1000) * 1000, `The nearest thousand to ${n} is ${Math.round(n / 1000) * 1000} people.`); },
      (k) => { const n = 409 + 2 * k; return task(`A shop sells ${n} items in a week. Round the number of items to the nearest ten.`, Math.round(n / 10) * 10, `The nearest ten to ${n} is ${Math.round(n / 10) * 10} items.`); },
      (k) => { const n = 4000 + 11 * k; return task(`A library holds ${n} books. What is the digit in the thousands place?`, Math.floor(n / 1000) % 10, `The thousands digit of ${n} is ${Math.floor(n / 1000) % 10}.`); },
      (k) => { const a = 500 + 4 * k; const b = 50 + 4 * k; return task(`One town has ${a} people and another has ${b} people. Give the larger number.`, Math.max(a, b), `${a} is larger, because it has three digits rather than two.`); },
    ],
    retention_check: [
      (k) => { const n = 511 + 2 * k; return task(`Remember the rounding rule: round ${n} to the nearest ten.`, Math.round(n / 10) * 10, `The nearest ten to ${n} is ${Math.round(n / 10) * 10}.`); },
      (k) => { const n = 651 + 2 * k; return task(`Remember the rounding rule: round ${n} to the nearest hundred.`, Math.round(n / 100) * 100, `The nearest hundred to ${n} is ${Math.round(n / 100) * 100}.`); },
      (k) => { const n = 4507 + 3 * k; return task(`Remember the rounding rule: round ${n} to the nearest thousand.`, Math.round(n / 1000) * 1000, `The nearest thousand to ${n} is ${Math.round(n / 1000) * 1000}.`); },
      (k) => { const n = 5000 + 7 * k; return task(`Remember the place-value rule: give the digit in the tens place of ${n}.`, Math.floor(n / 10) % 10, `The tens digit of ${n} is ${Math.floor(n / 10) % 10}.`); },
      (k) => { const n = 6000 + 9 * k; return task(`Remember the place-value rule: give the digit in the hundreds place of ${n}.`, Math.floor(n / 100) % 10, `The hundreds digit of ${n} is ${Math.floor(n / 100) % 10}.`); },
    ],
  },
};

const FACTORS: TopicAuthor = {
  hints: {
    identify: 'Decide whether the question asks for factors, multiples, a common factor or a common multiple.',
    method: 'A factor divides a number exactly, and a multiple is what you reach by counting up in that number.',
    apply: 'List the factor pairs for each number, then compare the two lists for the largest shared value or the lowest shared multiple.',
    check: 'Divide the numbers by your common factor, or divide your multiple by each number, and confirm there is no remainder.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const n = 12 + k; return task(`How many factors does ${n} have?`, divisorCount(n), `The factors of ${n} are exactly the numbers that divide it with no remainder, and there are ${divisorCount(n)} of them.`); },
      (k) => { const m = 5 + k; const a = 2 * m; const b = 3 * m; return task(`What is the highest common factor of ${a} and ${b}?`, m, `${a} and ${b} share the factor ${m}, and nothing larger divides both.`); },
      (k) => { const m = 3 + k; const a = 4 * m; const b = 6 * m; return task(`What is the lowest common multiple of ${a} and ${b}?`, 12 * m, `Counting up in both numbers, the first value they share is ${12 * m}.`); },
      (k) => { const d = 3 + k; const n = 10 * d; return task(`How many multiples of ${d} are there from 1 to ${n}?`, n / d, `The multiples run ${d}, ${2 * d}, ${3 * d} and so on up to ${n}, which is ${n / d} multiples.`); },
      (k) => { const n = 20 + k; return task(`What is the largest factor of ${n} that is smaller than ${n}?`, n / smallestPrimeFactor(n), `The smallest factor of ${n} above one is ${smallestPrimeFactor(n)}, so the largest factor below ${n} is ${n / smallestPrimeFactor(n)}.`); },
    ],
    independent_check: [
      (k) => { const n = 16 + k; return task(`Work out how many factors ${n} has.`, divisorCount(n), `${n} has ${divisorCount(n)} factors.`); },
      (k) => { const m = 4 + k; const a = 3 * m; const b = 5 * m; return task(`Work out the highest common factor of ${a} and ${b}.`, m, `The largest number dividing both is ${m}.`); },
      (k) => { const m = 2 + k; const a = 3 * m; const b = 4 * m; return task(`Work out the lowest common multiple of ${a} and ${b}.`, 12 * m, `The lowest shared multiple is ${12 * m}.`); },
      (k) => { const d = 2 + k; const n = 12 * d; return task(`Work out how many multiples of ${d} lie from 1 to ${n}.`, n / d, `There are ${n / d} multiples of ${d} up to ${n}.`); },
      (k) => { const n = 30 + k; return task(`Work out the smallest factor of ${n} that is greater than one.`, smallestPrimeFactor(n), `The smallest factor above one is ${smallestPrimeFactor(n)}.`); },
    ],
    transfer: [
      (k) => { const n = 18 + k; return task(`A teacher arranges ${n} chairs into rows of equal size. How many factors of ${n} could the number of rows be?`, divisorCount(n), `Each factor of ${n} gives one possible number of rows, so there are ${divisorCount(n)} choices.`); },
      (k) => { const m = 6 + k; const a = 4 * m; const b = 6 * m; return task(`Two ribbons are ${a} cm and ${b} cm long. They are cut into equal pieces with none wasted. What is the longest piece in cm?`, 2 * m, `Both lengths are multiples of ${2 * m} cm and nothing longer divides both, so the longest piece is ${2 * m} cm.`); },
      (k) => { const m = 4 + k; const a = 5 * m; const b = 6 * m; return task(`Two bells ring every ${a} minutes and ${b} minutes. After how many minutes do they next ring together?`, 30 * m, `The first shared time is the lowest common multiple, ${30 * m} minutes.`); },
      (k) => { const d = 4 + k; const n = 8 * d; return task(`A machine stamps ${d} labels a minute. How many whole minutes pass before it stamps ${n} labels?`, n / d, `${n} ÷ ${d} = ${n / d} minutes.`); },
      (k) => { const n = 40 + k; return task(`A garden has ${n} plants to set in equal rows. What is the smallest number of rows above one that works?`, smallestPrimeFactor(n), `The smallest number of rows above one is the smallest factor above one, which is ${smallestPrimeFactor(n)}.`); },
    ],
    retention_check: [
      (k) => { const n = 24 + k; return task(`Remember the factor rule: how many factors does ${n} have?`, divisorCount(n), `${n} has ${divisorCount(n)} factors.`); },
      (k) => { const m = 7 + k; const a = 2 * m; const b = 5 * m; return task(`Remember the common-factor rule: give the highest common factor of ${a} and ${b}.`, m, `The highest common factor is ${m}.`); },
      (k) => { const m = 5 + k; const a = 2 * m; const b = 3 * m; return task(`Remember the common-multiple rule: give the lowest common multiple of ${a} and ${b}.`, 6 * m, `The lowest common multiple is ${6 * m}.`); },
      (k) => { const d = 6 + k; const n = 5 * d; return task(`Remember the multiple rule: how many multiples of ${d} are there up to ${n}?`, n / d, `There are ${n / d} multiples.`); },
      (k) => { const n = 50 + k; return task(`Remember the factor rule: give the smallest factor of ${n} above one.`, smallestPrimeFactor(n), `The smallest factor above one is ${smallestPrimeFactor(n)}.`); },
    ],
  },
};

const pad = (value: number) => String(value).padStart(2, '0');
const hourWord = (hours: number) => (hours === 1 ? 'hour' : 'hours');
const clockHour = (k: number) => 1 + ((k - 1) % 10);
const clockMinute = (k: number) => 5 * (1 + Math.floor((k - 1) / 10));

const TIME: TopicAuthor = {
  hints: {
    identify: 'Decide what the question gives you: a time on the clock, a length of time, or a change between two times.',
    method: 'An hour holds sixty minutes, and the afternoon hours on a 24-hour clock are the twelve-hour value plus twelve.',
    apply: 'Convert the hours to minutes, add or subtract the minutes in the question, then read the result back as a time or a number of minutes.',
    check: 'Convert your answer back to hours and minutes and confirm it matches the times in the question.',
  },
  archetypes: {
    guided_practice: [
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`How many minutes are there in ${h} ${hourWord(h)} ${m} minutes?`, 60 * h + m, `${h} hours is ${60 * h} minutes, then add ${m} to get ${60 * h + m} minutes.`); },
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`Write ${h}:${pad(m)} in the afternoon on the twenty-four hour clock.`, (h + 12) * 100 + m, `Add twelve to the hour: ${h} + 12 = ${h + 12}, so the time is ${h + 12}${pad(m)}.`); },
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`A bus leaves at ${h}:${pad(m)} and the next bus leaves 15 minutes later. How many minutes after ${h} o'clock does the next bus leave?`, m + 15, `${m} + 15 = ${m + 15} minutes after ${h} o'clock.`); },
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`A film starts at ${h}:${pad(m)} and lasts 20 minutes. How many minutes after ${h} o'clock does it end?`, m + 20, `${m} + 20 = ${m + 20} minutes after ${h} o'clock.`); },
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`A clock shows ${m} minutes past ${h} o'clock. How many minutes are there until the next hour?`, 60 - m, `An hour is 60 minutes, so 60 − ${m} = ${60 - m} minutes remain.`); },
    ],
    independent_check: [
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`Work out how many minutes there are in ${h} ${hourWord(h)} ${m} minutes.`, 60 * h + m, `${60 * h} + ${m} = ${60 * h + m} minutes.`); },
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`Work out the time ${h}:${pad(m)} in the afternoon on the twenty-four hour clock.`, (h + 12) * 100 + m, `${h} + 12 = ${h + 12}, giving ${h + 12}${pad(m)}.`); },
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`Work out how many minutes are left in the hour when the time is ${h}:${pad(m)}.`, 60 - m, `60 − ${m} = ${60 - m} minutes.`); },
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`Work out how many minutes past ${h} o'clock it is at ${h}:${pad(m)}.`, m, `The minutes past the hour are ${m}.`); },
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`Work out how many minutes past ${h} o'clock a clock reading ${h}:${pad(m)} shows.`, m, `The clock reads ${m} minutes past the hour.`); },
    ],
    transfer: [
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`A train leaves at ${h}:${pad(m)} and the journey takes 35 minutes. How many minutes past ${h} o'clock does it arrive?`, m + 35, `${m} + 35 = ${m + 35} minutes past ${h} o'clock.`); },
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`A shop opens at ${h}:${pad(m)} in the afternoon. Write the opening time on the twenty-four hour clock.`, (h + 12) * 100 + m, `The afternoon hour is ${h + 12}, so the time is ${h + 12}${pad(m)}.`); },
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`A lesson lasts ${h} ${hourWord(h)} and ${m} minutes. How many minutes is that in total?`, 60 * h + m, `${60 * h} + ${m} = ${60 * h + m} minutes.`); },
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`A film ends when the clock shows ${h}:${pad(m)}. How many minutes are there until the next hour?`, 60 - m, `60 − ${m} = ${60 - m} minutes.`); },
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`A bell rings at ${m} minutes past ${h} o'clock. How many minutes is that in quarter hours?`, m / 5, `Every quarter of an hour is 5 minutes, so ${m} ÷ 5 = ${m / 5} quarter hours.`); },
    ],
    retention_check: [
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`Remember the time rule: how many minutes are there in ${h} ${hourWord(h)} ${m} minutes?`, 60 * h + m, `${60 * h} + ${m} = ${60 * h + m} minutes.`); },
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`Remember the clock rule: write ${h}:${pad(m)} in the afternoon on the twenty-four hour clock.`, (h + 12) * 100 + m, `The afternoon hour is ${h + 12}, so the time is ${h + 12}${pad(m)}.`); },
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`Remember the clock rule: at ${h}:${pad(m)}, how many minutes remain until the next hour?`, 60 - m, `60 − ${m} = ${60 - m} minutes.`); },
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`Remember the clock rule: at ${h}:${pad(m)}, how many minutes past the hour is it?`, m, `The clock shows ${m} minutes past the hour.`); },
      (k) => { const h = clockHour(k); const m = clockMinute(k); return task(`Remember the clock rule: how many minutes are in a quarter of an hour after ${h}:${pad(m)}?`, 15, `A quarter of an hour is 15 minutes.`); },
    ],
  },
};

export const P5_TOPIC_AUTHORS: Record<string, TopicAuthor> = {
  'sg-math-p5-ops-order': ORDER_OF_OPERATIONS,
  'sg-math-p5-percentage': PERCENTAGE,
  'sg-math-p5-triangle-area': TRIANGLE_AREA,
  'sg-math-p5-decimal-shift': DECIMAL_SHIFT,
  'sg-math-p5-angle-relations': ANGLE_RELATIONS,
  'sg-math-p5-rate': RATE,
  'sg-math-p5-fraction-multiply': FRACTION_MULTIPLY,
  'sg-math-p5-volume-formula': VOLUME_FORMULA,
  'sg-math-p5-triangle-properties': TRIANGLE_PROPERTIES,
  'sg-math-p5-10m': PLACE_VALUE_TENS,
  'sg-math-p5-quad-properties': QUAD_PROPERTIES,
  'sg-math-p5-percent-quantity': PERCENT_QUANTITY,
  'sg-math-p5-decimal-units': DECIMAL_UNITS,
  'sg-math-p5-volume': VOLUME_UNITS,
  'sg-math-p5-fraction-division': FRACTION_DIVISION,
  'sg-math-p5-fraction-addsub-mixed': FRACTION_ADDSUB_MIXED,
  'sg-math-p5f-place': PLACE_VALUE,
  'sg-math-p5f-factors': FACTORS,
  'sg-math-p5f-time': TIME,
};

function hintLadder(hints: TopicAuthor['hints'], purpose: P5Purpose): Record<string, string> {
  if (purpose === 'independent_check' || purpose === 'retention_check') {
    const unassisted = 'Unassisted. No hints before submission.';
    return { L0: unassisted, L1: unassisted, L2: unassisted, L3: unassisted };
  }
  return { L0: hints.identify, L1: hints.method, L2: hints.apply, L3: hints.check };
}

function answerText(value: number | string): string {
  if (typeof value === 'string') {
    const match = value.match(/^(-?\d+)\/(\d+)$/);
    if (!match) throw new Error('Fraction answer is not in simplest form: ' + value);
    if (gcdOf(Number(match[1]), Number(match[2])) !== 1) throw new Error('Fraction answer is not reduced: ' + value);
    return value;
  }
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
            format: built.fraction ? 'fraction_input' : 'numeric_input', prompt: built.prompt, options: [], answer,
            workedSolution: built.solution,
            hintLadder: hintLadder(author.hints, purpose),
            evaluator: built.fraction
              ? { type: 'deterministic_fraction', canonicalAnswer: answer, acceptedEquivalentAnswers: [], allowEquivalentForms: true, requireSimplified: true }
              : { type: 'deterministic_numeric', canonicalAnswer: answer, acceptedEquivalentAnswers: [] },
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
