export type QuestionFormat = 'numeric' | 'multiple_choice';

export type Question = {
  text: string;
  format: QuestionFormat;
  answer: string;
  steps: string[];
  difficulty: 'easy' | 'medium' | 'hard';
  misconceptionTag: string;
  choices?: string[];
};

export type CurriculumRow = {
  id?: string;
  subject: string;
  level: number;
  pathway: string;
  content_strand: string;
  sub_strand: string | null;
  topic: string;
  objective_code: string;
  objective_text: string;
  notes?: string | null;
};

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a || 1;
}

function simplify(num: number, den: number): [number, number] {
  const g = gcd(num, den);
  return [num / g, den / g];
}


function toValue(s: string): number | null {
  const t = s.trim().toLowerCase().replace(/,/g, '');
  if (t.includes('/')) {
    const parts = t.split('/');
    if (parts.length !== 2) return null;
    const n = Number(parts[0]);
    const d = Number(parts[1]);
    if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) return null;
    return n / d;
  }
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function checkAnswer(question: Question, input: string): boolean {
  if (question.format === 'multiple_choice') {
    return input.trim().toLowerCase() === question.answer.trim().toLowerCase();
  }
  const a = toValue(question.answer);
  const b = toValue(input);
  if (a === null || b === null) return false;
  return Math.abs(a - b) < 1e-6;
}

function makeQuestion(q: Question): Question | null {
  if (q.steps.length < 2 || q.steps.length > 4) return null;
  if (!q.text.trim() || !q.answer.trim()) return null;
  if (!checkAnswer(q, q.answer)) return null;
  return q;
}

// --- Templates ---

function wholeAddSub(row: CurriculumRow): Question | null {
  void row;
  const max = row.level <= 2 ? 20 : row.level <= 4 ? 1000 : 100000;
  const a = randInt(1, max);
  const b = randInt(1, max);
  if (Math.random() < 0.5) {
    return makeQuestion({
      text: `What is ${a} + ${b}?`,
      format: 'numeric',
      answer: String(a + b),
      steps: [`Add the two numbers: ${a} + ${b}.`, `The answer is ${a + b}.`],
      difficulty: row.level <= 2 ? 'easy' : 'medium',
      misconceptionTag: 'place_value_addition',
    });
  }
  const big = Math.max(a, b);
  const small = Math.min(a, b);
  return makeQuestion({
    text: `What is ${big} - ${small}?`,
    format: 'numeric',
    answer: String(big - small),
    steps: [`Subtract the smaller number from the larger: ${big} - ${small}.`, `The answer is ${big - small}.`],
    difficulty: row.level <= 2 ? 'easy' : 'medium',
    misconceptionTag: 'subtraction_borrowing',
  });
}

function wholeMulDiv(row: CurriculumRow): Question | null {
  void row;
  const a = randInt(2, 12);
  const b = randInt(2, 12);
  if (Math.random() < 0.5) {
    return makeQuestion({
      text: `What is ${a} × ${b}?`,
      format: 'numeric',
      answer: String(a * b),
      steps: [`Multiply ${a} by ${b}.`, `The answer is ${a * b}.`],
      difficulty: 'easy',
      misconceptionTag: 'multiplication_table',
    });
  }
  const product = a * b;
  return makeQuestion({
    text: `What is ${product} ÷ ${a}?`,
    format: 'numeric',
    answer: String(b),
    steps: [`Divide ${product} by ${a}.`, `${a} × ${b} = ${product}, so the answer is ${b}.`],
    difficulty: 'easy',
    misconceptionTag: 'division_inverse',
  });
}

function money(row: CurriculumRow): Question | null {
  void row;
  const a = randInt(1, 50);
  const b = randInt(1, a);
  const centsA = randInt(0, 99);
  const centsB = randInt(0, centsA > 0 ? centsA : 99);
  const totalA = (a * 100 + centsA) / 100;
  const totalB = (b * 100 + centsB) / 100;
  const left = Math.round((totalA - totalB) * 100) / 100;
  return makeQuestion({
    text: `Maya has $${totalA.toFixed(2)} and spends $${totalB.toFixed(2)}. How much money does she have left?`,
    format: 'numeric',
    answer: left.toFixed(2),
    steps: [`Subtract the amount spent from the amount she had: ${totalA.toFixed(2)} - ${totalB.toFixed(2)}.`, `She has $${left.toFixed(2)} left.`],
    difficulty: 'medium',
    misconceptionTag: 'money_decimal',
  });
}

function fractionsAddLike(row: CurriculumRow): Question | null {
  void row;
  const d = randInt(2, 12);
  const a = randInt(1, d - 1);
  const b = randInt(1, d - 1);
  const [n, dd] = simplify(a + b, d);
  return makeQuestion({
    text: `What is ${a}/${d} + ${b}/${d}?`,
    format: 'numeric',
    answer: `${n}/${dd}`,
    steps: [`Add the numerators: ${a} + ${b} = ${a + b}.`, `Keep the denominator ${d}.`, `Simplify if possible: ${n}/${dd}.`],
    difficulty: 'easy',
    misconceptionTag: 'fraction_add_denominator',
  });
}

function fractionOfSet(row: CurriculumRow): Question | null {
  void row;
  const d = randInt(2, 10);
  const n = randInt(1, d - 1);
  const total = randInt(2, 12) * d;
  const ans = (total * n) / d;
  return makeQuestion({
    text: `What is ${n}/${d} of ${total}?`,
    format: 'numeric',
    answer: String(ans),
    steps: [`Multiply ${total} by ${n}: ${total} × ${n} = ${total * n}.`, `Divide by ${d}: ${total * n} ÷ ${d} = ${ans}.`],
    difficulty: 'medium',
    misconceptionTag: 'fraction_of_quantity',
  });
}

function mixedNumbers(row: CurriculumRow): Question | null {
  void row;
  const whole = randInt(1, 5);
  const num = randInt(1, 3);
  const den = randInt(4, 6);
  const add = randInt(1, 4);
  const newWhole = whole + add;

  return makeQuestion({
    text: `What is ${whole} ${num}/${den} + ${add}?`,
    format: 'numeric',
    answer: `${newWhole * den + num}/${den}`,
    steps: [`Add the whole numbers: ${whole} + ${add} = ${newWhole}.`, `Keep the fraction ${num}/${den}.`, `So the answer is ${newWhole} ${num}/${den} = ${(newWhole * den + num)}/${den}.`],
    difficulty: 'medium',
    misconceptionTag: 'mixed_number_addition',
  });
}

function decimalsAddSub(row: CurriculumRow): Question | null {
  void row;
  const a = (randInt(1, 99)) / 10;
  const b = (randInt(1, 99)) / 10;
  if (Math.random() < 0.5) {
    const s = Math.round((a + b) * 10) / 10;
    return makeQuestion({
      text: `What is ${a.toFixed(1)} + ${b.toFixed(1)}?`,
      format: 'numeric',
      answer: s.toFixed(1),
      steps: [`Add the decimals: ${a.toFixed(1)} + ${b.toFixed(1)}.`, `The answer is ${s.toFixed(1)}.`],
      difficulty: 'easy',
      misconceptionTag: 'decimal_place_value',
    });
  }
  const big = Math.max(a, b);
  const small = Math.min(a, b);
  const s = Math.round((big - small) * 10) / 10;
  return makeQuestion({
    text: `What is ${big.toFixed(1)} - ${small.toFixed(1)}?`,
    format: 'numeric',
    answer: s.toFixed(1),
    steps: [`Subtract: ${big.toFixed(1)} - ${small.toFixed(1)}.`, `The answer is ${s.toFixed(1)}.`],
    difficulty: 'easy',
    misconceptionTag: 'decimal_place_value',
  });
}

function decimalsTimes10(row: CurriculumRow): Question | null {
  void row;
  const a = (randInt(1, 999)) / 100;
  const factor = ([10, 100, 1000] as number[])[randInt(0, 2)]!;
  const ans = Math.round(a * factor * 1000) / 1000;
  return makeQuestion({
    text: `What is ${a} × ${factor}?`,
    format: 'numeric',
    answer: String(ans),
    steps: [`Multiply ${a} by ${factor}.`, `The answer is ${ans}.`],
    difficulty: 'easy',
    misconceptionTag: 'decimal_shift',
  });
}

function percentageOf(row: CurriculumRow): Question | null {
  void row;
  const p = ([10, 20, 25, 50, 75] as number[])[randInt(0, 4)]!;
  const n = randInt(2, 20) * 4;
  const ans = (n * p) / 100;
  return makeQuestion({
    text: `What is ${p}% of ${n}?`,
    format: 'numeric',
    answer: Number.isInteger(ans) ? String(ans) : ans.toFixed(2),
    steps: [`Find ${p}% of ${n}: ${n} × ${p} ÷ 100.`, `The answer is ${ans}.`],
    difficulty: 'medium',
    misconceptionTag: 'percentage_of_quantity',
  });
}

function ratioDivide(row: CurriculumRow): Question | null {
  void row;
  const a = randInt(1, 5);
  const b = randInt(1, 5);
  const unit = randInt(2, 6);
  const total = (a + b) * unit;
  const first = a * unit;
  return makeQuestion({
    text: `Divide ${total} in the ratio ${a}:${b}. What is the first part?`,
    format: 'numeric',
    answer: String(first),
    steps: [`Total parts = ${a} + ${b} = ${a + b}.`, `One part = ${total} ÷ ${a + b} = ${unit}.`, `First part = ${a} × ${unit} = ${first}.`],
    difficulty: 'medium',
    misconceptionTag: 'ratio_parts',
  });
}

function rateSpeed(row: CurriculumRow): Question | null {
  void row;
  const dist = randInt(10, 100);
  const time = randInt(2, 10);
  const speed = Math.round((dist / time) * 10) / 10;
  return makeQuestion({
    text: `A cyclist travels ${dist} km in ${time} hours. What is the average speed in km/h?`,
    format: 'numeric',
    answer: String(speed),
    steps: [`Speed = distance ÷ time.`, `${dist} ÷ ${time} = ${speed}.`, `The average speed is ${speed} km/h.`],
    difficulty: 'medium',
    misconceptionTag: 'rate_formula',
  });
}

function algebraSolve(row: CurriculumRow): Question | null {
  void row;
  const x = randInt(1, 12);
  const a = randInt(1, 20);
  const b = x + a;
  return makeQuestion({
    text: `Solve for x: x + ${a} = ${b}`,
    format: 'numeric',
    answer: String(x),
    steps: [`Subtract ${a} from both sides: x = ${b} - ${a}.`, `x = ${x}.`],
    difficulty: 'medium',
    misconceptionTag: 'algebra_isolate',
  });
}

function algebraMultiply(row: CurriculumRow): Question | null {
  void row;
  const coeff = randInt(2, 6);
  const x = randInt(1, 10);
  const rhs = coeff * x;
  return makeQuestion({
    text: `Solve for x: ${coeff}x = ${rhs}`,
    format: 'numeric',
    answer: String(x),
    steps: [`Divide both sides by ${coeff}: x = ${rhs} ÷ ${coeff}.`, `x = ${x}.`],
    difficulty: 'medium',
    misconceptionTag: 'algebra_divide',
  });
}

function lengthAdd(row: CurriculumRow): Question | null {
  void row;
  const a = randInt(1, 50);
  const b = randInt(1, 50);
  return makeQuestion({
    text: `A ribbon is ${a} cm long. Another ribbon is ${b} cm long. What is their total length in cm?`,
    format: 'numeric',
    answer: String(a + b),
    steps: [`Add the two lengths: ${a} + ${b}.`, `Total length = ${a + b} cm.`],
    difficulty: 'easy',
    misconceptionTag: 'length_addition',
  });
}

function perimeterRect(row: CurriculumRow): Question | null {
  void row;
  const l = randInt(2, 12);
  const w = randInt(2, 12);
  const p = 2 * (l + w);
  return makeQuestion({
    text: `A rectangle has length ${l} cm and width ${w} cm. What is its perimeter in cm?`,
    format: 'numeric',
    answer: String(p),
    steps: [`Perimeter = 2 × (length + width).`, `2 × (${l} + ${w}) = ${p}.`],
    difficulty: 'medium',
    misconceptionTag: 'perimeter_formula',
  });
}

function areaRect(row: CurriculumRow): Question | null {
  void row;
  const l = randInt(2, 12);
  const w = randInt(2, 12);
  const a = l * w;
  return makeQuestion({
    text: `A rectangle has length ${l} cm and width ${w} cm. What is its area in cm²?`,
    format: 'numeric',
    answer: String(a),
    steps: [`Area = length × width.`, `${l} × ${w} = ${a}.`],
    difficulty: 'medium',
    misconceptionTag: 'area_formula',
  });
}

function areaTriangle(row: CurriculumRow): Question | null {
  void row;
  const base = randInt(2, 12) * 2;
  const height = randInt(2, 12);
  const area = (base * height) / 2;
  return makeQuestion({
    text: `A triangle has base ${base} cm and height ${height} cm. What is its area in cm²?`,
    format: 'numeric',
    answer: Number.isInteger(area) ? String(area) : area.toFixed(1),
    steps: [`Area = (base × height) ÷ 2.`, `${base} × ${height} ÷ 2 = ${area}.`],
    difficulty: 'medium',
    misconceptionTag: 'triangle_area',
  });
}

function volumeCuboid(row: CurriculumRow): Question | null {
  void row;
  const l = randInt(2, 6);
  const w = randInt(2, 6);
  const h = randInt(2, 6);
  const v = l * w * h;
  return makeQuestion({
    text: `A cuboid has length ${l} cm, width ${w} cm and height ${h} cm. What is its volume in cm³?`,
    format: 'numeric',
    answer: String(v),
    steps: [`Volume = length × width × height.`, `${l} × ${w} × ${h} = ${v}.`],
    difficulty: 'medium',
    misconceptionTag: 'volume_formula',
  });
}

function anglesStraight(row: CurriculumRow): Question | null {
  void row;
  const a = randInt(20, 160);
  const b = 180 - a;
  return makeQuestion({
    text: `Two angles lie on a straight line. One angle is ${a}°. What is the other angle?`,
    format: 'numeric',
    answer: String(b),
    steps: [`Angles on a straight line sum to 180°.`, `180 - ${a} = ${b}.`],
    difficulty: 'easy',
    misconceptionTag: 'straight_line_angles',
  });
}

function average(row: CurriculumRow): Question | null {
  void row;
  const n = randInt(3, 5);
  const vals = Array.from({ length: n }, () => randInt(1, 20));
  const total = vals.reduce((s, v) => s + v, 0);
  const avg = total / n;
  return makeQuestion({
    text: `What is the average of ${vals.join(', ')}?`,
    format: 'numeric',
    answer: Number.isInteger(avg) ? String(avg) : avg.toFixed(2),
    steps: [`Add the numbers: ${vals.join(' + ')} = ${total}.`, `Divide by ${n}: ${total} ÷ ${n} = ${avg}.`],
    difficulty: 'medium',
    misconceptionTag: 'average_formula',
  });
}

function factorsMultiples(row: CurriculumRow): Question | null {
  void row;
  const n = randInt(2, 12);
  const m = randInt(1, 6) * n;
  return makeQuestion({
    text: `Is ${n} a factor of ${m}? Answer 1 for yes, 0 for no.`,
    format: 'numeric',
    answer: m % n === 0 ? '1' : '0',
    steps: [`Check whether ${m} ÷ ${n} is a whole number.`, `${m} ÷ ${n} = ${m / n}.`, m % n === 0 ? 'Yes, so the answer is 1.' : 'No, so the answer is 0.'],
    difficulty: 'easy',
    misconceptionTag: 'factor_multiple',
  });
}

function decimalsFractionConvert(row: CurriculumRow): Question | null {
  void row;
  const den = randInt(0, 1) === 0 ? 10 : 100;
  const num = randInt(1, den - 1);
  const val = num / den;
  return makeQuestion({
    text: `Express ${num}/${den} as a decimal.`,
    format: 'numeric',
    answer: val.toFixed(den === 10 ? 1 : 2),
    steps: [`${num}/${den} = ${num} ÷ ${den}.`, `The decimal is ${val.toFixed(den === 10 ? 1 : 2)}.`],
    difficulty: 'easy',
    misconceptionTag: 'decimal_conversion',
  });
}




function choiceQuestion(text: string, answer: string, distractors: string[], misconceptionTag: string, difficulty: Question['difficulty'] = 'easy'): Question | null {
  const choices = [answer, ...distractors.filter((x) => x !== answer)].slice(0, 4);
  for (let i = choices.length - 1; i > 0; i -= 1) {
    const j = randInt(0, i);
    [choices[i], choices[j]] = [choices[j]!, choices[i]!];
  }
  return makeQuestion({
    text, format: 'multiple_choice', answer, choices,
    steps: ['Recall the relevant geometry fact: ' + answer + '.', 'Therefore, the correct answer is ' + answer + '.'],
    difficulty, misconceptionTag,
  });
}

function geometry2D(row: CurriculumRow): Question | null {
  const code = row.objective_code;
  const shapes = ['rectangle', 'square', 'triangle', 'circle', 'half circle', 'quarter circle'];
  if (row.level === 2) {
    const patterns = [
      ['square, triangle, square, triangle, ...', 'square'],
      ['circle, rectangle, circle, rectangle, ...', 'circle'],
      ['large square, small square, large square, small square, ...', 'large square'],
    ];
    const pattern = patterns[randInt(0, patterns.length - 1)]!;
    return choiceQuestion('Complete the repeating pattern: ' + pattern[0]! + ' What comes next?', pattern[1]!,  ['triangle', 'rectangle', 'small square'], '2d_shape_patterns');
  }
  if (code.endsWith('-01')) {
    const shape = shapes[randInt(0, shapes.length - 1)]!;
    const descriptions: Record<string, string> = {
      rectangle: 'four right angles and opposite sides equal',
      square: 'four equal sides and four right angles',
      triangle: 'three straight sides',
      circle: 'a round shape with no straight sides or corners',
      'half circle': 'half of a circle, with one straight diameter edge',
      'quarter circle': 'one quarter of a circle, with two straight radii',
    };
    return choiceQuestion('Which 2D shape has ' + descriptions[shape] + '?', shape, shapes.filter((x) => x !== shape), 'identify_2d_shapes');
  }
  if (code.endsWith('-02')) {
    const shape = (['square', 'rectangle', 'triangle', 'half circle', 'quarter circle'] as const)[randInt(0, 4)]!;
    const parts: Record<string, string> = {
      square: 'four equal straight sides and four right angles',
      rectangle: 'two pairs of equal opposite sides and four right angles',
      triangle: 'three straight sides',
      'half circle': 'one curved edge and one straight edge',
      'quarter circle': 'one curved edge and two straight edges',
    };
    return choiceQuestion('Which 2D shape has ' + parts[shape] + '?', shape, ['circle', 'triangle', 'rectangle', 'square'].filter((x) => x !== shape), 'compose_2d_shapes');
  }
  if (code.endsWith('-03')) {
    const item = [
      ['a rectangle', 'two equal rectangles'],
      ['a square', 'four equal sides and four right angles'],
      ['a half circle', 'one circle divided into two equal parts'],
      ['a quarter circle', 'one circle divided into four equal parts'],
    ][randInt(0, 3)]!;
    return choiceQuestion('Which shape is described by ' + item[1]! + '?', item[0]!,  ['triangle', 'circle', 'quarter circle', 'rectangle'].filter((x) => x !== item[0]), 'decompose_2d_shapes');
  }
  return choiceQuestion('A figure is ' + randInt(2, 8) + ' squares wide and the same number of squares high, with four right angles. Which shape is it?', 'square', ['triangle', 'circle', 'rectangle'], 'copy_shapes_on_grid');
}

function geometry3D(): Question | null {
  const items = [
    ['cube', '6 square faces'], ['cuboid', '6 rectangular faces'],
    ['cone', '1 circular flat face and 1 curved surface'],
    ['cylinder', '2 circular flat faces and 1 curved surface'],
    ['sphere', '1 continuous curved surface and no flat faces'],
  ];
  const item = items[randInt(0, items.length - 1)]!;
  return choiceQuestion('Which 3D shape has ' + item[1]! + '?', item[0]!, items.filter((x) => x[0] !== item[0]).map((x) => x[0]!), 'identify_3d_shapes');
}

function parallelPerpendicular(): Question | null {
  return Math.random() < 0.5
    ? choiceQuestion('Two straight lines stay the same distance apart and never meet. What are they called?', 'parallel lines', ['perpendicular lines', 'curved lines', 'intersecting lines'], 'parallel_lines')
    : choiceQuestion('Two straight lines meet to form a right angle. What are they called?', 'perpendicular lines', ['parallel lines', 'curved lines', 'slanting lines'], 'perpendicular_lines');
}

function rectangleSquare(): Question | null {
  return Math.random() < 0.5
    ? choiceQuestion('Which statement is always true about a rectangle?', 'Opposite sides are equal and all four angles are right angles.', ['All four sides must be equal.', 'It has exactly three right angles.', 'It has no parallel sides.'], 'rectangle_properties')
    : choiceQuestion('Which statement is always true about a square?', 'All four sides are equal and all four angles are right angles.', ['Only opposite sides are equal.', 'It has no right angles.', 'It has exactly one pair of parallel sides.'], 'square_properties');
}

function lineSymmetry(): Question | null {
  const item = [['square', '4'], ['non-square rectangle', '2'], ['equilateral triangle', '3'], ['isosceles triangle', '1'], ['regular pentagon', '5']][randInt(0, 4)]!;
  return choiceQuestion('How many lines of symmetry does a ' + item[0]! + ' have?', item[1]!,  ['0', '1', '2', '3', '4', '5'].filter((x) => x !== item[1]), 'line_symmetry');
}

function nets(): Question | null {
  const items = [
    ['cube', '6 squares'], ['cuboid', '6 rectangles'], ['cylinder', '2 circles and 1 rectangle'],
    ['cone', '1 circle and 1 sector'], ['triangular prism', '3 rectangles and 2 triangles'],
    ['square-based pyramid', '1 square and 4 triangles'],
  ];
  const item = items[randInt(0, items.length - 1)]!;
  return choiceQuestion('Which set of 2D faces can make a net for a ' + item[0]! + '?', item[1]!, items.filter((x) => x[0] !== item[0]).map((x) => x[1]!), '3d_nets', 'medium');
}

function triangleGeometry(row: CurriculumRow): Question | null {
  const a = randInt(30, 75);
  const b = randInt(30, 75);
  if (row.objective_text.toLowerCase().includes('angle sum') || row.objective_text.toLowerCase().includes('unknown angles')) {
    const c = 180 - a - b;
    return makeQuestion({
      text: 'Two angles of a triangle are ' + a + '° and ' + b + '°. What is the third angle?',
      format: 'numeric', answer: String(c),
      steps: ['The angles in a triangle add up to 180°.', '180° - ' + a + '° - ' + b + '° = ' + c + '°.'],
      difficulty: 'medium', misconceptionTag: 'triangle_angle_sum',
    });
  }
  const property = randInt(0, 2);
  if (property === 0) {
    return choiceQuestion('Which statement describes an equilateral triangle?', 'All three sides are equal and all three angles are 60°.', ['Only two sides are equal.', 'It has one right angle.', 'All three angles are 90°.'], 'equilateral_triangle_properties');
  }
  if (property === 1) {
    return choiceQuestion('Which statement describes an isosceles triangle?', 'It has at least two equal sides and the angles opposite those sides are equal.', ['All three sides must be different.', 'It has exactly one right angle.', 'Its angles add up to 360°.'], 'isosceles_triangle_properties');
  }
  return choiceQuestion('Which statement describes a right-angled triangle?', 'It has one angle of 90°.', ['It has three right angles.', 'All three sides must be equal.', 'Its angles add up to 90°.'], 'right_triangle_properties');
}

function specialQuadrilateral(row: CurriculumRow): Question | null {
  if (row.objective_text.toLowerCase().includes('unknown angles')) {
    const a = randInt(35, 145);
    const b = 180 - a;
    return makeQuestion({
      text: 'A parallelogram has one interior angle of ' + a + '°. What is an adjacent interior angle?',
      format: 'numeric', answer: String(b),
      steps: ['Adjacent interior angles in a parallelogram add up to 180°.', '180° - ' + a + '° = ' + b + '°.'],
      difficulty: 'medium', misconceptionTag: 'quadrilateral_angles',
    });
  }
  const property = randInt(0, 2);
  if (property === 0) {
    return choiceQuestion('Which statement is true about a rhombus?', 'All four sides are equal and opposite sides are parallel.', ['It has exactly one pair of parallel sides.', 'All four angles must be right angles.', 'It has only three sides.'], 'rhombus_properties');
  }
  if (property === 1) {
    return choiceQuestion('Which statement is true about a parallelogram?', 'Both pairs of opposite sides are parallel and equal in length.', ['Only one pair of sides is parallel.', 'All four angles are always right angles.', 'All four sides must have different lengths.'], 'parallelogram_properties');
  }
  return choiceQuestion('Which statement describes a trapezium in the usual school definition?', 'It has one pair of parallel opposite sides.', ['It has no parallel sides.', 'All four sides are equal.', 'It has three sides.'], 'trapezium_properties');
}

function circleGeometry(row: CurriculumRow): Question | null {
  const objective = row.objective_text.toLowerCase();
  const radius = randInt(2, 10);
  const pi = 3.14;
  if (objective.includes('composite')) {
    const length = randInt(4, 12);
    const width = 2 * radius;
    if (Math.random() < 0.5) {
      const area = Math.round((length * width + 0.5 * pi * radius * radius) * 100) / 100;
      return makeQuestion({
        text: 'A composite shape consists of a ' + length + ' cm by ' + width + ' cm rectangle joined along its ' + width + ' cm side to a semicircle of radius ' + radius + ' cm. Using π = 3.14, find its total area in cm².',
        format: 'numeric', answer: area.toFixed(2),
        steps: ['Rectangle area = ' + length + ' × ' + width + ' = ' + length * width + ' cm².', 'Semicircle area = ½ × 3.14 × ' + radius + ' × ' + radius + '.', 'Add the two areas: ' + area.toFixed(2) + ' cm².'],
        difficulty: 'hard', misconceptionTag: 'composite_area_circle',
      });
    }
    const perimeter = Math.round((2 * length + width + pi * radius) * 100) / 100;
    return makeQuestion({
      text: 'A rectangle of length ' + length + ' cm and width ' + width + ' cm is joined along its ' + width + ' cm side to a semicircle of radius ' + radius + ' cm. Using π = 3.14, find the outside perimeter of the composite shape in cm.',
      format: 'numeric', answer: perimeter.toFixed(2),
      steps: ['The shared side is inside the shape, so do not include it.', 'Outside perimeter = 2 × ' + length + ' + ' + width + ' + 3.14 × ' + radius + '.', 'The outside perimeter is ' + perimeter.toFixed(2) + ' cm.'],
      difficulty: 'hard', misconceptionTag: 'composite_perimeter_circle',
    });
  }
  if (objective.includes('semicircle') || objective.includes('quarter circle')) {
    const isSemi = Math.random() < 0.5;
    const fraction = isSemi ? 0.5 : 0.25;
    if (Math.random() < 0.5) {
      const arc = 2 * pi * radius * fraction;
      const perimeter = Math.round((arc + 2 * radius) * 100) / 100;
      return makeQuestion({
        text: 'A ' + (isSemi ? 'semicircle' : 'quarter circle') + ' has radius ' + radius + ' cm. Using π = 3.14, find its perimeter in cm.',
        format: 'numeric', answer: perimeter.toFixed(2),
        steps: ['Find the curved edge as the required fraction of 2 × π × radius.', 'Add the two straight radii or the diameter.', 'The perimeter is ' + perimeter.toFixed(2) + ' cm.'],
        difficulty: 'hard', misconceptionTag: 'circle_arc_perimeter',
      });
    }
    const area = Math.round((pi * radius * radius * fraction) * 100) / 100;
    return makeQuestion({
      text: 'A ' + (isSemi ? 'semicircle' : 'quarter circle') + ' has radius ' + radius + ' cm. Using π = 3.14, find its area in cm².',
      format: 'numeric', answer: area.toFixed(2),
      steps: ['Area of a circle = π × radius × radius.', 'Take ' + (isSemi ? 'one half' : 'one quarter') + ' of the circle area.', 'The area is ' + area.toFixed(2) + ' cm².'],
      difficulty: 'hard', misconceptionTag: 'circle_sector_area',
    });
  }
  if (Math.random() < 0.5) {
    const circumference = Math.round((2 * pi * radius) * 100) / 100;
    return makeQuestion({
      text: 'A circle has radius ' + radius + ' cm. Using π = 3.14, find its circumference in cm.',
      format: 'numeric', answer: circumference.toFixed(2),
      steps: ['Circumference = 2 × π × radius.', '2 × 3.14 × ' + radius + ' = ' + circumference.toFixed(2) + ' cm.'],
      difficulty: 'medium', misconceptionTag: 'circle_circumference',
    });
  }
  const area = Math.round((pi * radius * radius) * 100) / 100;
  return makeQuestion({
    text: 'A circle has radius ' + radius + ' cm. Using π = 3.14, find its area in cm².',
    format: 'numeric', answer: area.toFixed(2),
    steps: ['Area = π × radius × radius.', '3.14 × ' + radius + ' × ' + radius + ' = ' + area.toFixed(2) + ' cm².'],
    difficulty: 'medium', misconceptionTag: 'circle_area',
  });
}

function geometryQuestion(row: CurriculumRow): Question | null {
  const topic = row.topic.toLowerCase();
  if (topic.includes('2d shapes')) return geometry2D(row);
  if (topic.includes('3d shapes')) return geometry3D();
  if (topic.includes('perpendicular and parallel')) return parallelPerpendicular();
  if (topic.includes('rectangle and square')) return rectangleSquare();
  if (topic.includes('line symmetry')) return lineSymmetry();
  if (topic.includes('nets')) return nets();
  if (topic.includes('triangle')) return triangleGeometry(row);
  if (topic.includes('parallelogram') || topic.includes('rhombus') || topic.includes('trapezium') || topic.includes('special quadrilaterals')) return specialQuadrilateral(row);
  if (topic.includes('area and circumference of circle')) return circleGeometry(row);
  return null;
}

// Router

function dataRepresentation(row: CurriculumRow): Question | null {
  const topic = row.topic.toLowerCase();
  const types = [
    ...(topic.includes('picture graph') ? ['picture graph'] : []),
    ...(topic.includes('bar graph') ? ['bar graph'] : []),
    ...(topic.includes('pie chart') ? ['pie chart'] : []),
    ...(topic.includes('line graph') ? ['line graph'] : []),
    ...(topic.includes('table') ? ['data table'] : []),
  ];
  if (!types.length) return null;
  const kind = types[randInt(0, types.length - 1)]!;
  const a = randInt(3, 12);
  const b = randInt(3, 12);
  const d = randInt(3, 12);
  const total = a + b + d;
  return makeQuestion({
    text: `A ${kind} shows the number of books read by three groups: Group A ${a}, Group B ${b}, and Group C ${d}. How many books were read altogether?`,
    format: 'numeric',
    answer: String(total),
    steps: [`Read the three values from the ${kind}: ${a}, ${b} and ${d}.`, `Add them: ${a} + ${b} + ${d} = ${total} books.`],
    difficulty: row.level >= 5 ? 'medium' : 'easy',
    misconceptionTag: 'read_data_representation',
  });
}

export function generateQuestion(row: CurriculumRow): Question | null {
  void row;
  const topic = row.topic.toLowerCase();
  const sub = (row.sub_strand ?? '').toLowerCase();
  const strand = row.content_strand;

  // Number and Algebra
  if (strand === 'Number and Algebra') {
    if (topic.includes('addition and subtraction') && !topic.includes('fraction') && !topic.includes('decimal') && !topic.includes('money')) {
      // whole numbers
      if (row.level <= 4 || row.pathway) return wholeAddSub(row);
    }
    if (topic.includes('multiplication and division') && !topic.includes('decimal') && !topic.includes('fraction')) {
      return wholeMulDiv(row);
    }
    if (topic === 'money') return money(row);
    if (topic.includes('fraction of a whole')) return fractionsAddLike(row);
    if (topic.includes('fraction of a set')) return fractionOfSet(row);
    if (topic.includes('mixed numbers')) return mixedNumbers(row);
    if (topic.includes('equivalent fractions')) return fractionsAddLike(row);
    if (topic.includes('addition and subtraction') && topic.includes('fraction')) return fractionsAddLike(row);
    if (topic.includes('decimals up to')) return decimalsFractionConvert(row);
    if (sub.includes('decimal') && topic.includes('addition and subtraction')) return decimalsAddSub(row);
    if (sub.includes('decimal') && topic.includes('multiplication and division')) return decimalsTimes10(row);
    if (topic.includes('four operations') && topic.includes('decimal')) {
      if (Math.random() < 0.5) return decimalsAddSub(row);
      return decimalsTimes10(row);
    }
    if (topic.includes('four operations') && topic.includes('fraction')) {
      if (row.level >= 5) return mixedNumbers(row);
      return fractionsAddLike(row);
    }
    if (topic.includes('percentage')) return percentageOf(row);
    if (topic.includes('rate')) return rateSpeed(row);
    if (topic.includes('ratio')) return ratioDivide(row);
    if (topic === 'algebra') {
      if (Math.random() < 0.5) return algebraSolve(row);
      return algebraMultiply(row);
    }
    if (topic.includes('numbers up to') && !topic.includes('fraction')) {
      if (Math.random() < 0.5) return wholeAddSub(row);
      return wholeMulDiv(row);
    }
    if (topic.includes('factors and multiples')) return factorsMultiples(row);
    if (topic.includes('four operations') && !topic.includes('fraction') && !topic.includes('decimal')) {
      if (Math.random() < 0.5) return wholeAddSub(row);
      return wholeMulDiv(row);
    }
    if (topic.includes('fraction and division')) return fractionOfSet(row);
    if (topic.includes('concepts of fractions')) return fractionsAddLike(row);
  }

  // Measurement and Geometry
  if (strand === 'Measurement and Geometry') {
    if (topic.includes('length') && !topic.includes('perimeter')) return lengthAdd(row);
    if (topic.includes('area and perimeter') || topic.includes('area of triangle')) {
      if (Math.random() < 0.5) return perimeterRect(row);
      if (topic.includes('triangle')) return areaTriangle(row);
      return areaRect(row);
    }
    if (topic.includes('volume')) return volumeCuboid(row);
    if (topic.includes('angles')) return anglesStraight(row);
    if (topic.includes('time')) {
      const a = randInt(1, 12);
      const b = randInt(1, 59);
      return makeQuestion({
        text: `What is ${a} hours and ${b} minutes in minutes?`,
        format: 'numeric',
        answer: String(a * 60 + b),
        steps: [`Convert hours to minutes: ${a} × 60 = ${a * 60}.`, `Add the minutes: ${a * 60} + ${b} = ${a * 60 + b}.`],
        difficulty: 'easy',
        misconceptionTag: 'time_conversion',
      });
    }
  }

  // Geometry templates not covered by the earlier measurement formulas.
  if (strand === 'Measurement and Geometry') {
    const geometry = geometryQuestion(row);
    if (geometry) return geometry;
  }

  // Statistics
  if (strand === 'Statistics') {
    if (topic.includes('average')) return average(row);
    if (topic.includes('bar graphs') || topic.includes('picture graphs') || topic.includes('pie charts') || topic.includes('tables')) {
      return average(row);
    }
  }

  return null;
}

export function supportedTopics(): string[] {
  return [
    'Numbers up to 100', 'Numbers up to 1000', 'Numbers up to 10 000', 'Numbers up to 100 000', 'Numbers up to 10 million',
    'Addition and Subtraction', 'Multiplication and Division', 'Money',
    'Fraction of a Whole', 'Fraction of a Set', 'Mixed Numbers and Improper Fractions',
    'Equivalent fractions', 'Addition and Subtraction (fractions)', 'Four Operations (fractions)',
    'Fraction and Division', 'Concepts of Fractions', 'Four Operations',
    'Decimals up to 3 decimal places', 'Addition and Subtraction (decimals)', 'Multiplication and Division (decimals)',
    'Percentage', 'Rate', 'Ratio', 'Algebra',
    'Length', 'Time', 'Area and Perimeter', 'Area of Triangle', 'Volume of Cube and Cuboid',
    'Angles', 'Average', 'Tables, Line Graphs and Pie Charts', 'Bar Graphs', 'Picture Graphs',
  ];
}
