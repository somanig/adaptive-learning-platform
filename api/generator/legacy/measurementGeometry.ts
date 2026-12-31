import { makeQuestion } from './types';
import type { CurriculumRow, LegacyTemplate, RandomSource } from './types';
import { choiceQuestion } from './types';

function lengthAdd(random: RandomSource) {
  const first = random(1, 50);
  const second = random(1, 50);
  return makeQuestion({
    text: `A ribbon is ${first} cm long. Another ribbon is ${second} cm long. What is their total length in cm?`,
    format: 'numeric',
    answer: String(first + second),
    steps: [`Add the two lengths: ${first} + ${second}.`, `Total length = ${first + second} cm.`],
    difficulty: 'easy',
    misconceptionTag: 'length_addition',
  });
}

function perimeterRect(random: RandomSource) {
  const length = random(2, 12);
  const width = random(2, 12);
  const perimeter = 2 * (length + width);
  return makeQuestion({
    text: `A rectangle has length ${length} cm and width ${width} cm. What is its perimeter in cm?`,
    format: 'numeric',
    answer: String(perimeter),
    steps: ['Perimeter = 2 × (length + width).', `2 × (${length} + ${width}) = ${perimeter}.`],
    difficulty: 'medium',
    misconceptionTag: 'perimeter_formula',
  });
}

function areaRect(random: RandomSource) {
  const length = random(2, 12);
  const width = random(2, 12);
  const area = length * width;
  return makeQuestion({
    text: `A rectangle has length ${length} cm and width ${width} cm. What is its area in cm²?`,
    format: 'numeric',
    answer: String(area),
    steps: ['Area = length × width.', `${length} × ${width} = ${area}.`],
    difficulty: 'medium',
    misconceptionTag: 'area_formula',
  });
}

function areaTriangle(random: RandomSource) {
  const base = random(2, 12) * 2;
  const height = random(2, 12);
  const area = base * height / 2;
  return makeQuestion({
    text: `A triangle has base ${base} cm and height ${height} cm. What is its area in cm²?`,
    format: 'numeric',
    answer: Number.isInteger(area) ? String(area) : area.toFixed(1),
    steps: ['Area = (base × height) ÷ 2.', `${base} × ${height} ÷ 2 = ${area}.`],
    difficulty: 'medium',
    misconceptionTag: 'triangle_area',
  });
}

function volumeCuboid(random: RandomSource) {
  const length = random(2, 6);
  const width = random(2, 6);
  const height = random(2, 6);
  const volume = length * width * height;
  return makeQuestion({
    text: `A cuboid has length ${length} cm, width ${width} cm and height ${height} cm. What is its volume in cm³?`,
    format: 'numeric',
    answer: String(volume),
    steps: ['Volume = length × width × height.', `${length} × ${width} × ${height} = ${volume}.`],
    difficulty: 'medium',
    misconceptionTag: 'volume_formula',
  });
}

function anglesStraight(random: RandomSource) {
  const first = random(20, 160);
  const second = 180 - first;
  return makeQuestion({
    text: `Two angles lie on a straight line. One angle is ${first}°. What is the other angle?`,
    format: 'numeric',
    answer: String(second),
    steps: ['Angles on a straight line sum to 180°.', `180 - ${first} = ${second}.`],
    difficulty: 'easy',
    misconceptionTag: 'straight_line_angles',
  });
}

function timeConversion(random: RandomSource) {
  const hours = random(1, 12);
  const minutes = random(1, 59);
  const total = hours * 60 + minutes;
  return makeQuestion({
    text: `What is ${hours} hours and ${minutes} minutes in minutes?`,
    format: 'numeric',
    answer: String(total),
    steps: [`Convert hours to minutes: ${hours} × 60 = ${hours * 60}.`, `Add the minutes: ${hours * 60} + ${minutes} = ${total}.`],
    difficulty: 'easy',
    misconceptionTag: 'time_conversion',
  });
}

function geometry2D(row: CurriculumRow, random: RandomSource) {
  const shapes = ['rectangle', 'square', 'triangle', 'circle', 'half circle', 'quarter circle'];
  if (row.level === 2) {
    const patterns = [
      ['square, triangle, square, triangle, ...', 'square'],
      ['circle, rectangle, circle, rectangle, ...', 'circle'],
      ['large square, small square, large square, small square, ...', 'large square'],
    ];
    const pattern = patterns[random(0, patterns.length - 1)]!;
    return choiceQuestion(random, 'Complete the repeating pattern: ' + pattern[0] + ' What comes next?', pattern[1]!, ['triangle', 'rectangle', 'small square'], '2d_shape_patterns');
  }
  if (row.objective_code.endsWith('-01')) {
    const shape = shapes[random(0, shapes.length - 1)]!;
    const descriptions: Record<string, string> = {
      rectangle: 'four right angles and opposite sides equal',
      square: 'four equal sides and four right angles',
      triangle: 'three straight sides',
      circle: 'a round shape with no straight sides or corners',
      'half circle': 'half of a circle, with one straight diameter edge',
      'quarter circle': 'one quarter of a circle, with two straight radii',
    };
    return choiceQuestion(random, 'Which 2D shape has ' + descriptions[shape] + '?', shape, shapes.filter((value) => value !== shape), 'identify_2d_shapes');
  }
  if (row.objective_code.endsWith('-02')) {
    const shape = ['square', 'rectangle', 'triangle', 'half circle', 'quarter circle'][random(0, 4)]!;
    const descriptions: Record<string, string> = {
      square: 'four equal straight sides and four right angles',
      rectangle: 'two pairs of equal opposite sides and four right angles',
      triangle: 'three straight sides',
      'half circle': 'one curved edge and one straight edge',
      'quarter circle': 'one curved edge and two straight edges',
    };
    return choiceQuestion(random, 'Which 2D shape has ' + descriptions[shape] + '?', shape, ['circle', 'triangle', 'rectangle', 'square'].filter((value) => value !== shape), 'compose_2d_shapes');
  }
  if (row.objective_code.endsWith('-03')) {
    const items = [
      ['a rectangle', 'two equal rectangles'],
      ['a square', 'four equal sides and four right angles'],
      ['a half circle', 'one circle divided into two equal parts'],
      ['a quarter circle', 'one circle divided into four equal parts'],
    ];
    const item = items[random(0, 3)]!;
    return choiceQuestion(random, 'Which shape is described by ' + item[1] + '?', item[0]!, ['triangle', 'circle', 'quarter circle', 'rectangle'].filter((value) => value !== item[0]), 'decompose_2d_shapes');
  }
  return choiceQuestion(random, 'A figure is ' + random(2, 8) + ' squares wide and the same number of squares high, with four right angles. Which shape is it?', 'square', ['triangle', 'circle', 'rectangle'], 'copy_shapes_on_grid');
}

function geometry3D(random: RandomSource) {
  const items = [
    ['cube', '6 square faces'],
    ['cuboid', '6 rectangular faces'],
    ['cone', '1 circular flat face and 1 curved surface'],
    ['cylinder', '2 circular flat faces and 1 curved surface'],
    ['sphere', '1 continuous curved surface and no flat faces'],
  ];
  const item = items[random(0, items.length - 1)]!;
  return choiceQuestion(random, 'Which 3D shape has ' + item[1] + '?', item[0]!, items.filter((value) => value[0] !== item[0]).map((value) => value[0]!), 'identify_3d_shapes');
}

function parallelPerpendicular(random: RandomSource) {
  return random(0, 1) === 0
    ? choiceQuestion(random, 'Two straight lines stay the same distance apart and never meet. What are they called?', 'parallel lines', ['perpendicular lines', 'curved lines', 'intersecting lines'], 'parallel_lines')
    : choiceQuestion(random, 'Two straight lines meet to form a right angle. What are they called?', 'perpendicular lines', ['parallel lines', 'curved lines', 'slanting lines'], 'perpendicular_lines');
}

function rectangleSquare(random: RandomSource) {
  return random(0, 1) === 0
    ? choiceQuestion(random, 'Which statement is always true about a rectangle?', 'Opposite sides are equal and all four angles are right angles.', ['All four sides must be equal.', 'It has exactly three right angles.', 'It has no parallel sides.'], 'rectangle_properties')
    : choiceQuestion(random, 'Which statement is always true about a square?', 'All four sides are equal and all four angles are right angles.', ['Only opposite sides are equal.', 'It has no right angles.', 'It has exactly one pair of parallel sides.'], 'square_properties');
}

function lineSymmetry(random: RandomSource) {
  const item = [['square', '4'], ['non-square rectangle', '2'], ['equilateral triangle', '3'], ['isosceles triangle', '1'], ['regular pentagon', '5']][random(0, 4)]!;
  return choiceQuestion(random, 'How many lines of symmetry does a ' + item[0] + ' have?', item[1]!, ['0', '1', '2', '3', '4', '5'].filter((value) => value !== item[1]), 'line_symmetry');
}

function nets(random: RandomSource) {
  const items = [
    ['cube', '6 squares'],
    ['cuboid', '6 rectangles'],
    ['cylinder', '2 circles and 1 rectangle'],
    ['cone', '1 circle and 1 sector'],
    ['triangular prism', '3 rectangles and 2 triangles'],
    ['square-based pyramid', '1 square and 4 triangles'],
  ];
  const item = items[random(0, items.length - 1)]!;
  return choiceQuestion(random, 'Which set of 2D faces can make a net for a ' + item[0] + '?', item[1]!, items.filter((value) => value[0] !== item[0]).map((value) => value[1]!), '3d_nets', 'medium');
}

function triangleGeometry(row: CurriculumRow, random: RandomSource) {
  const first = random(30, 75);
  const second = random(30, 75);
  const objective = row.objective_text.toLowerCase();
  if (objective.includes('angle sum') || objective.includes('unknown angles')) {
    const third = 180 - first - second;
    return makeQuestion({
      text: `Two angles of a triangle are ${first}° and ${second}°. What is the third angle?`,
      format: 'numeric',
      answer: String(third),
      steps: ['The angles in a triangle add up to 180°.', `180° - ${first}° - ${second}° = ${third}°.`],
      difficulty: 'medium',
      misconceptionTag: 'triangle_angle_sum',
    });
  }
  const property = random(0, 2);
  if (property === 0) {
    return choiceQuestion(random, 'Which statement describes an equilateral triangle?', 'All three sides are equal and all three angles are 60°.', ['Only two sides are equal.', 'It has one right angle.', 'All three angles are 90°.'], 'equilateral_triangle_properties');
  }
  if (property === 1) {
    return choiceQuestion(random, 'Which statement describes an isosceles triangle?', 'It has at least two equal sides and the angles opposite those sides are equal.', ['All three sides must be different.', 'It has exactly one right angle.', 'Its angles add up to 360°.'], 'isosceles_triangle_properties');
  }
  return choiceQuestion(random, 'Which statement describes a right-angled triangle?', 'It has one angle of 90°.', ['It has three right angles.', 'All three sides must be equal.', 'Its angles add up to 90°.'], 'right_triangle_properties');
}

function specialQuadrilateral(row: CurriculumRow, random: RandomSource) {
  if (row.objective_text.toLowerCase().includes('unknown angles')) {
    const first = random(35, 145);
    const second = 180 - first;
    return makeQuestion({
      text: `A parallelogram has one interior angle of ${first}°. What is an adjacent interior angle?`,
      format: 'numeric',
      answer: String(second),
      steps: ['Adjacent interior angles in a parallelogram add up to 180°.', `180° - ${first}° = ${second}°.`],
      difficulty: 'medium',
      misconceptionTag: 'quadrilateral_angles',
    });
  }
  const property = random(0, 2);
  if (property === 0) {
    return choiceQuestion(random, 'Which statement is true about a rhombus?', 'All four sides are equal and opposite sides are parallel.', ['It has exactly one pair of parallel sides.', 'All four angles must be right angles.', 'It has only three sides.'], 'rhombus_properties');
  }
  if (property === 1) {
    return choiceQuestion(random, 'Which statement is true about a parallelogram?', 'Both pairs of opposite sides are parallel and equal in length.', ['Only one pair of sides is parallel.', 'All four angles are always right angles.', 'All four sides must have different lengths.'], 'parallelogram_properties');
  }
  return choiceQuestion(random, 'Which statement describes a trapezium in the usual school definition?', 'It has one pair of parallel opposite sides.', ['It has no parallel sides.', 'All four sides are equal.', 'It has three sides.'], 'trapezium_properties');
}

function circleGeometry(row: CurriculumRow, random: RandomSource) {
  const objective = row.objective_text.toLowerCase();
  const radius = random(2, 10);
  const pi = 3.14;
  if (objective.includes('composite')) {
    const length = random(4, 12);
    const width = 2 * radius;
    if (random(0, 1) === 0) {
      const area = Math.round((length * width + 0.5 * pi * radius * radius) * 100) / 100;
      return makeQuestion({
        text: `A composite shape consists of a ${length} cm by ${width} cm rectangle joined along its ${width} cm side to a semicircle of radius ${radius} cm. Using π = 3.14, find its total area in cm².`,
        format: 'numeric',
        answer: area.toFixed(2),
        steps: [`Rectangle area = ${length} × ${width} = ${length * width} cm².`, `Semicircle area = ½ × 3.14 × ${radius} × ${radius}.`, `Add the two areas: ${area.toFixed(2)} cm².`],
        difficulty: 'hard',
        misconceptionTag: 'composite_area_circle',
      });
    }
    const perimeter = Math.round((2 * length + width + pi * radius) * 100) / 100;
    return makeQuestion({
      text: `A rectangle of length ${length} cm and width ${width} cm is joined along its ${width} cm side to a semicircle of radius ${radius} cm. Using π = 3.14, find the outside perimeter of the composite shape in cm.`,
      format: 'numeric',
      answer: perimeter.toFixed(2),
      steps: ['The shared side is inside the shape, so do not include it.', `Outside perimeter = 2 × ${length} + ${width} + 3.14 × ${radius}.`, `The outside perimeter is ${perimeter.toFixed(2)} cm.`],
      difficulty: 'hard',
      misconceptionTag: 'composite_perimeter_circle',
    });
  }
  if (objective.includes('semicircle') || objective.includes('quarter circle')) {
    const isSemicircle = random(0, 1) === 0;
    const fraction = isSemicircle ? 0.5 : 0.25;
    if (random(0, 1) === 0) {
      const arc = 2 * pi * radius * fraction;
      const perimeter = Math.round((arc + 2 * radius) * 100) / 100;
      return makeQuestion({
        text: `A ${isSemicircle ? 'semicircle' : 'quarter circle'} has radius ${radius} cm. Using π = 3.14, find its perimeter in cm.`,
        format: 'numeric',
        answer: perimeter.toFixed(2),
        steps: ['Find the curved edge as the required fraction of 2 × π × radius.', 'Add the two straight radii or the diameter.', `The perimeter is ${perimeter.toFixed(2)} cm.`],
        difficulty: 'hard',
        misconceptionTag: 'circle_arc_perimeter',
      });
    }
    const area = Math.round(pi * radius * radius * fraction * 100) / 100;
    return makeQuestion({
      text: `A ${isSemicircle ? 'semicircle' : 'quarter circle'} has radius ${radius} cm. Using π = 3.14, find its area in cm².`,
      format: 'numeric',
      answer: area.toFixed(2),
      steps: ['Area of a circle = π × radius × radius.', `Take ${isSemicircle ? 'one half' : 'one quarter'} of the circle area.`, `The area is ${area.toFixed(2)} cm².`],
      difficulty: 'hard',
      misconceptionTag: 'circle_sector_area',
    });
  }
  if (random(0, 1) === 0) {
    const circumference = Math.round(2 * pi * radius * 100) / 100;
    return makeQuestion({
      text: `A circle has radius ${radius} cm. Using π = 3.14, find its circumference in cm.`,
      format: 'numeric',
      answer: circumference.toFixed(2),
      steps: ['Circumference = 2 × π × radius.', `2 × 3.14 × ${radius} = ${circumference.toFixed(2)} cm.`],
      difficulty: 'medium',
      misconceptionTag: 'circle_circumference',
    });
  }
  const area = Math.round(pi * radius * radius * 100) / 100;
  return makeQuestion({
    text: `A circle has radius ${radius} cm. Using π = 3.14, find its area in cm².`,
    format: 'numeric',
    answer: area.toFixed(2),
    steps: ['Area = π × radius × radius.', `3.14 × ${radius} × ${radius} = ${area.toFixed(2)} cm².`],
    difficulty: 'medium',
    misconceptionTag: 'circle_area',
  });
}

export const measurementGeometryTemplates: readonly LegacyTemplate[] = [
  { id: 'length-add', strand: 'Measurement and Geometry', topic: 'Length', generate: (_row, random) => lengthAdd(random) },
  { id: 'rectangle-perimeter', strand: 'Measurement and Geometry', topic: 'Area and Perimeter', generate: (_row, random) => perimeterRect(random) },
  { id: 'rectangle-area', strand: 'Measurement and Geometry', topic: 'Area and Perimeter', generate: (_row, random) => areaRect(random) },
  { id: 'triangle-area', strand: 'Measurement and Geometry', topic: 'Area of Triangle', generate: (_row, random) => areaTriangle(random) },
  { id: 'cuboid-volume', strand: 'Measurement and Geometry', topic: 'Volume of Cube and Cuboid', generate: (_row, random) => volumeCuboid(random) },
  { id: 'straight-line-angles', strand: 'Measurement and Geometry', topic: 'Angles', generate: (_row, random) => anglesStraight(random) },
  { id: 'time-conversion', strand: 'Measurement and Geometry', topic: 'Time', generate: (_row, random) => timeConversion(random) },
  { id: '2d-shapes', strand: 'Measurement and Geometry', topic: '2D Shapes', generate: (row, random) => geometry2D(row, random) },
  { id: '3d-shapes', strand: 'Measurement and Geometry', topic: '3D Shapes', generate: (_row, random) => geometry3D(random) },
  { id: 'parallel-perpendicular', strand: 'Measurement and Geometry', topic: 'Perpendicular and Parallel Lines', generate: (_row, random) => parallelPerpendicular(random) },
  { id: 'rectangle-square-properties', strand: 'Measurement and Geometry', topic: 'Rectangle and Square', generate: (_row, random) => rectangleSquare(random) },
  { id: 'line-symmetry', strand: 'Measurement and Geometry', topic: 'Line Symmetry', generate: (_row, random) => lineSymmetry(random) },
  { id: '3d-nets', strand: 'Measurement and Geometry', topic: 'Nets', generate: (_row, random) => nets(random) },
  { id: 'triangle-properties', strand: 'Measurement and Geometry', topic: 'Triangle', generate: (row, random) => triangleGeometry(row, random) },
  { id: 'special-quadrilaterals', strand: 'Measurement and Geometry', topic: 'Special Quadrilaterals', generate: (row, random) => specialQuadrilateral(row, random) },
  { id: 'circle-geometry', strand: 'Measurement and Geometry', topic: 'Area and Circumference of Circle', generate: (row, random) => circleGeometry(row, random) },
];
