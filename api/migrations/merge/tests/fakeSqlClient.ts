import type { SqlClient, SqlValue } from '../sqlClient';

// In-memory fake SQL client for the merge backfill tests. It answers only the
// tagged statements the merge module sends and records every write. No network.

type Row = Record<string, SqlValue>;

export const LEGACY_COLUMNS = [
  'id', 'uid', 'curriculum_id', 'question_json', 'difficulty', 'answer_text', 'outcome', 'created_at',
];
export const ATTEMPT_COLUMNS = [
  'id', 'session_id', 'learner_id', 'item_id', 'generated_item_id', 'response', 'correct',
  'time_ms', 'hints_used', 'misconception_code', 'at',
  'legacy_source', 'legacy_practice_attempt_id', 'legacy_question_json', 'legacy_difficulty',
  'legacy_curriculum_id',
];
export const SESSION_COLUMNS = [
  'id', 'learner_id', 'kind', 'objective_id', 'started_at', 'ended_at', 'legacy_source',
];
export const USER_COLUMNS = ['uid', 'role', 'enabled'];
export const LOG_COLUMNS = [
  'id', 'kind', 'mode', 'before_count', 'after_count', 'status', 'recorded_at',
];

export interface FakeSeed {
  schema?: Record<string, string[]>;
  legacyAttempts?: Row[];
  users?: Row[];
}

export function makeLegacyAttempt(id: string, uid: string, overrides: Row = {}): Row {
  return {
    id,
    uid,
    curriculum_id: 'obj-sample-1',
    question_json: '{"text":"sample question","answer":"sample answer"}',
    difficulty: 'easy',
    answer_text: 'sample answer',
    outcome: 'correct',
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

export class FakeSqlClient implements SqlClient {
  public schema: Record<string, string[]>;
  public practiceAttempts: Row[];
  public attempts: Row[] = [];
  public sessions: Row[] = [];
  public users: Row[];
  public mergeLog: Row[] = [];
  public writes: string[] = [];
  /** Test hook: pretend every legacy attempt insert hits a conflict. */
  public dropAttemptInserts = false;

  public constructor(seed: FakeSeed = {}) {
    this.schema = seed.schema ?? {
      practice_attempts: [...LEGACY_COLUMNS],
      attempts: [...ATTEMPT_COLUMNS],
      sessions: [...SESSION_COLUMNS],
      users: [...USER_COLUMNS],
      merge_run_log: [...LOG_COLUMNS],
    };
    this.practiceAttempts = (seed.legacyAttempts ?? []).map((row) => ({ ...row }));
    this.users = (seed.users ?? []).map((row) => ({ ...row }));
  }

  public async query<T>(sql: string, params: readonly SqlValue[] = []): Promise<T[]> {
    const result = this.dispatch(sql, params);
    return result.rows as unknown as T[];
  }

  public async run(sql: string, params: readonly SqlValue[] = []): Promise<number> {
    return this.dispatch(sql, params).changes;
  }

  private dispatch(sql: string, params: readonly SqlValue[]): { rows: Row[]; changes: number } {
    const match = /\/\* merge:(\w+) \*\//.exec(sql);
    if (!match) throw new Error(`Fake SQL client does not support SQL: ${sql}`);
    const tag = match[1];
    switch (tag) {
      case 'tableColumns': {
        const table = /PRAGMA table_info\((\w+)\)/.exec(sql)?.[1] ?? '';
        return { rows: (this.schema[table] ?? []).map((name) => ({ name })), changes: 0 };
      }
      case 'countLegacyAttempts':
        return { rows: [{ total: this.practiceAttempts.length }], changes: 0 };
      case 'countCopiedAttempts':
        return {
          rows: [{ total: this.attempts.filter((row) => row.legacy_practice_attempt_id != null).length }],
          changes: 0,
        };
      case 'listUncopiedAttempts': {
        const afterId = String(params[0] ?? '');
        const limit = Number(params[1] ?? 0);
        const copied = new Set(this.attempts.map((row) => String(row.id)));
        const rows = this.practiceAttempts
          .filter((row) => String(row.id) > afterId && !copied.has(String(row.id)))
          .sort((a, b) => String(a.id).localeCompare(String(b.id)))
          .slice(0, limit)
          .map((row) => ({ ...row }));
        return { rows, changes: 0 };
      }
      case 'runInsertLegacySession': {
        this.writes.push('insert:session');
        const [id, learnerId, objectiveId, startedAt, endedAt, legacySource] = params;
        if (this.sessions.some((row) => row.id === id)) return { rows: [], changes: 0 };
        this.sessions.push({
          id: id ?? null,
          learner_id: learnerId ?? null,
          kind: 'practice',
          objective_id: objectiveId ?? null,
          started_at: startedAt ?? null,
          ended_at: endedAt ?? null,
          legacy_source: legacySource ?? null,
        });
        return { rows: [], changes: 1 };
      }
      case 'runInsertLegacyAttempt': {
        this.writes.push('insert:attempt');
        if (this.dropAttemptInserts) return { rows: [], changes: 0 };
        const [
          id, sessionId, learnerId, generatedItemId, response, correct, at,
          legacySource, legacyId, legacyQuestionJson, legacyDifficulty, legacyCurriculumId,
        ] = params;
        if (this.attempts.some((row) => row.id === id)) return { rows: [], changes: 0 };
        this.attempts.push({
          id: id ?? null,
          session_id: sessionId ?? null,
          learner_id: learnerId ?? null,
          item_id: null,
          generated_item_id: generatedItemId ?? null,
          response: response ?? null,
          correct: correct ?? null,
          time_ms: 0,
          hints_used: 0,
          misconception_code: null,
          at: at ?? null,
          legacy_source: legacySource ?? null,
          legacy_practice_attempt_id: legacyId ?? null,
          legacy_question_json: legacyQuestionJson ?? null,
          legacy_difficulty: legacyDifficulty ?? null,
          legacy_curriculum_id: legacyCurriculumId ?? null,
        });
        return { rows: [], changes: 1 };
      }
      case 'roleCounts': {
        const counts = new Map<string, number>();
        for (const row of this.users) {
          const role = String(row.role ?? '');
          counts.set(role, (counts.get(role) ?? 0) + 1);
        }
        const rows = [...counts.entries()]
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([role, total]) => ({ role, total }));
        return { rows, changes: 0 };
      }
      case 'runRenameParentRole': {
        this.writes.push('update:users');
        const [newRole, oldRole] = params;
        let changed = 0;
        for (const row of this.users) {
          if (row.role === oldRole) {
            row.role = newRole ?? null;
            changed += 1;
          }
        }
        return { rows: [], changes: changed };
      }
      case 'runInsertMergeLog': {
        this.writes.push('insert:merge_run_log');
        const [id, kind, mode, beforeCount, afterCount, status, recordedAt] = params;
        if (this.mergeLog.some((row) => row.id === id)) return { rows: [], changes: 0 };
        this.mergeLog.push({
          id: id ?? null,
          kind: kind ?? null,
          mode: mode ?? null,
          before_count: beforeCount ?? null,
          after_count: afterCount ?? null,
          status: status ?? null,
          recorded_at: recordedAt ?? null,
        });
        return { rows: [], changes: 1 };
      }
      default:
        throw new Error(`Fake SQL client does not support tag: ${tag}`);
    }
  }
}
