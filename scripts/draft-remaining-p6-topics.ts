import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG } from '../src/data/mathTopicCatalog';
import { P6_QUESTION_PURPOSES } from '../src/lib/questionBankVolumePolicy';

type Task = { prompt: string; answer: number; solution: string };
type Factory = (n: number, variant: number) => Task;
const task = (prompt: string, answer: number, solution: string): Task => ({ prompt, answer, solution });

// Each factory uses explicit mathematical relationships. The four variants
// exercise different operations or interpretations within the same topic.
export const factories: Record<string, Factory> = {
  'sg-math-p6-algebra-equations': (n, v) => {
    const a = 2 + n % 5, b = n + 3, x = n + 2;
    if (v === 0) return task('Solve x + ' + b + ' = ' + (x+b) + '. Find x.', x, (x+b) + ' − ' + b + ' = ' + x + '.');
    if (v === 1) return task('Solve ' + a + 'x = ' + (a*x) + '. Find x.', x, 'Divide both sides by ' + a + ' to obtain x = ' + x + '.');
    if (v === 2) return task('Find x in ' + a + 'x + ' + b + ' = ' + (a*x+b) + '.', x, 'Subtract ' + b + ' and divide by ' + a + ' to get ' + x + '.');
    return task('A number is multiplied by ' + a + ' and then decreased by ' + b + '. The result is ' + (a*x-b) + '. What is the number?', x, 'Add ' + b + ' to the result, then divide by ' + a + ': ' + x + '.');
  },
  'sg-math-p6-circle': (n,v) => {
    const r = 7*(n+1);
    if (v === 0) return task('A circle has radius ' + r + ' cm. Using π = 22/7, find its circumference in cm.', 44*(n+1), 'Circumference = 2 × 22/7 × ' + r + ' = ' + 44*(n+1) + ' cm.');
    if (v === 1) return task('Using π = 22/7, find the area in cm² of a circle with radius ' + r + ' cm.', 22*7*(n+1)**2, 'Area = 22/7 × ' + r + '² = ' + 154*(n+1)**2 + ' cm².');
    if (v === 2) return task('A circular plate has diameter ' + (2*r) + ' cm. What is its radius in cm?', r, 'Radius = diameter ÷ 2 = ' + r + ' cm.');
    return task('A circle has circumference ' + (44*(n+1)) + ' cm. Using π = 22/7, find its diameter in cm.', 2*r, 'Diameter = circumference ÷ π = ' + (2*r) + ' cm.');
  },
  'sg-math-p6-composite-circle': (n,v) => {
    const r = 14*(n+1), halfArea = 11*r*r/7, quarterArea = 11*r*r/14;
    if (v === 0) return task('A semicircle has radius ' + r + ' cm. Using π = 22/7, find its area in cm².', halfArea, 'Area = 1/2 × 22/7 × ' + r + '² = ' + halfArea + ' cm².');
    if (v === 1) return task('A quarter-circle garden has radius ' + r + ' m. Using π = 22/7, find its area in m².', quarterArea, 'Area = 1/4 × 22/7 × ' + r + '² = ' + quarterArea + ' m².');
    if (v === 2) return task('Find the full perimeter in cm of a semicircle of radius ' + r + ' cm, using π = 22/7.', 22*r/7+2*r, 'Add the semicircular arc and diameter: 22/7 × ' + r + ' + ' + 2*r + '.');
    const w = r+4;
    return task('A rectangle ' + w + ' cm by ' + r + ' cm has a semicircle attached outside along its ' + r + ' cm side. Find the total area in cm² using π = 22/7.', w*r+halfArea/4, 'The shared side is the diameter, so the semicircle radius is ' + r/2 + ' cm. Add the rectangle and semicircle areas.');
  },
  'sg-math-p6-volume-unknown': (n,v) => {
    const a = n+3, b=4, h=5;
    if (v === 0) return task('A cuboid has volume ' + a*b*h + ' cm³, length ' + a + ' cm and width ' + b + ' cm. Find its height in cm.', h, 'Height = ' + a*b*h + ' ÷ (' + a + ' × ' + b + ') = ' + h + ' cm.');
    if (v === 1) return task('A cube has volume ' + a**3 + ' cm³. Find its edge length in cm.', a, a + ' × ' + a + ' × ' + a + ' = ' + a**3 + '.');
    if (v === 2) return task('A tank has base area ' + a*b + ' cm² and volume ' + a*b*h + ' cm³. Find its height in cm.', h, 'Height = volume ÷ base area = ' + h + ' cm.');
    return task('A cuboid has volume ' + a*b*h + ' cm³, width ' + b + ' cm and height ' + h + ' cm. Find its length in cm.', a, 'Length = volume ÷ width ÷ height = ' + a + ' cm.');
  },
  'sg-math-p6-composite-angles': (n,v) => {
    const a=10+n, b=5;
    if (v === 0) return task('A triangle has angles ' + a + '° and ' + b + '°. Find the third angle in degrees.', 180-a-b, 'Angles in a triangle total 180°; subtract ' + a + ' and ' + b + '.');
    if (v === 1) return task('One angle of a parallelogram is ' + a + '°. Find the adjacent angle in degrees.', 180-a, 'Adjacent angles in a parallelogram add to 180°.');
    if (v === 2) return task('A diagonal divides a square corner into angles of ' + a/2 + '° and x°. Find x in degrees.', 90-a/2, 'The two angles make a right angle, so subtract the given angle from 90°.');
    return task('A quadrilateral has angles ' + a + '°, 90° and 90°. Find the remaining angle in degrees.', 360-a-180, 'The four angles total 360°; subtract the three known angles.');
  },
  'sg-math-p6-average': (n,v) => averageTask(n,v,'scores'),
  'sg-math-p6f-frac-div': (n,v) => {
    const d=[2,4,5,8][v], a=n+1;
    if (v === 0) return task('Express ' + a + ' ÷ 2 as a decimal.', a/2, 'Divide the dividend by the divisor to get ' + a/2 + '.');
    if (v === 1) return task('Write ' + a + ' ÷ ' + d + ' as a decimal.', a/d, 'Divide ' + a + ' by ' + d + ' to obtain ' + a/d + '.');
    if (v === 2) return task('A rope of length ' + a + ' m is shared equally among ' + d + ' people. Find each share in metres as a decimal.', a/d, 'Divide the total length by the number of people: ' + a + ' ÷ ' + d + ' = ' + a/d + '.');
    return task('Convert the fraction ' + a + '/' + d + ' to a decimal.', a/d, 'Divide the numerator by the denominator to get ' + a/d + '.');
  },
  'sg-math-p6f-frac-divide': (n,v) => {
    const a=n+1, d=2**Math.ceil(Math.log2(a+1));
    if (v === 0) return task('Calculate ' + a + '/' + d + ' ÷ 2. Give a decimal.', a/d/2, 'Divide by two by multiplying by one half: ' + a/d/2 + '.');
    if (v === 1) return task('Calculate ' + a + ' ÷ 1/2.', 2*a, 'Multiply by the reciprocal of one half: ' + 2*a + '.');
    if (v === 2) return task('How many half-litre portions are in ' + a + '/' + d + ' litres? Give a decimal.', 2*a/d, 'Multiply the given fraction by two to get ' + 2*a/d + '.');
    return task('Calculate ' + a + '/' + d + ' ÷ 1/4. Give a decimal.', 4*a/d, 'Multiply the given fraction by four to get ' + 4*a/d + '.');
  },
  'sg-math-p6f-decimal': (n,v) => {
    const a=(n+10)/10;
    if (v === 0) return task('Calculate ' + a + ' × 3.', a*3, 'Multiply ' + a + ' by 3 to obtain ' + Number((a*3).toFixed(3)) + '.');
    if (v === 1) return task('Calculate ' + (n+10) + ' ÷ 10.', a, 'Dividing by ten gives ' + a + '.');
    if (v === 2) return task('Round ' + ((n+100)/100) + ' to one decimal place.', Math.round((n+100)/10)/10, 'Inspect the hundredths digit to round to the nearest tenth.');
    return task('Calculate ' + (a*2).toFixed(1) + ' ÷ 2.', a, 'Halve the dividend to obtain ' + a + '.');
  },
  'sg-math-p6f-percent': (n,v) => {
    const base=20*(n+1);
    if (v === 0) return task('Find 25% of ' + base + '.', base/4, 'A quarter of ' + base + ' is ' + base/4 + '.');
    if (v === 1) return task('A bag costs $' + base + '. After a 10% discount, what is its price in dollars?', base*0.9, 'Subtract the discount from the original price.');
    if (v === 2) return task('An item costs $' + base + ' before 9% GST. What is the total price in dollars?', Number((base*1.09).toFixed(2)), 'Add 9% of the price to the original price.');
    return task('A deposit of $' + base + ' earns simple interest at 5% for one year. Find the interest in dollars.', base*0.05, 'Multiply the deposit by 0.05 to find one year of interest.');
  },
  'sg-math-p6f-triangle-area': (n,v) => {
    const b=2*(n+2), h=6;
    if (v === 0) return task('A triangle has base ' + b + ' cm and perpendicular height ' + h + ' cm. Find its area in cm².', b*h/2, 'Area = base × height ÷ 2 = ' + b*h/2 + ' cm².');
    if (v === 1) return task('A triangle has area ' + b*h/2 + ' cm² and base ' + b + ' cm. Find its perpendicular height in cm.', h, 'Height = twice the area ÷ base = ' + h + ' cm.');
    if (v === 2) return task('A rectangle is ' + b + ' cm long and ' + h + ' cm wide. A diagonal cuts it into two triangles. Find the area of one triangle in cm².', b*h/2, 'Each triangle is half the rectangle area.');
    return task('A shape consists of a rectangle ' + b + ' cm by ' + h + ' cm and a triangle with base ' + b + ' cm and perpendicular height ' + h + ' cm, with no overlap. Find the total area in cm².', b*h*1.5, 'Add the rectangle area and the triangle area.');
  },
  'sg-math-p6f-volume': (n,v) => {
    const a=n+2;
    if (v === 0) return task('A cuboid measures ' + a + ' cm by 5 cm by 4 cm. Find its volume in cm³.', a*20, 'Volume = length × width × height = ' + a*20 + ' cm³.');
    if (v === 1) return task('A cube has edge length ' + a + ' cm. Find its volume in cm³.', a**3, 'Multiply the edge length by itself three times.');
    if (v === 2) return task('A rectangular tank has base ' + a + ' cm by 10 cm and water depth 5 cm. Find the water volume in mL.', a*50, 'The volume in cm³ equals the number of millilitres.');
    return task('A container holds ' + a + ' litres. How many cm³ is that?', a*1000, 'One litre is 1000 cm³, so multiply by 1000.');
  },
  'sg-math-p6f-triangle-geometry': (n,v) => {
    const a=10+n/2;
    if (v === 0) return task('A triangle has angles ' + a + '° and 20°. Find the third angle in degrees.', 160-a, 'Subtract the two known angles from 180°.');
    if (v === 1) return task('An isosceles triangle has a vertex angle of ' + a + '°. Find each base angle in degrees.', (180-a)/2, 'Subtract the vertex angle from 180° and divide by two.');
    if (v === 2) return task('A right triangle has an acute angle of ' + a/2 + '°. Find the other acute angle in degrees.', 90-a/2, 'The two acute angles total 90°.');
    return task('Two angles of a triangle are ' + a + '° and 30°. What is the sum of the third angle and 10°, in degrees?', 160-a, 'First subtract the known angles from 180°, then add 10°.');
  },
  'sg-math-p6f-pie': (n,v) => {
    const total=12*(n+1);
    if (v === 0) return task('A pie chart represents ' + total + ' pupils. A sector of 90° represents one group. How many pupils are in that group?', total/4, 'A right-angle sector represents one quarter of the total.');
    if (v === 1) return task('A pie chart represents ' + total + ' books. One category is one third of the chart. How many books are in that category?', total/3, 'Divide the total by three.');
    if (v === 2) return task('A pie chart represents ' + total + ' votes. A category has ' + total/6 + ' votes. What is its sector angle in degrees?', 60, 'The category is one sixth of the total, so take one sixth of 360°.');
    return task('A pie chart represents ' + total + ' tickets. Two sectors measure 90° and 60°. How many tickets do the two sectors represent altogether?', total*5/12, 'Add the sector angles, divide by 360° and multiply by the total.');
  },
  'sg-math-p6f-average': (n,v) => averageTask(n,v,'daily counts'),
};

function averageTask(n: number, v: number, context: string): Task {
  const a=n+4;
  if (v === 0) return task('The ' + context + ' for three days are ' + a + ', ' + (a+2) + ' and ' + (a+4) + '. Find the average.', a+2, 'Add the three values and divide by three.');
  if (v === 1) return task('The average of four ' + context + ' is ' + a + '. Find their total.', 4*a, 'Total = average × number of values = ' + 4*a + '.');
  if (v === 2) return task('Five ' + context + ' have average ' + a + '. Four values total ' + (5*a-3) + '. Find the missing value.', 3, 'The total is ' + 5*a + '; subtract the four known values.');
  return task('The total of some ' + context + ' is ' + (6*a) + ' and their average is ' + a + '. How many values are there?', 6, 'Number of values = total ÷ average = 6.');
}

const methodHints: Record<string, string> = {
  'sg-math-p6-algebra-equations': 'Keep the equation balanced by applying the same operation to both sides.',
  'sg-math-p6-circle': 'Use the relationship between radius, diameter, circumference and area.',
  'sg-math-p6-composite-circle': 'Identify the circular parts and distinguish area from the outside boundary.',
  'sg-math-p6-volume-unknown': 'Relate the volume to the base area and the perpendicular height.',
  'sg-math-p6-composite-angles': 'Identify the shape properties that determine the total or equal angles.',
  'sg-math-p6-average': 'Relate the total, the number of values and the average.',
  'sg-math-p6f-frac-div': 'A fraction represents the numerator divided by the denominator.',
  'sg-math-p6f-frac-divide': 'For division by a fraction, multiply by its reciprocal.',
  'sg-math-p6f-decimal': 'Use place value to choose the operation or rounding digit.',
  'sg-math-p6f-percent': 'Identify the reference amount and the percentage applied to it.',
  'sg-math-p6f-triangle-area': 'Use the perpendicular height when finding the area of a triangle.',
  'sg-math-p6f-volume': 'Use cubic units for volume and the capacity relationship for liquids.',
  'sg-math-p6f-triangle-geometry': 'Use the angle sum and any equal angles in the triangle.',
  'sg-math-p6f-pie': 'A sector represents the same fraction of the total as its angle of a full turn.',
  'sg-math-p6f-average': 'Relate the total, the number of values and the average.',
};

export function draftRemainingP6Topics(write = false): void {
const root = join(process.cwd(), 'content', 'drafts', 'question-bank');
const topics = SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.filter((topic) => topic.id in factories);
if (topics.length !== Object.keys(factories).length) throw new Error('A draft factory has no matching catalogue topic.');
for (const topic of topics) {
  const slug = topic.id.replace('sg-math-', '');
  const dir = join(root, slug);
  if (write && existsSync(dir)) throw new Error('Refusing to overwrite existing drafts: ' + dir);
}
if (write) {
  for (const topic of topics) {
    const slug = topic.id.replace('sg-math-', '');
    const dir = join(root, slug);
    mkdirSync(dir, { recursive: true });
    for (let level=1; level<=10; level++) {
      const band = level <= 3 ? 'Basic' : level <= 7 ? 'Medium' : 'Expert';
      const questions = P6_QUESTION_PURPOSES.flatMap((purpose, p) => Array.from({length:4}, (_, v) => {
        const n = (level-1)*16+p*4+v+1;
        const result = factories[topic.id](n, v);
        if (!Number.isFinite(result.answer)) throw new Error('Invalid answer for ' + topic.id);
        let answer = String(Number(result.answer.toFixed(12)));
        const useFraction = topic.id === 'sg-math-p6f-frac-divide' && (answer.split('.')[1]?.length ?? 0) > 6;
        if (useFraction) {
          let numerator = Math.round(result.answer * 1024), denominator = 1024;
          const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : a;
          const divisor = gcd(numerator, denominator);
          answer = String(numerator / divisor) + '/' + String(denominator / divisor);
        }
        const id = slug.replace(/-/g,'_') + '_l' + String(level).padStart(2,'0') + '_' + p + '_' + v;
        const demand = Math.min(4, Math.ceil(level/3)) as 1|2|3|4;
        return {
          microTopicId: topic.id, grade: topic.grade, pathway: topic.pathway, strand: topic.strand,
          parentTopic: topic.parentTopic, microTopicTitle: topic.title, officialTopicId: topic.officialTopicId,
          officialSyllabusRef: topic.officialSyllabusRef, publicationStatus: 'unpublished_draft',
          sourceProvenance: 'ai_generated', requiresHumanReview: true, difficultyLevel: level,
          studentFacingDifficulty: band,
          difficultyCalibrationNote: 'Provisional level ' + level + ' of ten. Curriculum reviewers must confirm the intended difficulty and evidence purpose.',
          questionId: 'draft_' + id, variantFamilyId: 'vf_' + slug.replace(/-/g,'_') + '_skill_' + v,
          purpose, studentHintPolicy: purpose === 'independent_check' || purpose === 'retention_check'
            ? 'Unassisted. No hints before submission.' : 'Hints may guide the learner to the relevant relationship.',
          format: useFraction ? 'fraction_input' : 'numeric_input', prompt: useFraction ? result.prompt.replace('Give a decimal.', 'Give a fraction in simplest form.') : result.prompt, options: [], answer, workedSolution: result.solution,
          hintLadder: {
            L0: 'Identify the quantities and what the question asks you to find.',
            L1: methodHints[topic.id],
            L2: 'Write the relationship using the given values before calculating.',
            L3: 'Check whether your result satisfies the original relationship and has the requested units.',
          },
          evaluator: { type: useFraction ? 'deterministic_fraction' : 'deterministic_numeric', canonicalAnswer: answer, acceptedEquivalentAnswers: [] },
          misconceptionTags: ['incorrect_relationship'], representation: topic.parentTopic,
          difficulty: { numberComplexity: demand, steps: demand, abstraction: demand, representation: 2,
            contextFamiliarity: 2, reasoningDemand: demand, languageLoad: 2, scaffolding: 5-demand, transferDemand: demand },
          curriculumReviewStatus: 'pending', mathematicsReviewStatus: 'pending', hintLeakReviewStatus: 'pending',
        };
      }));
      const batch = { schemaVersion: 'question-authoring-draft-v1', batchId: slug + '_l' + level,
        status: 'draft_requires_curriculum_and_math_review', createdAt: '2026-12-29',
        target: { microTopicId: topic.id, internalDifficultyLevel: level, studentFacingDifficulty: band,
          questionsPerPurpose: 4, totalQuestions: 16,
          purposeCounts: Object.fromEntries(P6_QUESTION_PURPOSES.map((purpose) => [purpose,4])) },
        researchBasis: { official: topic.officialSyllabusRef, researchUse: 'Original draft mapped to the official topic catalogue. Independent review required.' },
        subtopicCoverage: topic.learningFocus.map((focus) => ({ outcome: focus })),
        questions };
      writeFileSync(join(dir, 'level-' + String(level).padStart(2,'0') + '.json'), JSON.stringify(batch,null,2) + '\n', {flag: 'wx'});
    }
  }
}
console.log(JSON.stringify({ mode: write ? 'write' : 'dry_run', topics: topics.length, batches: topics.length*10, questions: topics.length*160 },null,2));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  draftRemainingP6Topics(process.argv.includes('--write'));
}
