// Build a secret-free deployment record that maps the deployed Worker version to a commit.
import { readFileSync, writeFileSync } from 'node:fs';

interface Deployment {
  id: string; created_on: string; annotations?: Record<string, string>;
  versions?: Array<{ version_id: string; percentage: number }>;
}

const commit = process.env.DEPLOYMENT_COMMIT?.trim() ?? '';
const approvalReference = process.env.APPROVAL_REFERENCE?.trim() ?? '';
if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('DEPLOYMENT_COMMIT must be a full 40-character commit SHA.');
if (!approvalReference || approvalReference.length > 200) throw new Error('APPROVAL_REFERENCE is required.');

const deployments = JSON.parse(readFileSync('deployment-list.json', 'utf8')) as Deployment[];
const latest = [...deployments].sort((a, b) => a.created_on.localeCompare(b.created_on)).at(-1);
if (!latest) throw new Error('No Worker deployment was found.');
const versionId = latest.versions?.[0]?.version_id ?? null;
const message = latest.annotations?.['workers/message'] ?? '';
const tag = latest.annotations?.['workers/tag'] ?? '';
if (versionId && !message.includes(commit) && tag !== `commit-${commit}`) {
  throw new Error('Latest Worker deployment is not annotated with the expected commit.');
}

const record = {
  commit,
  approval_reference: approvalReference,
  worker_name: 'adaptive-p6-pilot',
  worker_version_id: versionId,
  deployment_id: latest.id,
  deployed_at: latest.created_on,
  deployment_message: message || null,
  deployment_tag: tag || null,
  workflow_run_url: `${process.env.GITHUB_SERVER_URL ?? 'https://github.com'}/${process.env.GITHUB_REPOSITORY ?? ''}/actions/runs/${process.env.GITHUB_RUN_ID ?? ''}`,
  recorded_at: new Date().toISOString(),
};

writeFileSync('cloudflare-deployment-record.json', JSON.stringify(record, null, 2) + '\n');
const summary = [
  '### Cloudflare production deployment record',
  '',
  `- Commit: \`${record.commit}\``,
  `- Worker version: \`${record.worker_version_id ?? 'unknown'}\``,
  `- Deployment: \`${record.deployment_id}\` at ${record.deployed_at}`,
  `- Approval reference: ${record.approval_reference}`,
  `- Run: ${record.workflow_run_url}`,
  '',
].join('\n');
writeFileSync('cloudflare-deployment-summary.md', summary);
console.log(JSON.stringify(record, null, 2));
