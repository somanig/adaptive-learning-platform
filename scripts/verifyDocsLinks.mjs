#!/usr/bin/env node
// Check relative links in changed Markdown files. Uses Node.js built-ins only.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * @param {string} markdown
 * @returns {string[]}
 */
export function extractRelativeLinks(markdown) {
  const links = [];
  const pattern = /!?\[[^\]]*\]\(([^)]+)\)/g;
  let match;
  while ((match = pattern.exec(markdown)) !== null) {
    let target = match[1].trim();
    if (target.startsWith('<') && target.includes('>')) {
      target = target.slice(1, target.indexOf('>'));
    } else {
      target = target.split(/\s+/)[0];
    }
    if (!target) continue;
    if (/^(https?:|mailto:|tel:|data:|#|\/)/i.test(target)) continue;
    links.push(target);
  }
  return links;
}

/**
 * @param {string} root
 * @param {string} markdownFile
 * @returns {string[]}
 */
export function findBrokenLinks(root, markdownFile) {
  const fullPath = path.join(root, markdownFile);
  const markdown = fs.readFileSync(fullPath, 'utf8');
  const broken = [];
  for (const rawTarget of extractRelativeLinks(markdown)) {
    const withoutAnchor = rawTarget.split('#')[0].split('?')[0];
    if (!withoutAnchor) continue;
    let decoded = withoutAnchor;
    try {
      decoded = decodeURIComponent(withoutAnchor);
    } catch {
      // Keep the raw target when it is not valid URL-encoded text.
    }
    const resolved = path.resolve(path.dirname(fullPath), decoded);
    if (!fs.existsSync(resolved)) {
      broken.push(`${rawTarget} (in ${markdownFile})`);
    }
  }
  return broken;
}

/**
 * @param {string[]} args
 */
function main(args) {
  let files = [];
  if (args.includes('--all-docs')) {
    files = execFileSync('git', ['ls-files', 'docs/**/*.md', '*.md'], { encoding: 'utf8' })
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  } else {
    const [base, head] = args;
    if (!base || !head) {
      throw new Error('Usage: node scripts/verifyDocsLinks.mjs <base-sha> <head-sha>');
    }
    files = execFileSync('git', ['diff', '--name-only', `${base}...${head}`], { encoding: 'utf8' })
      .split('\n')
      .map((line) => line.trim())
      .filter((file) => /\.(md|mdx|markdown)$/i.test(file));
  }

  const root = process.cwd();
  const broken = files.flatMap((file) => findBrokenLinks(root, file));
  if (broken.length > 0) {
    console.error('Broken relative links found:');
    for (const item of broken) console.error(`- ${item}`);
    process.exit(1);
  }
  console.log(`Checked ${files.length} Markdown file(s): no broken relative links.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2));
}
