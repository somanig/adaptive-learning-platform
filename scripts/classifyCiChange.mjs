#!/usr/bin/env node
// Classify a pull request by risk so Cloud CI can run only the checks it needs.
// Plain Node.js only: this runs before dependencies are installed.

import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const SMALL_FILE_LIMIT = 5;

/** @param {string} file */
export function isDocsOnlyPath(file) {
  return (
    /\.(md|mdx|markdown)$/i.test(file) ||
    /^docs\/.*\.(png|jpe?g|gif|svg|webp)$/i.test(file)
  );
}

/**
 * Risk filters. Any match sends the pull request to the full checks.
 * Docs-only changes are handled before these filters.
 * @type {Array<{ reason: string, test: (file: string) => boolean }>}
 */
const RISK_FILTERS = [
  {
    reason: 'database migration or schema',
    test: (file) => /\.(sql)$/i.test(file) || /(^|\/)(migrations?|schema)(\/|\.|$)/i.test(file),
  },
  {
    reason: 'sign-in, auth, session or guardian boundary',
    test: (file) =>
      /(^|\/)[^/]*(auth|firebase|session|token|signin|sign-in|login|identity|guardian|consent|workspaceAccess)[^/]*$/i.test(
        file,
      ),
  },
  {
    reason: 'deployment workflow or branch protection',
    test: (file) => /^\.github\/(workflows|rulesets)\//.test(file),
  },
  {
    reason: 'worker API surface or Cloudflare bundle',
    test: (file) => /^(cloudflare|api\/worker)\//.test(file),
  },
  {
    reason: 'browser accessibility or signed-in e2e test',
    test: (file) => /^tests\/browser\//.test(file),
  },
  {
    reason: 'dependency or build configuration',
    test: (file) =>
      /^(package\.json|bun\.lock|package-lock\.json|bunfig\.toml|tsconfig\.json|vite\.config\.ts|playwright\.config\.mjs)$/.test(
        file,
      ),
  },
  {
    reason: 'CI helper script',
    test: (file) => /^scripts\/(classifyCiChange|verifyDocsLinks)\.mjs$/.test(file),
  },
  {
    reason: 'deployment or live-maintenance script',
    test: (file) => /^scripts\/.*(cloudflare|deploy|phase2-controlled)/i.test(file),
  },
  {
    reason: 'security rules or Firebase configuration',
    test: (file) =>
      /^(firestore\.rules|firebase\.json|firebase-applet-config\.json|firebase-blueprint\.json|firestore\.indexes\.json)$/.test(
        file,
      ),
  },
  {
    reason: 'Wrangler configuration',
    test: (file) => /(^|\/)wrangler.*\.jsonc?$/.test(file),
  },
];

/**
 * @param {string[]} files
 * @returns {{ tier: 'docs' | 'small' | 'normal' | 'risky' | 'medhora', changedFiles: number, reasons: string[] }}
 */
export function classifyChangedFiles(files) {
  const changed = [...new Set(
    files
      .map((file) => file.trim().replace(/\\/g, '/').replace(/^\.\//, ''))
      .filter(Boolean),
  )];

  if (changed.length === 0) {
    return {
      tier: 'risky',
      changedFiles: 0,
      reasons: ['No changed files were found; run the full checks.'],
    };
  }

  if (changed.every(isDocsOnlyPath)) {
    return {
      tier: 'docs',
      changedFiles: changed.length,
      reasons: ['Every changed file is documentation or markdown.'],
    };
  }

  if (changed.every((file) => file.startsWith('medhora/') || isDocsOnlyPath(file))) {
    return {
      tier: 'medhora',
      changedFiles: changed.length,
      reasons: ['Every changed file belongs to Medhora or is documentation.'],
    };
  }

  const riskMatches = [];
  for (const file of changed) {
    for (const filter of RISK_FILTERS) {
      if (filter.test(file)) {
        riskMatches.push(`${file}: ${filter.reason}`);
      }
    }
  }

  if (riskMatches.length > 0) {
    return {
      tier: 'risky',
      changedFiles: changed.length,
      reasons: riskMatches,
    };
  }

  if (changed.length <= SMALL_FILE_LIMIT) {
    return {
      tier: 'small',
      changedFiles: changed.length,
      reasons: [
        `${changed.length} changed file(s), within the small limit of ${SMALL_FILE_LIMIT}; no risky path matched.`,
      ],
    };
  }

  return {
    tier: 'normal',
    changedFiles: changed.length,
    reasons: [
      `${changed.length} changed files is more than the small limit of ${SMALL_FILE_LIMIT}; no risky path matched.`,
    ],
  };
}

/**
 * @param {string} base
 * @param {string} head
 * @returns {string[]}
 */
function changedFilesFromGit(base, head) {
  const output = execFileSync('git', ['diff', '--name-only', `${base}...${head}`], {
    encoding: 'utf8',
  });
  return output.split('\n').map((line) => line.trim()).filter(Boolean);
}

function main() {
  const eventName = process.env.EVENT_NAME || '';
  let result;

  if (eventName === 'pull_request') {
    const base = process.env.BASE_SHA || '';
    const head = process.env.HEAD_SHA || '';
    if (!base || !head) {
      throw new Error('BASE_SHA and HEAD_SHA are required for pull_request events.');
    }
    result = classifyChangedFiles(changedFilesFromGit(base, head));
  } else if (eventName === 'push' && process.env.BEFORE_SHA && process.env.BEFORE_SHA !== '0000000000000000000000000000000000000000') {
    const files = execFileSync('git', ['diff', '--name-only', process.env.BEFORE_SHA, 'HEAD'], { encoding: 'utf8' })
      .split('\n').map((line) => line.trim()).filter(Boolean);
    result = classifyChangedFiles(files);
  } else {
    result = {
      tier: 'risky',
      changedFiles: 0,
      reasons: [`Event "${eventName}" runs the full checks.`],
    };
  }

  const reason = result.reasons.join('; ').replace(/\r?\n/g, ' ');
  console.log(`CI tier: ${result.tier}`);
  console.log(`Changed files: ${result.changedFiles}`);
  console.log(`Reason: ${reason}`);

  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `tier=${result.tier}\nchanged_files=${result.changedFiles}\nreason=${reason}\n`,
    );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
