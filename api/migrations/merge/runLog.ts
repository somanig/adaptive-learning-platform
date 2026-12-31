import type { MergeLogKind, MergeLogStatus } from './runLogTypes';
import type { SqlClient } from './sqlClient';

export interface MergeLogEntry {
  id: string;
  kind: MergeLogKind;
  mode: 'dry_run' | 'apply';
  beforeCount: number;
  afterCount: number;
  status: MergeLogStatus;
  recordedAt: string;
}

/** Writes one count record. Callers must only call this on an apply run. */
export async function writeMergeLog(client: SqlClient, entry: MergeLogEntry): Promise<void> {
  await client.run(
    `/* merge:runInsertMergeLog */ INSERT INTO merge_run_log
      (id, kind, mode, before_count, after_count, status, recorded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING`,
    [
      entry.id,
      entry.kind,
      entry.mode,
      entry.beforeCount,
      entry.afterCount,
      entry.status,
      entry.recordedAt,
    ],
  );
}
