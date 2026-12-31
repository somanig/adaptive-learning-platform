import type {
  SqlClient,
  SqlExecuteResult,
  SqlQueryResult,
  SqlRow,
  SqlValue,
} from '../../sqlClient';

export interface SqlCall {
  kind: 'query' | 'execute';
  sql: string;
  params: readonly SqlValue[];
}

type QueryResponder = (params: readonly SqlValue[]) => SqlQueryResult;
type ExecuteResponder = (params: readonly SqlValue[]) => SqlExecuteResult;

interface QueryHandler {
  pattern: RegExp;
  respond: QueryResponder;
}

interface ExecuteHandler {
  pattern: RegExp;
  respond: ExecuteResponder;
}

export function queryRows(...rows: SqlRow[]): SqlQueryResult {
  return { rows, rowsAffected: 0 };
}

export function executeCount(rowsAffected: number): SqlExecuteResult {
  return { rowsAffected };
}

// Fake SQL client for adapter tests. It records every SQL text and parameter list.
// Each test registers handlers for the exact statements it expects.
export class FakeSqlClient implements SqlClient {
  public readonly calls: SqlCall[] = [];
  private readonly queryHandlers: QueryHandler[] = [];
  private readonly executeHandlers: ExecuteHandler[] = [];

  public onQuery(pattern: RegExp, respond: QueryResponder): this {
    this.queryHandlers.push({ pattern, respond });
    return this;
  }

  public onExecute(pattern: RegExp, respond: ExecuteResponder): this {
    this.executeHandlers.push({ pattern, respond });
    return this;
  }

  public async query(sql: string, params: readonly SqlValue[] = []): Promise<SqlQueryResult> {
    this.calls.push({ kind: 'query', sql, params: [...params] });
    const handler = this.queryHandlers.find((candidate) => candidate.pattern.test(sql));
    if (!handler) throw new Error(`Unhandled query in fake SQL client: ${sql}`);
    return handler.respond(params);
  }

  public async execute(sql: string, params: readonly SqlValue[] = []): Promise<SqlExecuteResult> {
    this.calls.push({ kind: 'execute', sql, params: [...params] });
    const handler = this.executeHandlers.find((candidate) => candidate.pattern.test(sql));
    if (!handler) throw new Error(`Unhandled execute in fake SQL client: ${sql}`);
    return handler.respond(params);
  }
}
