// Maps the pilot's 23 P6 micro-topics to master curriculum objectives.
// Pilot ids are the canonical catalogue ids (sg-math-<key>) used by the pilot
// review catalog. Objective ids are the MEDHORA objective codes.
// One pilot topic maps to one primary objective. Where a pilot topic spans
// several syllabus items, the primary item is chosen and noted in REPORT.md.

import { CurriculumError } from './errors';

export const EXPECTED_PILOT_TOPIC_COUNT = 23;

export const PILOT_TOPIC_OBJECTIVE_CODES: Readonly<Record<string, string>> = {
  // P6 Standard (14)
  'sg-math-p6-fraction-divide': 'P6-NA-FRAC-1-01',
  'sg-math-p6-percentage-reverse': 'P6-NA-PERC-1-01',
  'sg-math-p6-percentage-change': 'P6-NA-PERC-1-02',
  'sg-math-p6-ratio-basics': 'P6-NA-RATIO-1-01',
  'sg-math-p6-ratio-sharing': 'P6-NA-RATIO-1-03',
  'sg-math-p6-ratio-relations': 'P6-NA-RATIO-1-05',
  'sg-math-p6-algebra-unknown': 'P6-NA-ALG-1-01',
  'sg-math-p6-algebra-simplify': 'P6-NA-ALG-1-03',
  'sg-math-p6-algebra-equations': 'P6-NA-ALG-1-05',
  'sg-math-p6-circle': 'P6-MG-AREA-1-01',
  'sg-math-p6-composite-circle': 'P6-MG-AREA-1-03',
  'sg-math-p6-volume-unknown': 'P6-MG-AREA-2-01',
  'sg-math-p6-composite-angles': 'P6-MG-GEOM-1-01',
  'sg-math-p6-average': 'P6-ST-DATA-1-02',
  // P6 Foundation (9)
  'sg-math-p6f-frac-div': 'P6F-NA-FRAC-1-01',
  'sg-math-p6f-frac-divide': 'P6F-NA-FRAC-2-01',
  'sg-math-p6f-decimal': 'P6F-NA-DEC-1-01',
  'sg-math-p6f-percent': 'P6F-NA-PERC-1-01',
  'sg-math-p6f-triangle-area': 'P6F-MG-AREA-1-02',
  'sg-math-p6f-volume': 'P6F-MG-AREA-2-01',
  'sg-math-p6f-triangle-geometry': 'P6F-MG-GEOM-1-01',
  'sg-math-p6f-pie': 'P6F-ST-DATA-1-01',
  'sg-math-p6f-average': 'P6F-ST-DATA-2-02',
};

export const PILOT_TOPIC_IDS: readonly string[] = Object.keys(PILOT_TOPIC_OBJECTIVE_CODES);

export function isPilotTopic(pilotTopicId: string): boolean {
  return Object.hasOwn(PILOT_TOPIC_OBJECTIVE_CODES, pilotTopicId);
}

/** Return the objective id for one pilot topic, or fail closed for an unknown topic. */
export function mapLegacyTopic(pilotTopicId: string): string {
  if (!isPilotTopic(pilotTopicId)) {
    throw new CurriculumError('unknown_topic', 404, `Unknown pilot topic: ${pilotTopicId}`);
  }
  const objectiveId = PILOT_TOPIC_OBJECTIVE_CODES[pilotTopicId];
  if (!objectiveId) {
    throw new CurriculumError('unknown_topic', 404, `Unknown pilot topic: ${pilotTopicId}`);
  }
  return objectiveId;
}
