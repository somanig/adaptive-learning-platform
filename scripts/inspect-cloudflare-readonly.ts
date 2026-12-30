// Read-only Cloudflare Worker and D1 inspection.
// Records configuration, version, migration, schema-metadata and aggregate topic facts only.
// Never queries learner rows, attempts, progress or review decisions.
import { spawnSync } from 'node:child_process';

const database = 'adaptive-p6-pilot';
const config = 'wrangler.local.jsonc';

function runWrangler(args: string[]): string {
  const result = spawnSync('bunx', ['wrangler', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (result.status !== 0) {
    process.stderr.write(result.stderr ?? '');
    throw new Error(`Wrangler command failed (read-only inspection aborted): wrangler ${args.join(' ')}`);
  }
  return result.stdout ?? '';
}

function jsonCommand<T>(args: string[]): T {
  return JSON.parse(runWrangler([...args, '--json', '--config', config])) as T;
}

function queryRows<T>(sql: string): T[] {
  const payload = jsonCommand<Array<{ results?: T[] }> | { results?: T[] }>([
    'd1', 'execute', database, '--remote', '--command', sql,
  ]);
  if (Array.isArray(payload)) return payload[0]?.results ?? [];
  return payload.results ?? [];
}

interface D1Info {
  uuid: string; name: string; created_at: string; num_tables: number;
  running_in_region?: string; database_size?: number;
  read_replication?: { mode?: string };
  read_queries_24h?: number; write_queries_24h?: number;
  rows_read_24h?: number; rows_written_24h?: number;
}

interface Deployment {
  id: string; created_on: string; annotations?: Record<string, string>;
  versions?: Array<{ version_id: string; percentage: number }>;
}

let d1Info: D1Info;
try {
  d1Info = jsonCommand<D1Info>(['d1', 'info', database]);
} catch (error) {
  // Newer Wrangler prints a short human-readable header before the JSON body for some versions.
  const text = runWrangler(['d1', 'info', database, '--json', '--config', config]);
  const start = text.indexOf('{');
  if (start < 0) throw error;
  d1Info = JSON.parse(text.slice(start)) as D1Info;
}

const timeTravel = jsonCommand<{ bookmark?: string }>(['d1', 'time-travel', 'info', database]);
const deployments = jsonCommand<Deployment[]>(['deployments', 'list', '--name', database]);
const latestDeployment = [...deployments].sort((a, b) => a.created_on.localeCompare(b.created_on)).at(-1);
const migrationListOutput = runWrangler(['d1', 'migrations', 'list', database, '--remote', '--config', config]);
const unappliedMigrations = [...new Set(migrationListOutput.match(/\d{4}_[A-Za-z0-9_.-]+\.sql/g) ?? [])].sort();
const appliedMigrations = queryRows<{ name: string }>('SELECT name FROM d1_migrations ORDER BY id').map((row) => row.name);
const tables = queryRows<{ name: string }>(
  "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
).map((row) => row.name);
const topicAggregate = queryRows<{
  topic_count: number; released_topic_count: number; declared_question_count: number;
}>(`SELECT COUNT(*) AS topic_count,
  COALESCE(SUM(CASE WHEN release_digest = digest AND published_by IS NOT NULL THEN 1 ELSE 0 END), 0) AS released_topic_count,
  COALESCE(SUM(question_count), 0) AS declared_question_count
  FROM topics`)[0];

const schemaTableNames = queryRows<{ name: string }>(
  "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'd1_migrations' AND name <> '_cf_KV' ORDER BY name",
).map((row) => row.name);
const schemaMetadata = {
  tables: schemaTableNames.map((name) => ({
    name,
    sql: queryRows<{ sql: string }>(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = '${name.replaceAll("'", "''")}'`)[0]?.sql ?? null,
  })),
  foreign_keys: Object.fromEntries(
    schemaTableNames
      .map((name) => [name, queryRows<Record<string, unknown>>(`PRAGMA foreign_key_list("${name.replaceAll('"', '""')}")`)] as const)
      .filter(([, keys]) => keys.length > 0),
  ),
};

const summary = {
  inspection: 'read-only',
  generated_at: new Date().toISOString(),
  database: {
    name: d1Info.name,
    uuid: d1Info.uuid,
    created_at: d1Info.created_at,
    table_count: d1Info.num_tables,
    size_bytes: d1Info.database_size,
    region: d1Info.running_in_region,
    read_replication: d1Info.read_replication?.mode ?? 'unknown',
    metrics_24h: {
      read_queries: d1Info.read_queries_24h,
      write_queries: d1Info.write_queries_24h,
      rows_read: d1Info.rows_read_24h,
      rows_written: d1Info.rows_written_24h,
    },
  },
  time_travel: { available: typeof timeTravel.bookmark === 'string' && timeTravel.bookmark.length > 0 },
  worker: {
    latest_deployment_id: latestDeployment?.id ?? null,
    latest_version_id: latestDeployment?.versions?.[0]?.version_id ?? null,
    latest_deployed_at: latestDeployment?.created_on ?? null,
    latest_message: latestDeployment?.annotations?.['workers/message'] ?? null,
    latest_tag: latestDeployment?.annotations?.['workers/tag'] ?? null,
    deployment_count: deployments.length,
  },
  migrations: {
    applied: appliedMigrations,
    unapplied: unappliedMigrations,
  },
  tables,
  schema_metadata: schemaMetadata,
  topics: {
    topic_count: Number(topicAggregate?.topic_count ?? 0),
    released_topic_count: Number(topicAggregate?.released_topic_count ?? 0),
    declared_question_count: Number(topicAggregate?.declared_question_count ?? 0),
  },
};

console.log(JSON.stringify(summary, null, 2));
