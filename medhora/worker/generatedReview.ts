import type { Client } from '@libsql/client/web';

export type ContentDatabase = Pick<Client, 'execute'>;

export const REVIEW_SAMPLE_DEFAULT_LIMIT = 10;
export const REVIEW_SAMPLE_MAX_LIMIT = 50;

// The reviewer list is a log of generated questions, never a learner record.
// It has no child id, name, answer text or attempt data.
export interface GeneratedReviewItem {
  itemId: string;
  objectiveId: string;
  templateId: string;
  templateVersion: string;
  parameters: Record<string, string | number | boolean | null>;
  servedCount: number;
  flagged: boolean;
}

interface GeneratedRow {
  id: string;
  objective_id: string;
  generator_version: string;
  seed_params_json: string;
  flagged: number;
  served_count: number;
}

const SENSITIVE_PARAMETER_KEY = /(uid|user|learner|child|student|guardian|email|name|age)/i;
const MAX_PARAMETERS = 20;
const MAX_PARAMETER_TEXT = 200;

export function parseReviewLimit(raw: string | null): number | null {
  if (raw === null || raw === '') return REVIEW_SAMPLE_DEFAULT_LIMIT;
  if (!/^\d+$/.test(raw)) return null;
  const limit = Number(raw);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > REVIEW_SAMPLE_MAX_LIMIT) return null;
  return limit;
}

function cleanParameters(raw: string): Record<string, string | number | boolean | null> {
  let parsed: unknown;
  try { parsed = JSON.parse(raw); }
  catch { return {}; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const parameters: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(parsed as Record<string, unknown>).slice(0, MAX_PARAMETERS)) {
    if (!key || SENSITIVE_PARAMETER_KEY.test(key)) continue;
    if (typeof value === 'number' || typeof value === 'boolean' || value === null) {
      parameters[key] = value;
    } else if (typeof value === 'string') {
      parameters[key] = value.slice(0, MAX_PARAMETER_TEXT);
    }
  }
  return parameters;
}

function mapRow(row: GeneratedRow): GeneratedReviewItem {
  const parameters = cleanParameters(row.seed_params_json);
  const templateId = typeof parameters.templateId === 'string'
    ? parameters.templateId
    : row.generator_version;
  delete parameters.templateId;
  return {
    itemId: row.id,
    objectiveId: row.objective_id,
    templateId,
    templateVersion: row.generator_version,
    parameters,
    servedCount: Number(row.served_count),
    flagged: Number(row.flagged) === 1,
  };
}

async function listGenerated(
  db: ContentDatabase,
  where: string,
  limit: number,
): Promise<GeneratedReviewItem[]> {
  const result = await db.execute({
    sql: `SELECT id, objective_id, generator_version, seed_params_json, flagged, served_count
          FROM generated_items WHERE ${where}
          ORDER BY served_count DESC, id ASC LIMIT ?`,
    args: [limit],
  });
  return (result.rows as unknown as GeneratedRow[]).map(mapRow);
}

// Reports are the generated items the student report button marked for review.
export async function listReportedGeneratedItems(
  db: ContentDatabase,
  limit: number,
): Promise<GeneratedReviewItem[]> {
  return listGenerated(db, 'flagged = 1', limit);
}

// Samples are only items that were actually served at least once.
export async function listServedGeneratedItems(
  db: ContentDatabase,
  limit: number,
): Promise<GeneratedReviewItem[]> {
  return listGenerated(db, 'served_count > 0', limit);
}
