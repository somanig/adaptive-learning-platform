import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRollbackPlan, parseArgs } from '../rollback-cloudflare-worker';
import { dumpDatabase } from '../../medhora/scripts/backup-database.mjs';
import { isLocalTarget, looksLikeLiveDatabase } from '../../medhora/scripts/restore-database.mjs';

test('rollback script argument handling uses made-up values and dry run by default', () => {
  const defaults = parseArgs([]);
  assert.equal(defaults.execute, false);
  assert.equal(defaults.config, 'wrangler.local.jsonc');
  assert.equal(defaults.workerName, 'adaptive-p6-pilot');

  const parsed = parseArgs([
    '--config', 'made-up.jsonc',
    '--deployments', 'made-up-deployments.json',
    '--worker-name', 'made-up-worker',
  ]);
  assert.equal(parsed.config, 'made-up.jsonc');
  assert.equal(parsed.deployments, 'made-up-deployments.json');
  assert.equal(parsed.workerName, 'made-up-worker');
  assert.equal(parsed.execute, false);
  assert.equal(parseArgs(['--execute']).execute, true);
  assert.throws(() => parseArgs(['--config']), /Missing value/);
  assert.throws(() => parseArgs(['--made-up-flag']), /Unknown argument/);
});

test('rollback plan selects the previous made-up version and needs an approval reference', () => {
  const deployments = [
    {
      id: 'dep-2', created_on: '2027-01-02T00:00:00Z',
      annotations: { 'workers/tag': 'commit-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' },
      versions: [{ version_id: 'ver-new', percentage: 100 }],
    },
    {
      id: 'dep-1', created_on: '2027-01-01T00:00:00Z',
      annotations: { 'workers/tag': 'commit-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' },
      versions: [{ version_id: 'ver-old', percentage: 100 }],
    },
  ];
  const plan = buildRollbackPlan(deployments, {
    workerName: 'made-up-worker',
    config: 'made-up.jsonc',
    approvalReference: 'made-up-approval',
  });
  assert.equal(plan.dry_run, true);
  assert.equal(plan.current.versionId, 'ver-new');
  assert.equal(plan.target.versionId, 'ver-old');
  assert.deepEqual(plan.command.slice(0, 4), ['bunx', 'wrangler', 'rollback', 'ver-old']);
  assert.throws(
    () => buildRollbackPlan(deployments, { workerName: 'made-up-worker', config: 'made-up.jsonc', approvalReference: ' ' }),
    /ROLLBACK_APPROVAL_REFERENCE is required/,
  );
});

test('restore and backup argument guards use made-up targets and refuse live-looking URLs', async () => {
  const liveLooking = 'libsql://adaptive-p6-pilot-made-up.aws-ap-southeast-1.turso.io';
  assert.equal(looksLikeLiveDatabase(liveLooking), true);
  assert.equal(looksLikeLiveDatabase('file:/tmp/made-up-local.db'), false);
  assert.equal(isLocalTarget('file:/tmp/made-up-local.db'), true);
  assert.equal(isLocalTarget(liveLooking), false);

  await assert.rejects(
    () => dumpDatabase({ url: 'file:/tmp/made-up.db' }),
    /output folder is required/,
  );
  await assert.rejects(
    () => dumpDatabase({ outDir: '/tmp/made-up-out' }),
    /TURSO_DATABASE_URL is not set/,
  );
});
