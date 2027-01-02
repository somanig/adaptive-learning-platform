#!/usr/bin/env node
// Claim check for a task id.
//
// Open PRs and live branches are not enough: a merged pull request deletes its
// branch, so a task that is already finished looks free. That is how TASK-105
// was built twice (PR #400 merged, then PR #407 built it again). This script
// also searches merged and closed pull requests, and it fails closed: if a task
// appears anywhere, the answer is not "free".
//
// Usage:
//   node scripts/taskClaimCheck.mjs --task TASK-078 [--kan KAN-46] [--limit 300]
//
// Exit codes: 0 free, 1 claimed or already merged, 2 usage or lookup error.

import { execFileSync } from 'node:child_process';

function parseArgs(argv) {
  const args = { task: null, kan: null, limit: 300, repo: null };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (flag === '--task') { args.task = value; index += 1; }
    else if (flag === '--kan') { args.kan = value; index += 1; }
    else if (flag === '--limit') { args.limit = Number(value); index += 1; }
    else if (flag === '--repo') { args.repo = value; index += 1; }
    else if (flag === '--help' || flag === '-h') { args.help = true; }
    else throw new Error(`Unknown argument: ${flag}`);
  }
  return args;
}

function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function listBranches(repo) {
  const path = repo
    ? `repos/${repo}/branches?per_page=100`
    : 'repos/{owner}/{repo}/branches?per_page=100';
  const parsed = JSON.parse(gh(['api', path]));
  if (!Array.isArray(parsed)) throw new Error('Unexpected branch listing from GitHub.');
  return parsed.map((entry) => entry.name);
}

function listPullRequests(state, limit, repo) {
  const fields = 'number,title,headRefName,state,mergedAt,url';
  const raw = gh([
    'pr', 'list',
    '--state', state,
    '--limit', String(limit),
    '--json', fields,
    ...(repo ? ['--repo', repo] : []),
  ]);
  return JSON.parse(raw);
}

function matches(text, needles) {
  if (typeof text !== 'string') return false;
  const lower = text.toLowerCase();
  return needles.some((needle) => lower.includes(needle));
}

function branchMatches(branch, needles) {
  return matches(branch, needles);
}

function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  if (args.help || !args.task) {
    console.error('Usage: node scripts/taskClaimCheck.mjs --task TASK-078 [--kan KAN-46] [--limit 300] [--repo owner/name]');
    return args.help ? 0 : 2;
  }

  const needles = [args.task.toLowerCase()];
  if (args.kan) needles.push(args.kan.toLowerCase());

  const findings = [];
  let open;
  let closed;
  let branches;
  try {
    open = listPullRequests('open', args.limit, args.repo);
    closed = listPullRequests('merged', args.limit, args.repo);
    branches = listBranches(args.repo);
  } catch (error) {
    console.error(`Lookup failed: ${error.message}`);
    return 2;
  }

  for (const pr of open) {
    if (matches(pr.title, needles) || branchMatches(pr.headRefName, needles)) {
      findings.push({ kind: 'open pull request', detail: `#${pr.number} ${pr.headRefName} — ${pr.title}`, url: pr.url });
    }
  }
  for (const pr of closed) {
    if (matches(pr.title, needles) || branchMatches(pr.headRefName, needles)) {
      findings.push({
        kind: pr.mergedAt ? 'already merged' : 'closed pull request',
        detail: `#${pr.number} ${pr.headRefName} — ${pr.title}${pr.mergedAt ? ` (merged ${pr.mergedAt})` : ''}`,
        url: pr.url,
      });
    }
  }
  for (const branch of branches) {
    if (branchMatches(branch, needles)) findings.push({ kind: 'branch on origin', detail: branch });
  }

  const merged = findings.filter((finding) => finding.kind === 'already merged');
  const openHits = findings.filter((finding) => finding.kind === 'open pull request');
  const branchHits = findings.filter((finding) => finding.kind === 'branch on origin');

  console.log(`${args.task}${args.kan ? ` (${args.kan})` : ''}`);
  for (const finding of findings) {
    console.log(`  [${finding.kind}] ${finding.detail}${finding.url ? `\n      ${finding.url}` : ''}`);
  }

  if (merged.length > 0) {
    console.log('\nVERDICT: already merged. Do not build it again.');
    return 1;
  }
  if (openHits.length > 0 || branchHits.length > 0) {
    console.log('\nVERDICT: claimed. Another room holds this task.');
    return 1;
  }
  console.log('\nVERDICT: free. No pull request, merged or open, and no branch mentions it.');
  return 0;
}

process.exit(main());
