// Controlled live database maintenance: non-production restore drill, then the pending migrations in order.
// Reports aggregate counts, schema metadata and migration file checksums only. Never prints learner or review rows.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

const liveDb = 'adaptive-p6-pilot';
const config = 'wrangler.local.jsonc';
const drillConfig = 'wrangler.drill.jsonc';
const exportFile = 'd1-export.sql';
const migrationsDir = 'cloudflare/migrations';

// Exact ordered set allowed for this governed run. Any other pending set stops the run before changes.
const expectedPending = [
  '0004_guardian_children.sql',
  '0005_guardian_consent.sql',
  '0006_guardian_deletion.sql',
  '0010_question_signoffs.sql',
  '0011_release_audit.sql',
];

// These migrations must already be recorded live and must never be applied again.
const requiredPreviouslyApplied = [
  '0001_init.sql',
  '0002_enrollment.sql',
  '0003_independent_reviewers.sql',
];

const expectedNewTables = [
  'child_profiles',
  'consent_records',
  'deletion_audit',
  'deletion_requests',
  'guardian_children',
  'question_signoffs',
  'release_audit',
];

const expectedNewTriggers = [
  'child_profile_guardian_link',
  'question_content_review_pass',
  'signoff_insert_withdraw',
  'signoff_update_withdraw',
  'signoff_delete_withdraw',
];

const requiredReviewTriggers = [
  'review_delete_withdraw',
  'review_insert_audit',
  'review_insert_withdraw',
  'review_update_audit',
  'review_update_withdraw',
];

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

const tableListSql = `SELECT name FROM sqlite_master
  WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name <> 'd1_migrations' ORDER BY name`;

function numberKeys(record: Record<string, unknown>): Record<string, number> {
  return Object.fromEntries(Object.entries(record).map(([key, value]) => [key, Number(value)]));
}

function sha256File(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

const evidence: Record<string, unknown> = { started_at: new Date().toISOString() };

function saveEvidence(): void {
  writeFileSync('phase2-evidence.json', JSON.stringify(evidence, null, 2) + '\n');
}

// ---------- 1. Restore point and non-production restore drill ----------
const timeTravelBefore = JSON.parse(wrangler(['d1', 'time-travel', 'info', liveDb, '--json', '--config', config])) as { bookmark?: string };
if (!timeTravelBefore.bookmark) throw new Error('Time Travel did not return a restore point bookmark. Stop.');
evidence.restore_point = { time_travel_available: true, captured_at: new Date().toISOString() };

const liveBaseline = numberKeys(queryRows<Record<string, unknown>>(liveDb, config, aggregateSql)[0]);
const tablesBefore = queryRows<{ name: string }>(liveDb, config, tableListSql).map((row) => row.name);
evidence.live_baseline_aggregates = liveBaseline;
evidence.tables_before = tablesBefore;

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
  saveEvidence();
}
if ((evidence.restore_drill as { verified?: boolean } | undefined)?.verified !== true) {
  throw new Error('Restore drill did not verify. Stop.');
}

// ---------- 2. Pending set, previously applied rows and file checksums ----------
const migrationListBefore = wrangler(['d1', 'migrations', 'list', liveDb, '--remote', '--config', config]);
const pendingBefore = [...new Set(migrationListBefore.match(/\d{4}_[A-Za-z0-9_.-]+\.sql/g) ?? [])].sort();
const appliedBefore = queryRows<{ name: string }>(liveDb, config, 'SELECT name FROM d1_migrations ORDER BY id').map((row) => row.name);
evidence.migrations_before = { applied: appliedBefore, unapplied: pendingBefore };

for (const required of requiredPreviouslyApplied) {
  if (!appliedBefore.includes(required)) {
    throw new Error(`Expected migration is not recorded as already applied live: ${required}. Stop.`);
  }
}
const alreadyAppliedPending = expectedPending.filter((file) => appliedBefore.includes(file));
if (alreadyAppliedPending.length) {
  throw new Error('Pending migrations are already recorded as applied live: ' + alreadyAppliedPending.join(', ') + '. Stop.');
}
if (JSON.stringify(pendingBefore) !== JSON.stringify(expectedPending)) {
  throw new Error('Unexpected pending migration set. Stop. Pending: ' + (pendingBefore.join(', ') || '(none)'));
}

const migrationChecksums = Object.fromEntries(
  expectedPending.map((file) => [file, sha256File(`${migrationsDir}/${file}`)]),
);
evidence.migration_checksums = migrationChecksums;

const beforeFingerprint = numberKeys(queryRows<Record<string, unknown>>(liveDb, config, reviewFingerprintSql)[0]);
const beforeTopics = numberKeys(queryRows<Record<string, unknown>>(liveDb, config, topicAggregateSql)[0]);
evidence.migration_before = { review_fingerprint: beforeFingerprint, topic_aggregate: beforeTopics };

const timeTravelMigration = JSON.parse(wrangler(['d1', 'time-travel', 'info', liveDb, '--json', '--config', config])) as { bookmark?: string };
if (!timeTravelMigration.bookmark) throw new Error('No restore point before migration. Stop.');
evidence.migration_restore_point = { time_travel_available: true, captured_at: new Date().toISOString() };
saveEvidence();

// ---------- 3. Apply the ordered pending migrations once ----------
wrangler(['d1', 'migrations', 'apply', liveDb, '--remote', '--config', config, '--force']);

// ---------- 4. Verify schema, tables, triggers and row counts ----------
const appliedAfter = queryRows<{ name: string }>(liveDb, config, 'SELECT name FROM d1_migrations ORDER BY id').map((row) => row.name);
const pendingAfter = wrangler(['d1', 'migrations', 'list', liveDb, '--remote', '--config', config]);
const unappliedAfter = [...new Set(pendingAfter.match(/\d{4}_[A-Za-z0-9_.-]+\.sql/g) ?? [])].sort();
const afterAggregates = numberKeys(queryRows<Record<string, unknown>>(liveDb, config, aggregateSql)[0]);
const afterFingerprint = numberKeys(queryRows<Record<string, unknown>>(liveDb, config, reviewFingerprintSql)[0]);
const afterTopics = numberKeys(queryRows<Record<string, unknown>>(liveDb, config, topicAggregateSql)[0]);
const tablesAfter = queryRows<{ name: string }>(liveDb, config, tableListSql).map((row) => row.name);
const newTables = tablesAfter.filter((name) => !tablesBefore.includes(name));
const newTableCounts = Object.fromEntries(
  expectedNewTables.map((table) => [table, Number(queryRows<{ rows: number }>(liveDb, config, `SELECT COUNT(*) AS rows FROM ${table}`)[0]?.rows ?? -1)]),
);
const triggers = queryRows<{ name: string }>(liveDb, config, "SELECT name FROM sqlite_master WHERE type='trigger' ORDER BY name").map((row) => row.name);
const usersSql = queryRows<{ sql: string }>(liveDb, config, "SELECT sql FROM sqlite_master WHERE type='table' AND name='users'")[0]?.sql ?? '';
const questionColumns = queryRows<{ name: string }>(liveDb, config, 'PRAGMA table_info(questions)').map((row) => row.name);

const eachPendingAppliedOnce = expectedPending.every((file) => appliedAfter.filter((name) => name === file).length === 1) &&
  appliedAfter.length === appliedBefore.length + expectedPending.length;
const priorAppliedPreserved = appliedBefore.every((name) => appliedAfter.includes(name)) &&
  requiredPreviouslyApplied.every((name) => appliedAfter.includes(name));

const checks = {
  restore_point_available: Boolean((evidence.restore_point as { time_travel_available?: boolean }).time_travel_available),
  restore_drill_verified: (evidence.restore_drill as { verified?: boolean } | undefined)?.verified === true,
  pending_set_matches_expected: JSON.stringify(pendingBefore) === JSON.stringify(expectedPending),
  migration_checksums_recorded: expectedPending.every((file) => /^[0-9a-f]{64}$/.test(migrationChecksums[file] ?? '')),
  each_pending_migration_applied_once: eachPendingAppliedOnce,
  prior_applied_migrations_preserved: priorAppliedPreserved,
  no_pending_migrations: unappliedAfter.length === 0,
  existing_row_counts_unchanged: JSON.stringify(liveBaseline) === JSON.stringify(afterAggregates),
  review_rows_preserved: beforeFingerprint.review_rows === afterFingerprint.review_rows &&
    beforeFingerprint.review_text_total === afterFingerprint.review_text_total,
  topic_aggregate_unchanged: JSON.stringify(beforeTopics) === JSON.stringify(afterTopics),
  new_tables_created: expectedNewTables.every((table) => tablesAfter.includes(table)),
  new_tables_empty: expectedNewTables.every((table) => newTableCounts[table] === 0),
  guardian_role_schema_present: usersSql.includes("'guardian'") && questionColumns.includes('content_review_pass'),
  required_triggers_present: [...requiredReviewTriggers, ...expectedNewTriggers].every((name) => triggers.includes(name)),
};

evidence.migration_after = {
  applied_migrations: appliedAfter,
  unapplied_migrations: unappliedAfter,
  existing_row_counts: afterAggregates,
  review_fingerprint: afterFingerprint,
  topic_aggregate: afterTopics,
  tables_before: tablesBefore,
  tables_after: tablesAfter,
  new_tables: newTables,
  new_table_row_counts: newTableCounts,
  triggers,
  checks,
};
evidence.finished_at = new Date().toISOString();
saveEvidence();
console.log(JSON.stringify(evidence, null, 2));
if (Object.values(checks).some((value) => !value)) {
  throw new Error('Migration verification failed: ' + JSON.stringify(checks));
}
