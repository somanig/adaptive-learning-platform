// Idempotent loader: writes the master curriculum rows and the 23 pilot topic
// mappings through a CurriculumStore. Running it twice gives the same rows
// because every write is an upsert keyed by the table primary key.

import { CurriculumError } from './errors';
import {
  EXPECTED_PILOT_TOPIC_COUNT,
  isPilotTopic,
  PILOT_TOPIC_IDS,
  PILOT_TOPIC_OBJECTIVE_CODES,
} from './pilotTopicMap';
import type { CurriculumStore } from './ports';
import { buildCurriculumRows } from './rows';
import { EXPECTED_OBJECTIVE_COUNT, loadMedhoraCurriculum, type MedhoraObjectiveSource } from './source';

export interface CurriculumLoadReport {
  subjects: number;
  levels: number;
  strands: number;
  objectives: number;
  pilotTopics: number;
  mappedTopics: number;
}

export interface LoadCurriculumOptions {
  source?: readonly MedhoraObjectiveSource[];
  pilotTopicMap?: Readonly<Record<string, string>>;
}

/** Check that the map covers all 23 known pilot topics once and points at real objectives. */
export function validatePilotTopicMap(
  map: Readonly<Record<string, string>>,
  objectiveIds: ReadonlySet<string>,
): void {
  for (const [pilotTopicId, objectiveId] of Object.entries(map)) {
    if (!isPilotTopic(pilotTopicId)) {
      throw new CurriculumError('unknown_topic', 400, `Unknown pilot topic: ${pilotTopicId}`);
    }
    if (typeof objectiveId !== 'string' || !objectiveIds.has(objectiveId)) {
      throw new CurriculumError('unknown_objective', 400, `Pilot topic ${pilotTopicId} maps to unknown objective ${objectiveId}`);
    }
  }
  for (const pilotTopicId of PILOT_TOPIC_IDS) {
    if (!Object.hasOwn(map, pilotTopicId)) {
      throw new CurriculumError('missing_topic', 400, `Pilot topic is not mapped: ${pilotTopicId}`);
    }
  }
  if (Object.keys(map).length !== EXPECTED_PILOT_TOPIC_COUNT) {
    throw new CurriculumError('invalid_input', 400, `Expected ${EXPECTED_PILOT_TOPIC_COUNT} pilot topic mappings`);
  }
}

export async function loadCurriculum(
  store: CurriculumStore,
  options: LoadCurriculumOptions = {},
): Promise<CurriculumLoadReport> {
  const source = options.source ?? loadMedhoraCurriculum();
  if (source.length !== EXPECTED_OBJECTIVE_COUNT) {
    throw new CurriculumError(
      'invalid_source',
      400,
      `Expected ${EXPECTED_OBJECTIVE_COUNT} objectives, got ${source.length}`,
    );
  }
  const rows = buildCurriculumRows(source);
  const objectiveIds = new Set(rows.objectives.map((objective) => objective.id));
  const pilotTopicMap = options.pilotTopicMap ?? PILOT_TOPIC_OBJECTIVE_CODES;
  validatePilotTopicMap(pilotTopicMap, objectiveIds);

  await store.upsertSubject(rows.subject);
  for (const level of rows.levels) await store.upsertLevel(level);
  for (const strand of rows.strands) await store.upsertStrand(strand);
  for (const objective of rows.objectives) await store.upsertObjective(objective);
  for (const pilotTopicId of PILOT_TOPIC_IDS) {
    const objectiveId = pilotTopicMap[pilotTopicId];
    if (typeof objectiveId !== 'string') {
      throw new CurriculumError('missing_topic', 400, `Pilot topic is not mapped: ${pilotTopicId}`);
    }
    await store.upsertLegacyTopicMapping({ pilotTopicId, objectiveId });
  }

  return {
    subjects: 1,
    levels: rows.levels.length,
    strands: rows.strands.length,
    objectives: rows.objectives.length,
    pilotTopics: PILOT_TOPIC_IDS.length,
    mappedTopics: PILOT_TOPIC_IDS.length,
  };
}
