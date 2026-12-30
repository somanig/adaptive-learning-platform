// Controlled Phase 2 steps: non-production restore drill, then migration 0003.
// Reports aggregate counts and schema metadata only. Never prints learner or review rows.
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

const liveDb = 'adaptive-p6-pilot';
const config = 'wrangler.local.jsonc';
const drillConfig = 'wrangler.drill.jsonc';
const exportFile = 'd1-export.sql';

function wrangler(args: string[], extraEnv: Record<string, string> = {}): string {
  try {
    return execFileSync('bunx', ['wrangler', ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ...extraEnv },
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (error) {
    const e = error as { stderr?: string; stdout?: string };
    process.stderr.write(e.stderr ?? '');
    process.stderr.write(e.stdout ?? '');
    throw new Error(`Read-only or controlled step failed: wrangler ${args.join(' ')}`);
  }
}

function queryRows<T>(database: string, cfg: string, sql: string): T[] {
  const output = wrangler(['d1', 'execute', database, '--remote', '--json', '--command', sql, '--config', cfg]);
  const start = output.indexOf('[');
  const payload = JSON.parse(output.slice(start)) as Array<{ results?: T[] }>;
  return payload[0]?.results ?? [];
}

const aggregateSql = `SELECT
  (SELECT COUNT(*) FROM topics) AS topics,
  (SELECT COUNT(*) FROM questions) AS questions,
  (SELECT COUNT(*) FROM reviews) AS reviews,
  (SELECT COUNT(*) FROM review_events) AS review_events,
  (SELECT COUNT(*) FROM users) AS users,
  (SELECT COUNT(*) FROM attempts) AS attempts,
  (SELECT COUNT(*) FROM progress) AS progress,
  (SELECT COUNT(*) FROM enrollment_requests) AS enrollment_requests,
  (SELECT COUNT(*) FROM enrollment_events) AS enrollment_events,
  (SELECT COUNT(*) FROM account_profiles) AS account_profiles,
  (SELECT COUNT(*) FROM bootstrap_admin) AS bootstrap_admin`;

const reviewFingerprintSql = `SELECT COUNT(*) AS review_rows,
  COALESCE(SUM(LENGTH(question_id)+LENGTH(dimension)+LENGTH(digest)+LENGTH(uid)+LENGTH(decision)+LENGTH(note)+LENGTH(updated_at)),0) AS review_text_total
  FROM reviews`;

const topicAggregateSql = `SELECT COUNT(*) AS topic_count,
  COALESCE(SUM(CASE WHEN release_digest = digest AND published_by IS NOT NULL THEN 1 ELSE 0 END),0) AS released_topic_count,
  COALESCE(SUM(question_count),0) AS declared_question_count FROM topics`;

function numberKeys(record: Record<string, unknown>): Record<string, number> {
  return Object.fromEntries(Object.entries(record).map(([key, value]) => [key, Number(value)]));
}

const evidence: Record<string, unknown> = { started_at: new Date().toISOString() };

// ---------- 1. Restore point and non-production restore drill ----------
const timeTravelBefore = JSON.parse(wrangler(['d1', 'time-travel', 'info', liveDb, '--json', '--config', config])) as { bookmark?: string };
if (!timeTravelBefore.bookmark) throw new Error('Time Travel did not return a restore point bookmark. Stop.');
evidence.restore_point = { time_travel_available: true, captured_at: new Date().toISOString() };

const liveBaseline = numberKeys(queryRows<Record<string, unknown>>(liveDb, config, aggregateSql)[0]);
evidence.live_baseline_aggregates = liveBaseline;

let drillName = '';
try {
  const created = wrangler(['d1', 'create', `adaptive-p6-pilot-restore-drill-${Date.now()}`, '--location', 'apac']);
  const uuid = created.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0];
  drillName = created.match(/adaptive-p6-pilot-restore-drill-\d+/)?.[0] ?? '';
  if (!uuid || !drillName) throw new Error('Could not read the new drill database name and ID from Wrangler output.');
  evidence.restore_drill_database = { created: true, id: uuid };
  const local = JSON.parse(readFileSync(config, 'utf8'));
  local.d1_databases[0].database_name = drillName;
  local.d1_databases[0].database_id = uuid;
  writeFileSync(drillConfig, JSON.stringify(local, null, 2) + '\n');

  wrangler(['d1', 'export', liveDb, '--remote', '--output=' + exportFile, '--config', config, '--skip-confirmation']);
  wrangler(['d1', 'execute', drillName, '--remote', '--file=' + exportFile, '--config', drillConfig, '--yes']);

  const drillAggregates = numberKeys(queryRows<Record<string, unknown>>(drillName, drillConfig, aggregateSql)[0]);
  evidence.restore_drill_aggregates = drillAggregates;
  const mismatches = Object.keys(liveBaseline).filter((key) => liveBaseline[key] !== drillAggregates[key]);
  if (mismatches.length) throw new Error('Restore drill aggregate mismatch in: ' + mismatches.join(', '));
  evidence.restore_drill = { verified: true, counts_match: true };
} finally {
  try { rmSync(exportFile, { force: true }); } catch { /* ignore */ }
  if (drillName) {
    try {
      wrangler(['d1', 'delete', drillName, '--skip-confirmation', '--config', drillConfig]);
      evidence.restore_drill_cleanup = { deleted: true };
    } catch (error) {
      evidence.restore_drill_cleanup = { deleted: false, database_name: drillName, error: (error as Error).message };
    }
  }
  rmSync(drillConfig, { force: true });
}

// ---------- 2. Controlled migration 0003 ----------
const migrationListBefore = wrangler(['d1', 'migrations', 'list', liveDb, '--remote', '--config', config]);
const pendingBefore = [...new Set(migrationListBefore.match(/\d{4}_[A-Za-z0-9_.-]+\.sql/g) ?? [])].sort();
evidence.migrations_before = { unapplied: pendingBefore };
if (pendingBefore.length !== 1 || pendingBefore[0] !== '0003_independent_reviewers.sql') {
  throw new Error('Unexpected pending migration set. Stop. Pending: ' + pendingBefore.join(', '));
}

const beforeFingerprint = numberKeys(queryRows<Record<string, unknown>>(liveDb, config, reviewFingerprintSql)[0]);
const beforeTopics = numberKeys(queryRows<Record<string, unknown>>(liveDb, config, topicAggregateSql)[0]);
const beforeColumns = queryRows<{ name: string; pk: number }>(liveDb, config, 'PRAGMA table_info(reviews)')
  .filter((column) => Number(column.pk) > 0).sort((a, b) => Number(a.pk) - Number(b.pk)).map((column) => column.name);
evidence.migration_before = { review_fingerprint: beforeFingerprint, reviews_primary_key: beforeColumns, topic_aggregate: beforeTopics };

const timeTravelMigration = JSON.parse(wrangler(['d1', 'time-travel', 'info', liveDb, '--json', '--config', config])) as { bookmark?: string };
if (!timeTravelMigration.bookmark) throw new Error('No restore point before migration. Stop.');
wrangler(['d1', 'migrations', 'apply', liveDb, '--remote', '--config', config, '--force']);

const afterFingerprint = numberKeys(queryRows<Record<string, unknown>>(liveDb, config, reviewFingerprintSql)[0]);
const afterTopics = numberKeys(queryRows<Record<string, unknown>>(liveDb, config, topicAggregateSql)[0]);
const afterColumns = queryRows<{ name: string; pk: number }>(liveDb, config, 'PRAGMA table_info(reviews)')
  .filter((column) => Number(column.pk) > 0).sort((a, b) => Number(a.pk) - Number(b.pk)).map((column) => column.name);
const triggers = queryRows<{ name: string }>(liveDb, config,
  "SELECT name FROM sqlite_master WHERE type='trigger' AND tbl_name='reviews' ORDER BY name").map((row) => row.name);
const appliedAfter = queryRows<{ name: string }>(liveDb, config, 'SELECT name FROM d1_migrations ORDER BY id').map((row) => row.name);
const pendingAfter = wrangler(['d1', 'migrations', 'list', liveDb, '--remote', '--config', config]);
const unappliedAfter = [...new Set(pendingAfter.match(/\d{4}_[A-Za-z0-9_.-]+\.sql/g) ?? [])].sort();

const expectedPk = ['question_id', 'dimension', 'uid'];
const checks = {
  review_rows_preserved: beforeFingerprint.review_rows === afterFingerprint.review_rows &&
    beforeFingerprint.review_text_total === afterFingerprint.review_text_total,
  reviews_primary_key_updated: JSON.stringify(afterColumns) === JSON.stringify(expectedPk),
  topic_aggregate_unchanged: JSON.stringify(beforeTopics) === JSON.stringify(afterTopics),
  migration_recorded: appliedAfter.includes('0003_independent_reviewers.sql'),
  no_pending_migrations: unappliedAfter.length === 0,
  audit_triggers_present: ['review_delete_withdraw', 'review_insert_audit', 'review_insert_withdraw', 'review_update_audit', 'review_update_withdraw']
    .every((name) => triggers.includes(name)),
};
evidence.migration_after = {
  review_fingerprint: afterFingerprint,
  reviews_primary_key: afterColumns,
  topic_aggregate: afterTopics,
  triggers,
  applied_migrations: appliedAfter,
  unapplied_migrations: unappliedAfter,
  checks,
};
evidence.finished_at = new Date().toISOString();
writeFileSync('phase2-evidence.json', JSON.stringify(evidence, null, 2) + '\n');
console.log(JSON.stringify(evidence, null, 2));
if (Object.values(checks).some((value) => !value)) {
  throw new Error('Migration verification failed: ' + JSON.stringify(checks));
}
