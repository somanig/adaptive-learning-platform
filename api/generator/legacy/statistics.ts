import { makeQuestion } from './types';
import type { LegacyTemplate, RandomSource } from './types';

function average(random: RandomSource) {
  const count = random(3, 5);
  const values = Array.from({ length: count }, () => random(1, 20));
  const total = values.reduce((sum, value) => sum + value, 0);
  const result = total / count;
  return makeQuestion({
    text: `What is the average of ${values.join(', ')}?`,
    format: 'numeric',
    answer: Number.isInteger(result) ? String(result) : result.toFixed(2),
    steps: [`Add the numbers: ${values.join(' + ')} = ${total}.`, `Divide by ${count}: ${total} ÷ ${count} = ${result}.`],
    difficulty: 'medium',
    misconceptionTag: 'average_formula',
  });
}

function dataRepresentation(random: RandomSource, level: number, topic: string) {
  const types = [
    ...(topic.toLowerCase().includes('picture graph') ? ['picture graph'] : []),
    ...(topic.toLowerCase().includes('bar graph') ? ['bar graph'] : []),
    ...(topic.toLowerCase().includes('pie chart') ? ['pie chart'] : []),
    ...(topic.toLowerCase().includes('line graph') ? ['line graph'] : []),
    ...(topic.toLowerCase().includes('table') ? ['data table'] : []),
  ];
  if (types.length === 0) return null;
  const kind = types[random(0, types.length - 1)]!;
  const first = random(3, 12);
  const second = random(3, 12);
  const third = random(3, 12);
  const total = first + second + third;
  return makeQuestion({
    text: `A ${kind} shows the number of books read by three groups: Group A ${first}, Group B ${second}, and Group C ${third}. How many books were read altogether?`,
    format: 'numeric',
    answer: String(total),
    steps: [`Read the three values from the ${kind}: ${first}, ${second} and ${third}.`, `Add them: ${first} + ${second} + ${third} = ${total} books.`],
    difficulty: level >= 5 ? 'medium' : 'easy',
    misconceptionTag: 'read_data_representation',
  });
}

export const statisticsTemplates: readonly LegacyTemplate[] = [
  { id: 'average', strand: 'Statistics', topic: 'Average', generate: (_row, random) => average(random) },
  { id: 'data-representation', strand: 'Statistics', topic: 'Tables, Line Graphs and Pie Charts', generate: (row, random) => dataRepresentation(random, row.level, row.topic) },
];
