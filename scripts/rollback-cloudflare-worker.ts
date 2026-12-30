// Safe, dry-run-first rollback of the Cloudflare Worker to the previous version.
// This script never changes D1 data. Use --execute only with owner approval.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

export interface WorkerDeployment {
  id: string;
  created_on: string;
  annotations?: Record<string, string>;
  versions?: Array<{ version_id: string; percentage: number }>;
}

export interface RollbackVersion {
  deploymentId: string;
  versionId: string;
  createdAt: string;
  commit: string | null;
  message: string | null;
  tag: string | null;
}

export interface RollbackPlan {
  dry_run: boolean;
  worker_name: string;
  approval_reference: string;
  current: RollbackVersion;
  target: RollbackVersion;
  command: string[];
}

function commitOf(annotations: Record<string, string> | undefined, message: string | null): string | null {
  const tag = annotations?.['workers/tag'] ?? '';
  if (tag.startsWith('commit-') && /^[0-9a-f]{40}$/.test(tag.slice(7))) return tag.slice(7);
  const found = message?.match(/\b[0-9a-f]{40}\b/)?.[0];
  return found ?? null;
}

function versionOf(deployment: WorkerDeployment): RollbackVersion | null {
  const versionId = deployment.versions?.[0]?.version_id;
  if (!versionId) return null;
  const annotations = deployment.annotations;
  const message = annotations?.['workers/message'] ?? null;
  return {
    deploymentId: deployment.id,
    versionId,
    createdAt: deployment.created_on,
    commit: commitOf(annotations, message),
    message,
    tag: annotations?.['workers/tag'] ?? null,
  };
}

/** Select the previous distinct Worker version. Throws when no safe target exists. */
export function selectPreviousVersion(deployments: WorkerDeployment[]): { current: RollbackVersion; target: RollbackVersion } {
  const versions = deployments
    .map(versionOf)
    .filter((item): item is RollbackVersion => item !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (!versions.length) throw new Error('No Worker deployment versions were found.');
  const current = versions[0];
  const target = versions.slice(1).find((item) => item.versionId !== current.versionId);
  if (!target) throw new Error('No earlier distinct Worker version was found. Refusing to roll back.');
  return { current, target };
}

export function parseArgs(argv: string[]) {
  const args: { config: string; deployments?: string; workerName: string; execute: boolean } = {
    config: 'wrangler.local.jsonc',
    workerName: 'adaptive-p6-pilot',
    execute: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--execute') args.execute = true;
    else if (value === '--config' || value === '--deployments' || value === '--worker-name') {
      const next = argv[index + 1];
      if (!next) throw new Error(`Missing value for ${value}.`);
      if (value === '--config') args.config = next;
      else if (value === '--deployments') args.deployments = next;
      else args.workerName = next;
      index += 1;
    } else if (value !== '--help' && value !== '-h') throw new Error(`Unknown argument: ${value}`);
  }
  return args;
}

export function buildRollbackPlan(
  deployments: WorkerDeployment[],
  options: { workerName: string; config: string; approvalReference: string },
): RollbackPlan {
  if (!options.approvalReference.trim()) throw new Error('ROLLBACK_APPROVAL_REFERENCE is required.');
  if (!/^[A-Za-z0-9_.-]{1,64}$/.test(options.workerName)) throw new Error('Invalid Worker name.');
  const { current, target } = selectPreviousVersion(deployments);
  const message = `Rollback from ${current.versionId} to ${target.versionId}. Approval: ${options.approvalReference.trim()}`;
  return {
    dry_run: true,
    worker_name: options.workerName,
    approval_reference: options.approvalReference.trim(),
    current,
    target,
    command: ['bunx', 'wrangler', 'rollback', target.versionId, '--name', options.workerName,
      '--message', message, '--yes', '--config', options.config],
  };
}

function loadDeployments(args: ReturnType<typeof parseArgs>): WorkerDeployment[] {
  if (args.deployments) return JSON.parse(readFileSync(args.deployments, 'utf8')) as WorkerDeployment[];
  const result = spawnSync('bunx', ['wrangler', 'deployments', 'list', '--name', args.workerName, '--json', '--config', args.config],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (result.status !== 0) throw new Error('Could not read Worker deployments list.');
  return JSON.parse(result.stdout || '[]') as WorkerDeployment[];
}

export function runRollback(argv: string[], approvalReference: string | undefined) {
  const args = parseArgs(argv);
  if (!approvalReference?.trim()) throw new Error('ROLLBACK_APPROVAL_REFERENCE is required.');
  const plan = buildRollbackPlan(loadDeployments(args), {
    workerName: args.workerName, config: args.config, approvalReference,
  });
  if (!args.execute) return plan;
  const [command, ...rest] = plan.command;
  const result = spawnSync(command, rest, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (result.status !== 0) throw new Error(`Wrangler rollback failed: ${result.stderr?.trim() || 'unknown error'}`);
  return { ...plan, dry_run: false, executed: true };
}

if (process.argv[1] && process.argv[1].endsWith('rollback-cloudflare-worker.ts')) {
  try {
    console.log(JSON.stringify(runRollback(process.argv.slice(2), process.env.ROLLBACK_APPROVAL_REFERENCE), null, 2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Rollback failed.');
    process.exitCode = 1;
  }
}
