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
