import { makeQuestion, simplifyFraction } from './types';
import type { CurriculumRow, LegacyTemplate, RandomSource } from './types';

function wholeAddSub(row: CurriculumRow, random: RandomSource) {
  const maximum = row.level <= 2 ? 20 : row.level <= 4 ? 1000 : 100000;
  const first = random(1, maximum);
  const second = random(1, maximum);
  if (random(0, 1) === 0) {
    const answer = first + second;
    return makeQuestion({
      text: `What is ${first} + ${second}?`,
      format: 'numeric',
      answer: String(answer),
      steps: [`Add the two numbers: ${first} + ${second}.`, `The answer is ${answer}.`],
      difficulty: row.level <= 2 ? 'easy' : 'medium',
      misconceptionTag: 'place_value_addition',
    });
  }
  const larger = Math.max(first, second);
  const smaller = Math.min(first, second);
  const answer = larger - smaller;
  return makeQuestion({
    text: `What is ${larger} - ${smaller}?`,
    format: 'numeric',
    answer: String(answer),
    steps: [`Subtract the smaller number from the larger: ${larger} - ${smaller}.`, `The answer is ${answer}.`],
    difficulty: row.level <= 2 ? 'easy' : 'medium',
    misconceptionTag: 'subtraction_borrowing',
  });
}

function wholeMulDiv(random: RandomSource) {
  const first = random(2, 12);
  const second = random(2, 12);
  if (random(0, 1) === 0) {
    const answer = first * second;
    return makeQuestion({
      text: `What is ${first} × ${second}?`,
      format: 'numeric',
      answer: String(answer),
      steps: [`Multiply ${first} by ${second}.`, `The answer is ${answer}.`],
      difficulty: 'easy',
      misconceptionTag: 'multiplication_table',
    });
  }
  const product = first * second;
  return makeQuestion({
    text: `What is ${product} ÷ ${first}?`,
    format: 'numeric',
    answer: String(second),
    steps: [`Divide ${product} by ${first}.`, `${first} × ${second} = ${product}, so the answer is ${second}.`],
    difficulty: 'easy',
    misconceptionTag: 'division_inverse',
  });
}

function money(random: RandomSource) {
  const firstDollars = random(1, 50);
  const secondDollars = random(1, firstDollars);
  const firstCents = random(0, 99);
  const secondCents = random(0, firstCents > 0 ? firstCents : 99);
  const total = (firstDollars * 100 + firstCents) / 100;
  const spent = (secondDollars * 100 + secondCents) / 100;
  const remaining = Math.round((total - spent) * 100) / 100;
  return makeQuestion({
    text: `Maya has $${total.toFixed(2)} and spends $${spent.toFixed(2)}. How much money does she have left?`,
    format: 'numeric',
    answer: remaining.toFixed(2),
    steps: [`Subtract the amount spent from the amount she had: ${total.toFixed(2)} - ${spent.toFixed(2)}.`, `She has $${remaining.toFixed(2)} left.`],
    difficulty: 'medium',
    misconceptionTag: 'money_decimal',
  });
}

function fractionsAddLike(random: RandomSource) {
  const denominator = random(2, 12);
  const first = random(1, denominator - 1);
  const second = random(1, denominator - 1);
  const [numerator, reducedDenominator] = simplifyFraction(first + second, denominator);
  return makeQuestion({
    text: `What is ${first}/${denominator} + ${second}/${denominator}?`,
    format: 'numeric',
    answer: `${numerator}/${reducedDenominator}`,
    steps: [`Add the numerators: ${first} + ${second} = ${first + second}.`, `Keep the denominator ${denominator}.`, `Simplify if possible: ${numerator}/${reducedDenominator}.`],
    difficulty: 'easy',
    misconceptionTag: 'fraction_add_denominator',
  });
}

function fractionOfSet(random: RandomSource) {
  const denominator = random(2, 10);
  const numerator = random(1, denominator - 1);
  const total = random(2, 12) * denominator;
  const answer = total * numerator / denominator;
  return makeQuestion({
    text: `What is ${numerator}/${denominator} of ${total}?`,
    format: 'numeric',
    answer: String(answer),
    steps: [`Multiply ${total} by ${numerator}: ${total} × ${numerator} = ${total * numerator}.`, `Divide by ${denominator}: ${total * numerator} ÷ ${denominator} = ${answer}.`],
    difficulty: 'medium',
    misconceptionTag: 'fraction_of_quantity',
  });
}

function mixedNumbers(random: RandomSource) {
  const whole = random(1, 5);
  const numerator = random(1, 3);
  const denominator = random(4, 6);
  const addend = random(1, 4);
  const newWhole = whole + addend;
  return makeQuestion({
    text: `What is ${whole} ${numerator}/${denominator} + ${addend}?`,
    format: 'numeric',
    answer: `${newWhole * denominator + numerator}/${denominator}`,
    steps: [`Add the whole numbers: ${whole} + ${addend} = ${newWhole}.`, `Keep the fraction ${numerator}/${denominator}.`, `So the answer is ${newWhole} ${numerator}/${denominator} = ${newWhole * denominator + numerator}/${denominator}.`],
    difficulty: 'medium',
    misconceptionTag: 'mixed_number_addition',
  });
}

function decimalsAddSub(random: RandomSource) {
  const first = random(1, 99) / 10;
  const second = random(1, 99) / 10;
  if (random(0, 1) === 0) {
    const answer = Math.round((first + second) * 10) / 10;
    return makeQuestion({
      text: `What is ${first.toFixed(1)} + ${second.toFixed(1)}?`,
      format: 'numeric',
      answer: answer.toFixed(1),
      steps: [`Add the decimals: ${first.toFixed(1)} + ${second.toFixed(1)}.`, `The answer is ${answer.toFixed(1)}.`],
      difficulty: 'easy',
      misconceptionTag: 'decimal_place_value',
    });
  }
  const larger = Math.max(first, second);
  const smaller = Math.min(first, second);
  const answer = Math.round((larger - smaller) * 10) / 10;
  return makeQuestion({
    text: `What is ${larger.toFixed(1)} - ${smaller.toFixed(1)}?`,
    format: 'numeric',
    answer: answer.toFixed(1),
    steps: [`Subtract: ${larger.toFixed(1)} - ${smaller.toFixed(1)}.`, `The answer is ${answer.toFixed(1)}.`],
    difficulty: 'easy',
    misconceptionTag: 'decimal_place_value',
  });
}

function decimalsTimes10(random: RandomSource) {
  let raw = random(1, 999);
  if (raw % 100 === 0) raw += random(1, 99);
  const value = raw / 100;
  const factor = [10, 100, 1000][random(0, 2)]!;
  const answer = Math.round(value * factor * 1000) / 1000;
  return makeQuestion({
    text: `What is ${value} × ${factor}?`,
    format: 'numeric',
    answer: String(answer),
    steps: [`Multiply ${value} by ${factor}.`, `The answer is ${answer}.`],
    difficulty: 'easy',
    misconceptionTag: 'decimal_shift',
  });
}

function percentageOf(random: RandomSource) {
  const percentage = [10, 20, 25, 50, 75][random(0, 4)]!;
  const number = random(2, 20) * 4;
  const answer = number * percentage / 100;
  return makeQuestion({
    text: `What is ${percentage}% of ${number}?`,
    format: 'numeric',
    answer: Number.isInteger(answer) ? String(answer) : answer.toFixed(2),
    steps: [`Find ${percentage}% of ${number}: ${number} × ${percentage} ÷ 100.`, `The answer is ${answer}.`],
    difficulty: 'medium',
    misconceptionTag: 'percentage_of_quantity',
  });
}

function ratioDivide(random: RandomSource) {
  const first = random(1, 5);
  const second = random(1, 5);
  const unit = random(2, 6);
  const total = (first + second) * unit;
  const firstPart = first * unit;
  return makeQuestion({
    text: `Divide ${total} in the ratio ${first}:${second}. What is the first part?`,
    format: 'numeric',
    answer: String(firstPart),
    steps: [`Total parts = ${first} + ${second} = ${first + second}.`, `One part = ${total} ÷ ${first + second} = ${unit}.`, `First part = ${first} × ${unit} = ${firstPart}.`],
    difficulty: 'medium',
    misconceptionTag: 'ratio_parts',
  });
}

function rateSpeed(random: RandomSource) {
  const distance = random(10, 100);
  const time = random(2, 10);
  const speed = Math.round(distance / time * 10) / 10;
  return makeQuestion({
    text: `A cyclist travels ${distance} km in ${time} hours. What is the average speed in km/h?`,
    format: 'numeric',
    answer: String(speed),
    steps: ['Speed = distance ÷ time.', `${distance} ÷ ${time} = ${speed}.`, `The average speed is ${speed} km/h.`],
    difficulty: 'medium',
    misconceptionTag: 'rate_formula',
  });
}

function algebraSolve(random: RandomSource) {
  const solution = random(1, 12);
  const addend = random(1, 20);
  const total = solution + addend;
  return makeQuestion({
    text: `Solve for x: x + ${addend} = ${total}`,
    format: 'numeric',
    answer: String(solution),
    steps: [`Subtract ${addend} from both sides: x = ${total} - ${addend}.`, `x = ${solution}.`],
    difficulty: 'medium',
    misconceptionTag: 'algebra_isolate',
  });
}

function factorsMultiples(random: RandomSource) {
  const factor = random(2, 12);
  const multiple = random(1, 6) * factor;
  return makeQuestion({
    text: `Is ${factor} a factor of ${multiple}? Answer 1 for yes, 0 for no.`,
    format: 'numeric',
    answer: multiple % factor === 0 ? '1' : '0',
    steps: [`Check whether ${multiple} ÷ ${factor} is a whole number.`, `${multiple} ÷ ${factor} = ${multiple / factor}.`, 'Yes, so the answer is 1.'],
    difficulty: 'easy',
    misconceptionTag: 'factor_multiple',
  });
}

function decimalsFractionConvert(random: RandomSource) {
  const denominator = random(0, 1) === 0 ? 10 : 100;
  const numerator = random(1, denominator - 1);
  const value = numerator / denominator;
  const decimal = value.toFixed(denominator === 10 ? 1 : 2);
  return makeQuestion({
    text: `Express ${numerator}/${denominator} as a decimal.`,
    format: 'numeric',
    answer: decimal,
    steps: [`${numerator}/${denominator} = ${numerator} ÷ ${denominator}.`, `The decimal is ${decimal}.`],
    difficulty: 'easy',
    misconceptionTag: 'decimal_conversion',
  });
}

export const numberAlgebraTemplates: readonly LegacyTemplate[] = [
  { id: 'whole-add-sub', strand: 'Number and Algebra', topic: 'Addition and Subtraction', generate: (row, random) => wholeAddSub(row, random) },
  { id: 'whole-mul-div', strand: 'Number and Algebra', topic: 'Four Operations', generate: (_row, random) => wholeMulDiv(random) },
  { id: 'money', strand: 'Number and Algebra', topic: 'Money', generate: (_row, random) => money(random) },
  { id: 'fractions-add-like', strand: 'Number and Algebra', topic: 'Fraction of a Whole', generate: (_row, random) => fractionsAddLike(random) },
  { id: 'fraction-of-set', strand: 'Number and Algebra', topic: 'Fraction of a Set', generate: (_row, random) => fractionOfSet(random) },
  { id: 'mixed-numbers', strand: 'Number and Algebra', topic: 'Mixed Numbers and Improper Fractions', generate: (_row, random) => mixedNumbers(random) },
  { id: 'decimals-add-sub', strand: 'Number and Algebra', topic: 'Addition and Subtraction (decimals)', generate: (_row, random) => decimalsAddSub(random) },
  { id: 'decimals-times-ten', strand: 'Number and Algebra', topic: 'Multiplication and Division (decimals)', generate: (_row, random) => decimalsTimes10(random) },
  { id: 'percentage-of', strand: 'Number and Algebra', topic: 'Percentage', generate: (_row, random) => percentageOf(random) },
  { id: 'ratio-divide', strand: 'Number and Algebra', topic: 'Ratio', generate: (_row, random) => ratioDivide(random) },
  { id: 'rate-speed', strand: 'Number and Algebra', topic: 'Rate', generate: (_row, random) => rateSpeed(random) },
  { id: 'algebra-solve', strand: 'Number and Algebra', topic: 'Algebra', generate: (_row, random) => algebraSolve(random) },
  { id: 'factors-multiples', strand: 'Number and Algebra', topic: 'Factors and Multiples', generate: (_row, random) => factorsMultiples(random) },
  { id: 'decimal-fraction-convert', strand: 'Number and Algebra', topic: 'Decimals up to 3 decimal places', generate: (_row, random) => decimalsFractionConvert(random) },
];
