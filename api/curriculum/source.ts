// Reads the MEDHORA master curriculum data (288 objectives) from medhora/data.
// The module only reads those files. It never edits them.

import { readFileSync } from 'node:fs';
import { CurriculumError } from './errors';

export const MEDHORA_CURRICULUM_FILES = [
  'curriculum-p1.json',
  'curriculum-p2.json',
  'curriculum-p3.json',
  'curriculum-p4.json',
  'curriculum-p5-standard.json',
  'curriculum-p5-foundation.json',
  'curriculum-p6.json',
] as const;

export const EXPECTED_OBJECTIVE_COUNT = 288;

export interface MedhoraObjectiveSource {
  subject: string;
  level: number;
  pathway: string;
  contentStrand: string;
  subStrand: string | null;
  topic: string;
  objectiveCode: string;
  objectiveText: string;
  notes: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireString(record: Record<string, unknown>, key: string, file: string): string {
  const value = record[key];
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new CurriculumError('invalid_source', 400, `Missing or invalid ${key} in ${file}`);
  }
  return value;
}

function optionalString(record: Record<string, unknown>, key: string, file: string): string | null {
  const value = record[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new CurriculumError('invalid_source', 400, `Invalid ${key} in ${file}`);
  }
  return value;
}

function requireLevel(record: Record<string, unknown>, file: string): number {
  const value = record.level;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new CurriculumError('invalid_source', 400, `Missing or invalid level in ${file}`);
  }
  return value;
}

function toSourceRow(raw: unknown, file: string): MedhoraObjectiveSource {
  if (!isRecord(raw)) {
    throw new CurriculumError('invalid_source', 400, `Expected an object in ${file}`);
  }
  return {
    subject: requireString(raw, 'subject', file),
    level: requireLevel(raw, file),
    pathway: requireString(raw, 'pathway', file),
    contentStrand: requireString(raw, 'content_strand', file),
    subStrand: optionalString(raw, 'sub_strand', file),
    topic: requireString(raw, 'topic', file),
    objectiveCode: requireString(raw, 'objective_code', file),
    objectiveText: requireString(raw, 'objective_text', file),
    notes: optionalString(raw, 'notes', file),
  };
}

function readPart(file: string): MedhoraObjectiveSource[] {
  const path = new URL(`../../medhora/data/${file}`, import.meta.url);
  const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(parsed)) {
    throw new CurriculumError('invalid_source', 400, `Expected an array in ${file}`);
  }
  return parsed.map((row) => toSourceRow(row, file));
}

/** Load all MEDHORA curriculum rows in the fixed part order used by the importer. */
export function loadMedhoraCurriculum(): MedhoraObjectiveSource[] {
  const rows: MedhoraObjectiveSource[] = [];
  for (const file of MEDHORA_CURRICULUM_FILES) {
    rows.push(...readPart(file));
  }
  return rows;
}
