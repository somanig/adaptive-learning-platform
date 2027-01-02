#!/usr/bin/env node
// Build and email MEDHORA release notes after a successful production deploy.
// Plain Node.js only, built-in fetch, no LLM and no mailbox sign-in.
// The repository is public: never print secret values or real addresses.

import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const LIVE_URL = 'https://medhora.gksomani.workers.dev';
export const RESEND_ENDPOINT = 'https://api.resend.com/emails';
export const SEED_STATE_PATH = '.github/release-notes-state.json';
export const CACHE_STATE_PATH = '.release-notes/state.json';

/**
 * @typedef {{ title: string, benefit: string }} NoteItem
 * @typedef {{ heading: string, items: NoteItem[] }} NoteSection
 * @typedef {{ subject: string, text: string, sections: NoteSection[], itemCount: number, date: string, previousCommit: string, deployedCommit: string, shortCommit: string, liveUrl: string }} ReleaseNotes
 * @typedef {{ from: string, to: string[], subject: string, text: string, html?: string }} EmailPayload
 */

export const REQUIRED_SECRETS = ['RESEND_API_KEY', 'RELEASE_NOTES_TO', 'RELEASE_NOTES_FROM'];

export class MissingSecretsError extends Error {
  /** @param {string[]} names */
  constructor(names) {
    super(
      `Missing required secret(s): ${names.join(', ')}. ` +
        'Add them in the repository under Settings > Secrets and variables > Actions. ' +
        'The production deploy itself is not changed.',
    );
    this.name = 'MissingSecretsError';
    this.missing = names;
  }
}

/** @param {string} value */
function collapse(value) {
  return String(value ?? '')
    .replace(/\r/g, '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/** Strip HTML tags and markdown links so the notes stay plain text. @param {string} value */
export function sanitizePlain(value) {
  return collapse(
    String(value ?? '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[`*_~]/g, ''),
  );
}

/** @param {string} file */
export function isDocsOnlyPath(file) {
  return (
    /\.(md|mdx|markdown)$/i.test(file) ||
    /^docs\/.*\.(png|jpe?g|gif|svg|webp)$/i.test(file)
  );
}

/**
 * Read the one-line benefit hint from a pull request or commit body.
 * Accepted line: "Benefit: <one short line>" (or "Release note: ...").
 * @param {string} body
 * @returns {string | null}
 */
export function extractBodyHint(body) {
  if (!body) return null;
  for (const line of String(body).split(/\r?\n/)) {
    const match = line.match(/^\s*(?:benefit|release[- ]note)\s*:\s*(.+)$/i);
    if (match) {
      const hint = sanitizePlain(match[1]);
      if (hint) return hint.slice(0, 180);
    }
  }
  return null;
}

/** Short plain title from a PR or commit subject. @param {string} raw */
export function plainTitle(raw) {
  let title = sanitizePlain(raw);
  title = title.replace(/^\[[A-Z]+-\d+\]\s*/i, '');
  title = title.replace(/^(?:TASK|KAN)-\d+\s*[:\-]\s*/i, '');
  title = title.replace(/^Merge pull request #\d+ from \S+\s*/i, '');
  title = title.replace(/^(feat|fix|docs|chore|refactor|perf|test|ci|build|style)(\([^)]*\))?!?:\s*/i, '');
  title = title.replace(/\s*\(#\d+\)\s*$/, '');
  title = title.replace(/^(?:TASK|KAN)-\d+\s*[:\-]\s*/i, '');
  title = collapse(title);
  if (title.length > 80) title = `${title.slice(0, 77).trimEnd()}...`;
  if (title) title = title[0].toUpperCase() + title.slice(1);
  return title || 'Untitled change';
}

/** @param {string} value @param {RegExp} pattern */
function keywordScore(value, pattern) {
  const matches = value.match(new RegExp(pattern.source, `${pattern.flags.replace('g', '')}g`)) ?? [];
  return matches.length;
}

/** @param {string} text @returns {'learners' | 'parents' | 'reviewers' | 'admins' | 'everyone using MEDHORA'} */
export function detectRole(text) {
  const value = String(text ?? '').toLowerCase();
  // Explicit role words count twice; domain keywords count once.
  const scores = [
    {
      role: 'learners',
      score:
        2 * keywordScore(value, /\b(learner|learners|student|students)\b/) +
        keywordScore(value, /\b(practice|study|focus|streak|read-aloud|doubt|hint|answer|plan|lesson|topic)\b/),
    },
    {
      role: 'parents',
      score:
        2 * keywordScore(value, /\b(parent|parents|guardian|guardians|child|children)\b/) +
        keywordScore(value, /\b(consent|onboarding)\b/),
    },
    {
      role: 'reviewers',
      score:
        2 * keywordScore(value, /\b(reviewer|reviewers)\b/) +
        keywordScore(value, /\b(signoff|sign-off|content|approve|approval|question bank|draft|release)\b/),
    },
    {
      role: 'admins',
      score:
        2 * keywordScore(value, /\b(admin|admins)\b/) +
        keywordScore(value, /\b(audit|rate limit|rate-limit|backup|restore|migration|worker|deploy|ops|monitor|account)\b/),
    },
  ];
  let best = { role: 'everyone using MEDHORA', score: 0 };
  for (const entry of scores) {
    if (entry.score > best.score) best = entry;
  }
  return best.role;
}

/** @param {'new-features' | 'fixes' | 'improvements'} category @param {string} role */
export function benefitFor(category, role) {
  if (category === 'new-features') return `Gives ${role} a new option in MEDHORA.`;
  if (category === 'fixes') return `Fixes a problem that could affect ${role} in MEDHORA.`;
  return `Makes MEDHORA easier to use for ${role}.`;
}

/**
 * Classify one change record into a notes category or ignored.
 * @param {{ title: string, body?: string | null, files?: string[] }} change
 */
export function classifyChange({ title, body = '', files = [] }) {
  const rawTitle = String(title ?? '').trim();
  const plain = plainTitle(rawTitle);
  const typeMatch = rawTitle.match(/^([a-z]+)(?:\([^)]*\))?!?:\s*/i);
  const type = typeMatch ? typeMatch[1].toLowerCase() : '';

  if (type === 'docs' || type === 'chore' || /^docs\s*:/i.test(rawTitle)) {
    return { category: 'ignored', reason: 'docs-or-chore-commit', title: plain, benefit: '' };
  }
  const changedFiles = files.map((file) => String(file).trim()).filter(Boolean);
  if (changedFiles.length > 0 && changedFiles.every(isDocsOnlyPath)) {
    return { category: 'ignored', reason: 'docs-only-files', title: plain, benefit: '' };
  }

  let role = detectRole(rawTitle);
  if (role === 'everyone using MEDHORA') role = detectRole(`${rawTitle} ${body ?? ''}`);
  const hint = extractBodyHint(body);

  if (
    type === 'fix' ||
    /\b(fix|fixes|fixed|hotfix|repair|repairs|bug|bugs|broken|crash|error|regression|wrong)\b/i.test(plain)
  ) {
    return { category: 'fixes', title: plain, benefit: hint || benefitFor('fixes', role), role };
  }
  if (
    type === 'feat' ||
    type === 'feature' ||
    /\b(add|adds|added|new|introduce|introduces|guide|box|board|picker|plan|sign-in|export|download|allow|allows|support|supports)\b/i.test(
      plain,
    )
  ) {
    return {
      category: 'new-features',
      title: plain,
      benefit: hint || benefitFor('new-features', role),
      role,
    };
  }
  return { category: 'improvements', title: plain, benefit: hint || benefitFor('improvements', role), role };
}

/**
 * Build plain-text release notes from commit and PR records.
 * Each record: { sha, subject, body, files, pr?: { number, title, body } }.
 * @param {{ previousCommit?: string, deployedCommit: string, commits: any[], date: string, liveUrl?: string }} input
 * @returns {ReleaseNotes}
 */
export function buildReleaseNotes({ previousCommit = '', deployedCommit, commits, date, liveUrl = LIVE_URL }) {
  const shortCommit = String(deployedCommit).slice(0, 7);
  /** @type {{ 'new-features': NoteItem[], fixes: NoteItem[], improvements: NoteItem[] }} */
  const buckets = { 'new-features': [], fixes: [], improvements: [] };
  /** @type {Array<{ category: string, reason: string, title: string, benefit: string }>} */
  const ignored = [];
  const seen = new Set();

  for (const commit of commits ?? []) {
    const pr = commit.pr;
    const rawTitle = (pr && pr.title) || commit.subject || commit.sha || '';
    const body = [pr && pr.body, commit.body].filter(Boolean).join('\n');
    const result = classifyChange({ title: rawTitle, body, files: commit.files ?? [] });
    if (result.category === 'ignored') {
      ignored.push(result);
      continue;
    }
    const key = pr && pr.number ? `pr-${pr.number}` : `commit-${commit.sha || result.title.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    buckets[result.category].push({ title: result.title, benefit: result.benefit });
  }

  // Docs-only and chore commits are ignored unless nothing else exists.
  if (Object.values(buckets).every((items) => items.length === 0) && ignored.length > 0) {
    const fallbackSeen = new Set();
    for (const item of ignored) {
      const key = item.title.toLowerCase();
      if (fallbackSeen.has(key)) continue;
      fallbackSeen.add(key);
      buckets.improvements.push({
        title: item.title,
        benefit: `Updates MEDHORA for ${detectRole(item.title)}.`,
      });
    }
  }

  const sections = [
    { heading: 'New features', items: buckets['new-features'] },
    { heading: 'Fixes', items: buckets.fixes },
    { heading: 'Improvements', items: buckets.improvements },
  ].filter((section) => section.items.length > 0);

  const itemCount = sections.reduce((total, section) => total + section.items.length, 0);
  const subject = `MEDHORA release notes - ${date} - ${shortCommit}`;
  let text = 'MEDHORA release notes\n';
  text += `Deploy date: ${date}\n`;
  text += `Commit: ${shortCommit}\n`;
  text += `Live site: ${liveUrl}\n`;
  for (const section of sections) {
    text += `\n${section.heading}\n`;
    for (const item of section.items) {
      text += `- ${item.title}\n  Benefit: ${item.benefit}\n`;
    }
  }

  return {
    subject,
    text,
    sections,
    itemCount,
    date,
    previousCommit,
    deployedCommit,
    shortCommit,
    liveUrl,
  };
}

/** @param {unknown} value @param {string} label */
function parseState(value, label) {
  let state = value;
  if (typeof state === 'string') {
    try {
      state = JSON.parse(state);
    } catch {
      throw new Error(`${label} is not valid JSON.`);
    }
  }
  if (!state || typeof state !== 'object') throw new Error(`${label} is empty or invalid.`);
  const commit = String(/** @type {any} */ (state).lastNotifiedCommit ?? '').trim().toLowerCase();
  if (!/^[0-9a-f]{7,40}$/.test(commit)) {
    throw new Error(`${label} has no valid lastNotifiedCommit.`);
  }
  return commit;
}

/**
 * Pick the previous noted deploy commit. The cache state wins over the committed seed.
 * @param {{ cachedState?: unknown, seedState?: unknown }} input
 */
export function choosePreviousCommit({ cachedState = null, seedState = null }) {
  if (cachedState !== null && cachedState !== undefined && String(cachedState).trim() !== '') {
    return parseState(cachedState, 'Cached release-notes state');
  }
  if (seedState === null || seedState === undefined || String(seedState).trim() === '') {
    throw new Error('No release-notes state found. Check .github/release-notes-state.json.');
  }
  return parseState(seedState, 'Seed release-notes state');
}

/** @param {string} a @param {string} b */
export function sameCommit(a, b) {
  const left = String(a).trim().toLowerCase();
  const right = String(b).trim().toLowerCase();
  return left === right || left.startsWith(right) || right.startsWith(left);
}

/**
 * Choose the git range for the notes.
 * @param {{ previousCommit: string, deployedCommit: string }} input
 */
export function selectCommitRange({ previousCommit, deployedCommit }) {
  const from = String(previousCommit ?? '').trim().toLowerCase();
  const to = String(deployedCommit ?? '').trim().toLowerCase();
  if (!/^[0-9a-f]{7,40}$/.test(from)) throw new Error('Previous deploy commit is not a valid commit hash.');
  if (!/^[0-9a-f]{7,40}$/.test(to)) throw new Error('Deployed commit is not a valid commit hash.');
  return {
    from,
    to,
    range: `${from}..${to}`,
    hasNewCommits: !sameCommit(from, to),
  };
}

/** @param {string[]} args @param {string} cwd */
function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
}

/** @param {string} file @returns {string[]} */
function filesForCommit(sha, cwd) {
  const output = git(
    ['diff-tree', '--root', '-r', '--name-only', '--no-commit-id', '-m', '--first-parent', sha],
    cwd,
  );
  return output.split('\n').map((line) => line.trim()).filter(Boolean);
}

/**
 * Walk main first-parent history from the previous noted deploy to the deployed commit.
 * Author names and email addresses are never read.
 * @param {{ from: string, to: string, cwd?: string }} input
 */
export function collectCommitsFromGit({ from, to, cwd = process.cwd() }) {
  try {
    git(['merge-base', '--is-ancestor', from, to], cwd);
  } catch {
    throw new Error(
      `The previous noted commit ${from.slice(0, 7)} is not an ancestor of the deployed commit ${to.slice(0, 7)}.`,
    );
  }
  const output = git(
    ['log', '--first-parent', '--reverse', '--format=%H%x1f%h%x1f%s%x1f%b%x1e', `${from}..${to}`],
    cwd,
  );
  const commits = [];
  for (const record of output.split('\x1e')) {
    const trimmed = record.trim();
    if (!trimmed) continue;
    const [sha, shortSha, subject, ...bodyParts] = trimmed.split('\x1f');
    if (!sha || !subject) continue;
    commits.push({
      sha,
      shortSha: shortSha || sha.slice(0, 7),
      subject,
      body: bodyParts.join('\x1f').trim(),
      files: filesForCommit(sha, cwd),
    });
  }
  return commits;
}

/**
 * Add PR title and body to each commit when a GitHub token is available.
 * Falls back to the commit message when the API cannot be reached.
 * @param {{ commits: any[], repository?: string, token?: string, fetchImpl?: typeof fetch, stderr?: (line: string) => void }} input
 */
export async function attachPullRequests({
  commits,
  repository,
  token,
  fetchImpl = fetch,
  stderr = console.error,
}) {
  if (!repository || !token) return commits;
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'medhora-release-notes',
  };
  const prCache = new Map();

  for (const commit of commits) {
    try {
      const mergeMatch = /^Merge pull request #(\d+)\b/.exec(commit.subject ?? '');
      let pr = null;
      if (mergeMatch) {
        const number = Number(mergeMatch[1]);
        if (prCache.has(number)) {
          pr = prCache.get(number);
        } else {
          const response = await fetchImpl(`https://api.github.com/repos/${repository}/pulls/${number}`, {
            headers,
          });
          if (response.ok) pr = await response.json();
          prCache.set(number, pr);
        }
      } else if (commit.sha && /^[0-9a-f]{7,40}$/i.test(commit.sha)) {
        const response = await fetchImpl(
          `https://api.github.com/repos/${repository}/commits/${commit.sha}/pulls`,
          { headers },
        );
        if (response.ok) {
          const list = await response.json();
          if (Array.isArray(list)) {
            pr = list.find((item) => item && typeof item.number === 'number') ?? null;
          }
        }
      }
      if (pr && typeof pr.number === 'number') {
        commit.pr = { number: pr.number, title: pr.title || '', body: pr.body || '' };
      }
    } catch {
      stderr(`Could not load PR details for ${String(commit.sha || '').slice(0, 7)}; using the commit subject.`);
    }
  }
  return commits;
}

/**
 * Check the three secrets by name only. Never include a value in an error.
 * @param {Record<string, string | undefined>} env
 */
export function validateSecrets(env) {
  const missing = REQUIRED_SECRETS.filter((name) => !String(env[name] ?? '').trim());
  if (missing.length > 0) throw new MissingSecretsError(missing);
  const to = String(env.RELEASE_NOTES_TO).trim();
  const from = String(env.RELEASE_NOTES_FROM).trim();
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(to)) {
    throw new Error('RELEASE_NOTES_TO is not a valid email address.');
  }
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(from)) {
    throw new Error('RELEASE_NOTES_FROM must be a verified sender email address.');
  }
  return { apiKey: String(env.RESEND_API_KEY).trim(), to, from };
}

/** @param {{ notes: ReleaseNotes, to: string, from: string, html?: string }} input @returns {EmailPayload} */
export function buildEmailPayload({ notes, to, from, html }) {
  if (!to || !from) throw new Error('Email recipient and sender are required.');
  /** @type {EmailPayload} */
  const payload = {
    from,
    to: [to],
    subject: notes.subject,
    text: notes.text,
  };
  if (html) payload.html = html;
  return payload;
}

/** @param {{ payload: Record<string, any> }} input */
export function redactPayloadForDryRun({ payload }) {
  return {
    ...payload,
    from: '<RELEASE_NOTES_FROM>',
    to: ['<RELEASE_NOTES_TO>'],
  };
}

/** @param {{ apiKey: string, payload: Record<string, any>, endpoint?: string }} input */
export function buildResendRequest({ apiKey, payload, endpoint = RESEND_ENDPOINT }) {
  return {
    url: endpoint,
    options: {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    },
  };
}

/**
 * Send one email through the Resend HTTP API.
 * @param {{ apiKey: string, payload: Record<string, any>, endpoint?: string, fetchImpl?: typeof fetch }} input
 */
export async function sendEmail({ apiKey, payload, endpoint = RESEND_ENDPOINT, fetchImpl = fetch }) {
  const request = buildResendRequest({ apiKey, payload, endpoint });
  const response = await fetchImpl(request.url, request.options);
  if (!response.ok) {
    let detail = '';
    try {
      const body = await response.text();
      detail = String(body ?? '')
        .replaceAll(apiKey, '[redacted]')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 200);
    } catch {
      detail = '';
    }
    throw new Error(`Resend API request failed with HTTP ${response.status}.${detail ? ` ${detail}` : ''}`);
  }
  try {
    return await response.json();
  } catch {
    return { ok: true };
  }
}

/** @param {string} path @param {string} content @param {string} cwd */
function defaultWriteState(path, content, cwd) {
  const fullPath = resolve(cwd, path);
  mkdirSync(dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, content, 'utf8');
}

/**
 * Full flow: gate on deploy success, read state, build notes, email them, save state.
 * @param {{
 *   env?: Record<string, string | undefined>,
 *   fetchImpl?: typeof fetch,
 *   cwd?: string,
 *   now?: () => Date,
 *   collectCommits?: (input: { from: string, to: string, cwd: string }) => any[],
 *   readState?: (path: string) => string | null,
 *   writeState?: (path: string, content: string) => void,
 *   stdout?: (line: string) => void,
 *   stderr?: (line: string) => void,
 * }} options
 */
export async function runReleaseNotes({
  env = process.env,
  fetchImpl = fetch,
  cwd = process.cwd(),
  now = () => new Date(),
  collectCommits = null,
  readState = null,
  writeState = null,
  stdout = console.log,
  stderr = console.error,
} = {}) {
  const conclusion = String(env.DEPLOY_CONCLUSION ?? 'success').trim().toLowerCase() || 'success';
  if (conclusion !== 'success') {
    stdout(`Release notes skipped: deploy conclusion was "${conclusion}".`);
    return { sent: false, skipped: true, reason: 'deploy-not-successful' };
  }

  const dryRun = env.DRY_RUN === '1' || String(env.DRY_RUN ?? '').toLowerCase() === 'true';
  let secrets;
  if (dryRun) {
    secrets = {
      apiKey: String(env.RESEND_API_KEY ?? '').trim(),
      to: String(env.RELEASE_NOTES_TO ?? '').trim() || 'owner@example.invalid',
      from: String(env.RELEASE_NOTES_FROM ?? '').trim() || 'release-notes@example.invalid',
    };
  } else {
    secrets = validateSecrets(env);
  }

  const deployedCommit = String(env.DEPLOYED_COMMIT ?? '').trim().toLowerCase() ||
    git(['rev-parse', 'HEAD'], cwd).trim().toLowerCase();
  if (!/^[0-9a-f]{7,40}$/.test(deployedCommit)) {
    throw new Error('DEPLOYED_COMMIT is not a valid commit hash.');
  }

  const readFile = readState ??
    ((path) => {
      const fullPath = resolve(cwd, path);
      if (!existsSync(fullPath)) return null;
      return readFileSync(fullPath, 'utf8');
    });

  const previousCommit = choosePreviousCommit({
    cachedState: readFile(CACHE_STATE_PATH),
    seedState: readFile(SEED_STATE_PATH),
  });
  const range = selectCommitRange({ previousCommit, deployedCommit });
  if (!range.hasNewCommits) {
    stdout(`Release notes skipped: no new commits since ${previousCommit.slice(0, 7)}.`);
    return { sent: false, skipped: true, reason: 'no-new-commits', previousCommit, deployedCommit };
  }

  const rawCommits = collectCommits
    ? collectCommits({ from: range.from, to: range.to, cwd })
    : collectCommitsFromGit({ from: range.from, to: range.to, cwd });
  if (!rawCommits || rawCommits.length === 0) {
    stdout(`Release notes skipped: no commits in ${range.from.slice(0, 7)}..${range.to.slice(0, 7)}.`);
    return { sent: false, skipped: true, reason: 'empty-range', previousCommit, deployedCommit };
  }

  const ghToken = String(env.GH_TOKEN ?? env.GITHUB_TOKEN ?? '').trim();
  const commits = await attachPullRequests({
    commits: rawCommits,
    repository: String(env.GITHUB_REPOSITORY ?? '').trim() || undefined,
    token: ghToken || undefined,
    fetchImpl,
    stderr,
  });

  const date = String(env.RELEASE_NOTES_DATE ?? '').trim() || now().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('RELEASE_NOTES_DATE must be YYYY-MM-DD.');

  const notes = buildReleaseNotes({
    previousCommit: range.from,
    deployedCommit: range.to,
    commits,
    date,
    liveUrl: String(env.RELEASE_NOTES_URL ?? '').trim() || LIVE_URL,
  });
  if (notes.itemCount === 0) {
    stdout('Release notes skipped: the commit range has no items to report.');
    return { sent: false, skipped: true, reason: 'no-items', previousCommit: range.from, deployedCommit: range.to };
  }

  const payload = buildEmailPayload({ notes, to: secrets.to, from: secrets.from });

  if (dryRun) {
    stdout(notes.text);
    stdout('');
    stdout('DRY_RUN=1: email not sent. Resend payload (addresses redacted):');
    stdout(JSON.stringify(redactPayloadForDryRun({ payload }), null, 2));
    return { sent: false, dryRun: true, skipped: false, notes, payload };
  }

  const providerResponse = await sendEmail({
    apiKey: secrets.apiKey,
    payload,
    endpoint: String(env.RESEND_API_URL ?? '').trim() || RESEND_ENDPOINT,
    fetchImpl,
  });

  const nextState = {
    schemaVersion: 1,
    lastNotifiedCommit: range.to,
    lastNotifiedAt: now().toISOString(),
    notesCount: notes.itemCount,
  };
  const saveState = writeState ?? ((path, content) => defaultWriteState(path, content, cwd));
  await saveState(CACHE_STATE_PATH, `${JSON.stringify(nextState, null, 2)}\n`);

  stdout(`Release notes sent for ${notes.shortCommit}: ${notes.itemCount} item(s).`);
  return { sent: true, skipped: false, notes, payload, state: nextState, providerResponse };
}

async function main() {
  try {
    const result = await runReleaseNotes({ env: process.env });
    if (process.env.GITHUB_OUTPUT) {
      appendFileSync(process.env.GITHUB_OUTPUT, `sent=${result.sent ? 'true' : 'false'}\n`);
    }
    if (result.notes?.text && process.env.GITHUB_STEP_SUMMARY) {
      appendFileSync(
        process.env.GITHUB_STEP_SUMMARY,
        `## MEDHORA release notes\n\n\`\`\`\n${result.notes.text}\n\`\`\`\n`,
      );
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Release notes failed.');
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
