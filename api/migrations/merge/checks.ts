import {
  KNOWN_USER_ROLES,
  LEGACY_ATTEMPT_COLUMNS,
  LEGACY_ATTEMPT_TABLE,
  MERGED_ATTEMPT_MERGE_COLUMNS,
  MERGED_ATTEMPT_TABLE,
  RUN_LOG_COLUMNS,
  RUN_LOG_TABLE,
  SESSION_MERGE_COLUMNS,
  SESSION_TABLE,
  USERS_TABLE,
} from './constants';
import { MergeError } from './errors';
import type { SqlClient } from './sqlClient';

interface ColumnRow { name: string }

async function readTableColumns(client: SqlClient, table: string): Promise<string[]> {
  const rows = await client.query<ColumnRow>(
    `/* merge:tableColumns */ PRAGMA table_info(${table})`,
  );
  return rows.map((row) => String(row.name));
}

async function assertColumns(
  client: SqlClient,
  table: string,
  required: readonly string[],
): Promise<void> {
  const found = new Set(await readTableColumns(client, table));
  const missing = required.filter((column) => !found.has(column));
  if (missing.length > 0) {
    throw new MergeError(
      'missing_schema',
      `Table ${table} is missing column(s): ${missing.join(', ')}.`,
    );
  }
}

/** Fails closed when the old table, the merged tables or the merge columns are absent. */
export async function assertMergeSchema(client: SqlClient): Promise<void> {
  await assertColumns(client, LEGACY_ATTEMPT_TABLE, LEGACY_ATTEMPT_COLUMNS);
  await assertColumns(client, MERGED_ATTEMPT_TABLE, MERGED_ATTEMPT_MERGE_COLUMNS);
  await assertColumns(client, SESSION_TABLE, SESSION_MERGE_COLUMNS);
  await assertColumns(client, USERS_TABLE, ['uid', 'role']);
  await assertColumns(client, RUN_LOG_TABLE, RUN_LOG_COLUMNS);
}

/** Refuses any role value outside the known set. No mapping is invented for it. */
export function assertKnownRoles(roleCounts: Readonly<Record<string, number>>): void {
  const known = new Set<string>(KNOWN_USER_ROLES);
  const unknown = Object.keys(roleCounts).filter((role) => !known.has(role)).sort();
  if (unknown.length > 0) {
    throw new MergeError('unknown_role', `Unknown role(s) refused: ${unknown.join(', ')}.`);
  }
}

export function assertCountMatch(label: string, expected: number, actual: number): void {
  if (expected !== actual) {
    throw new MergeError(
      'count_mismatch',
      `${label} count mismatch: expected ${expected}, got ${actual}.`,
    );
  }
}
