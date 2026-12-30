export type P6DraftPurpose = 'guided_practice' | 'independent_check' | 'transfer' | 'retention_check';

type HintSet = { identify: string; method: string; apply: string; check: string };

const topicHints: Record<string, HintSet> = {
  'sg-math-p6-algebra-equations': {
    identify: 'Name the unknown and translate each operation in the statement into an equation.',
    method: 'Keep the equation balanced: undo addition or subtraction, then undo multiplication or division.',
    apply: 'Write each inverse operation on both sides in the order needed to isolate the letter.',
    check: 'Substitute your value into the original equation and check that the left and right sides are equal.',
  },
  'sg-math-p6-circle': {
    identify: 'Check whether the given measure is a radius or diameter and whether the question asks for circumference or area.',
    method: 'Use C = 2πr (or πd) for circumference and A = πr² for area.',
    apply: 'If a diameter is given, halve it before using a formula that needs the radius; substitute the stated value of π.',
    check: 'Check that circumference has length units and area has square units; also confirm diameter is twice the radius.',
  },
  'sg-math-p6-composite-circle': {
    identify: 'Separate the figure into semicircles, quarter-circles and straight-sided parts; mark any shared edges.',
    method: 'Find each part separately, then add areas or boundary lengths according to what is requested.',
    apply: 'For a semicircle use half the circle area or half the circumference; include a diameter only when it is part of the outside boundary.',
    check: 'Check that internal shared edges are not counted in the outside perimeter and that area units are squared.',
  },
  'sg-math-p6-volume-unknown': {
    identify: 'Label the cuboid or tank dimensions and circle the dimension that is missing.',
    method: 'Use volume = length × width × height, or volume = base area × height.',
    apply: 'Divide the volume by the product of the known dimensions to isolate the missing dimension.',
    check: 'Multiply all three dimensions again; the result should equal the stated volume.',
  },
  'sg-math-p6-composite-angles': {
    identify: 'Mark the known angles and identify the shape property that connects them to the unknown angle.',
    method: 'Use 180° for a triangle, 360° for a quadrilateral, and 180° for angles on a straight line.',
    apply: 'Write the relevant angle total or equality first, then subtract the known angles.',
    check: 'Add the angles in the shape or around the point to confirm that the required total is met.',
  },
  'sg-math-p6-average': {
    identify: 'List the known total, number of values and average; identify which of these is missing.',
    method: 'Use total = average × number of values.',
    apply: 'Rearrange that relationship: divide total by count for the average, or multiply average by count for the total.',
    check: 'Recalculate the total from the average and count, or divide the total by the count to verify the mean.',
  },
  'sg-math-p6f-frac-div': {
    identify: 'Identify the numerator, denominator and divisor, and decide whether the answer is required as a fraction or decimal.',
    method: 'A fraction represents its numerator divided by its denominator.',
    apply: 'Carry out the division and keep enough place-value accuracy for the requested decimal form.',
    check: 'Multiply the quotient by the divisor; it should return the original dividend.',
  },
  'sg-math-p6f-frac-divide': {
    identify: 'Identify the dividend and divisor; note whether the question asks for a quotient or how many equal portions fit.',
    method: 'For division by a fraction, multiply by its reciprocal.',
    apply: 'Keep the first fraction, turn the division sign into multiplication, and invert the divisor.',
    check: 'Multiply the quotient by the original divisor and check that it gives the original dividend.',
  },
  'sg-math-p6f-decimal': {
    identify: 'For multiplication or division, note the place values; for rounding, identify the target digit and the digit immediately after it.',
    method: 'Use place value to multiply or divide decimals, and use the next digit to decide whether to round up.',
    apply: 'Estimate the size first, then place the decimal point according to the value of the digits.',
    check: 'Estimate whether the result is sensible and use the inverse operation to check a multiplication or division.',
  },
  'sg-math-p6f-percent': {
    identify: 'Identify the original whole and the percentage rate before finding a part, discount, tax or interest.',
    method: 'Convert the percentage to a fraction out of 100 or a decimal multiplier.',
    apply: 'For a discount subtract the percentage amount; for GST or interest add the calculated amount as instructed.',
    check: 'Check that a discount reduces the original price and an added charge increases it by the stated percentage.',
  },
  'sg-math-p6f-triangle-area': {
    identify: 'Identify the base and its perpendicular height; do not use a sloping side as the height.',
    method: 'Use triangle area = base × perpendicular height ÷ 2.',
    apply: 'Substitute the base and perpendicular height, multiply them, then halve the product.',
    check: 'Double the area and divide by the base; the result should be the stated perpendicular height.',
  },
  'sg-math-p6f-volume': {
    identify: 'Label length, width and height, and distinguish cubic units from liquid-capacity units.',
    method: 'Use volume = length × width × height; 1 cm³ is equal to 1 mL and 1 L is 1000 cm³.',
    apply: 'Multiply the three dimensions, or convert litres and millilitres using the stated capacity relationship.',
    check: 'Check the unit and scale: a litre contains 1000 millilitres, and volume uses cubic units.',
  },
  'sg-math-p6f-triangle-geometry': {
    identify: 'Identify the triangle type and mark any equal angles or the right angle.',
    method: 'Angles in a triangle total 180°; equal sides in an isosceles triangle have equal opposite angles.',
    apply: 'Subtract known angles from 180°, then share the remaining angle equally when the triangle properties require it.',
    check: 'Add all three angles and confirm the total is 180°; check equal angles are equal.',
  },
  'sg-math-p6f-pie': {
    identify: 'Relate the sector angle to a full turn of 360° and identify the corresponding fraction of the data.',
    method: 'Sector fraction = sector angle ÷ 360°; multiply this fraction by the total to find the category.',
    apply: 'To find an angle, divide the category by the total and multiply by 360°.',
    check: 'Check that the sector fraction of the total gives the category, or that the calculated angle is between 0° and 360°.',
  },
  'sg-math-p6f-average': {
    identify: 'List the known total, number of values and average; identify which quantity the question asks for.',
    method: 'Use total = average × number of values.',
    apply: 'Rearrange the relationship to find the missing total, average or number of values.',
    check: 'Use the calculated mean and count to reconstruct the total and compare it with the information given.',
  },
};

export function buildP6DraftHintLadder(topicId: string, purpose: P6DraftPurpose): { L0: string; L1: string; L2: string; L3: string } {
  const hints = topicHints[topicId];
  if (!hints) throw new Error('No reviewed hint framework for P6 topic: ' + topicId);
  const start = {
    guided_practice: 'Before calculating, ',
    independent_check: 'Plan your method: ',
    transfer: 'Translate the situation into mathematics: ',
    retention_check: 'Recall the key information first: ',
  }[purpose];
  return {
    L0: start + hints.identify,
    L1: hints.method,
    L2: hints.apply,
    L3: hints.check,
  };
}

export function hasP6SpecificHintLadder(topicId: string, ladder: Record<string, string>): boolean {
  const expected = topicHints[topicId];
  return Boolean(expected) &&
    ['L0', 'L1', 'L2', 'L3'].every((key) => typeof ladder[key] === 'string' && ladder[key].trim().length >= 35) &&
    !Object.values(ladder).some((hint) =>
      hint === 'Identify the quantities and what the question asks you to find.' ||
      hint === 'Write the relationship using the given values before calculating.' ||
      hint === 'Check whether your result satisfies the original relationship and has the requested units.',
    );
}
