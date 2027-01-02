#!/usr/bin/env node
// Create one Jira issue for a newly opened GitHub issue, then comment the Jira
// key back on the GitHub issue. Plain Node.js only, built-in fetch, no Jira SDK.
// The repository is public: never print secret values, tokens or email addresses.
// This script never posts an @openhands comment and never starts an agent.

import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const JIRA_PROJECT_KEY = 'KAN';
export const JIRA_PROJECT_ID = '10001';
export const JIRA_ISSUE_TYPE = 'Task';
export const REQUIRED_SECRETS = ['JIRA_BASE_URL', 'JIRA_USER_EMAIL', 'JIRA_API_TOKEN'];

export const COMMENT_PREFIX = '🤖 Automated comment from the issue-to-Jira workflow.';
export const MAX_LABELS = 6;
export const MAX_LABEL_LENGTH = 24;

const SAMPLE_ISSUE = {
  repo: 'somanig/adaptive-learning-platform',
  number: 1,
  title: 'Sample issue for a dry run',
  body: 'This text stands in for the GitHub issue body.',
  labels: ['bug', 'help wanted'],
  htmlUrl: 'https://github.com/somanig/adaptive-learning-platform/issues/1',
};

export class MissingSecretsError extends Error {
  /** @param {string[]} names */
  constructor(names) {
    super(
      `Missing required secret(s): ${names.join(', ')}. ` +
        'Add them in the repository under Settings > Secrets and variables > Actions.',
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
    .trim();
}

/** @param {string} value */
function truncate(value, max) {
  return value.length > max ? value.slice(0, max).trimEnd() : value;
}

/**
 * Check the three Jira secrets by name only. Never include a value in an error.
 * @param {Record<string, string | undefined>} env
 */
export function validateSecrets(env) {
  const missing = REQUIRED_SECRETS.filter((name) => !String(env[name] ?? '').trim());
  if (missing.length > 0) throw new MissingSecretsError(missing);

  const baseUrl = String(env.JIRA_BASE_URL).trim().replace(/\/+$/, '');
  let parsed;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error('JIRA_BASE_URL is not a valid URL.');
  }
  if (parsed.protocol !== 'https:' || !parsed.host) {
    throw new Error('JIRA_BASE_URL must be an https URL.');
  }
  const email = String(env.JIRA_USER_EMAIL).trim();
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) {
    throw new Error('JIRA_USER_EMAIL is not a valid email address.');
  }
  const token = String(env.JIRA_API_TOKEN).trim();
  return { baseUrl, email, token };
}

/**
 * Map GitHub labels to short, valid Jira labels. Keep at most six, no duplicates.
 * @param {unknown} labels
 * @returns {string[]}
 */
export function mapLabels(labels) {
  if (!Array.isArray(labels)) return [];
  const mapped = [];
  const seen = new Set();
  for (const raw of labels) {
    const name = String(raw ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9_.-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^[-_.]+|[-_.]+$/g, '')
      .slice(0, MAX_LABEL_LENGTH)
      .replace(/[-_.]+$/g, '');
    if (!name || seen.has(name)) continue;
    seen.add(name);
    mapped.push(name);
    if (mapped.length >= MAX_LABELS) break;
  }
  return mapped;
}

/**
 * Read one GitHub issue from the environment (or the event file, or a dry-run sample).
 * @param {Record<string, string | undefined>} env
 */
export function issueFromEnv(env) {
  if (env.GITHUB_EVENT_PATH && existsSync(String(env.GITHUB_EVENT_PATH))) {
    try {
      const event = JSON.parse(readFileSync(String(env.GITHUB_EVENT_PATH), 'utf8'));
      const issue = event?.issue;
      if (issue && typeof issue === 'object') {
        return {
          repo: String(env.GITHUB_REPOSITORY ?? event.repository?.full_name ?? '').trim(),
          number: Number(issue.number),
          title: String(issue.title ?? ''),
          body: String(issue.body ?? ''),
          labels: Array.isArray(issue.labels)
            ? issue.labels.map((label) => (typeof label === 'string' ? label : label?.name ?? ''))
            : [],
          htmlUrl: String(issue.html_url ?? ''),
        };
      }
    } catch {
      // Fall through to environment values.
    }
  }

  if (!String(env.ISSUE_TITLE ?? '').trim() && env.DRY_RUN === '1') {
    return { ...SAMPLE_ISSUE, repo: String(env.GITHUB_REPOSITORY ?? '').trim() || SAMPLE_ISSUE.repo };
  }

  let labels = [];
  const rawLabels = String(env.ISSUE_LABELS ?? '').trim();
  if (rawLabels) {
    try {
      const parsed = JSON.parse(rawLabels);
      if (Array.isArray(parsed)) labels = parsed.map((label) => String(label));
    } catch {
      labels = rawLabels.split(',').map((label) => label.trim()).filter(Boolean);
    }
  }

  const repo = String(env.GITHUB_REPOSITORY ?? '').trim();
  const number = Number(env.ISSUE_NUMBER);
  if (!repo || !/^[^/\s]+\/[^/\s]+$/.test(repo)) {
    throw new Error('GITHUB_REPOSITORY is missing or not valid (expected owner/repo).');
  }
  if (!Number.isInteger(number) || number <= 0) {
    throw new Error('ISSUE_NUMBER is missing or not a positive integer.');
  }
  const title = collapse(env.ISSUE_TITLE).trim();
  if (!title) throw new Error('ISSUE_TITLE is missing.');

  return {
    repo,
    number,
    title,
    body: String(env.ISSUE_BODY ?? ''),
    labels,
    htmlUrl: String(env.ISSUE_HTML_URL ?? '').trim() || `https://github.com/${repo}/issues/${number}`,
  };
}

/**
 * Build a Jira ADF description with the GitHub issue body and a link line.
 * @param {{ repo: string, number: number, body: string, htmlUrl?: string }} issue
 */
export function buildJiraDescription(issue) {
  const sourceUrl = issue.htmlUrl || `https://github.com/${issue.repo}/issues/${issue.number}`;
  const paragraphs = [];
  const body = collapse(issue.body).slice(0, 30000);
  for (const block of body.split(/\n{2,}/)) {
    for (const line of block.split('\n')) {
      const text = line.trim();
      if (text) paragraphs.push(text);
    }
  }
  if (paragraphs.length === 0) paragraphs.push('No description provided.');

  const content = paragraphs.map((text) => ({
    type: 'paragraph',
    content: [{ type: 'text', text }],
  }));
  content.push({
    type: 'paragraph',
    content: [{ type: 'text', text: `GitHub source: ${issue.repo}#${issue.number} - ${sourceUrl}` }],
  });

  return { type: 'doc', version: 1, content };
}

/**
 * Build the Jira create-issue payload. Summary is the GitHub issue title.
 * @param {{ repo: string, number: number, title: string, body: string, labels?: unknown, htmlUrl?: string }} issue
 */
export function buildJiraPayload(issue) {
  const summary = truncate(collapse(issue.title).trim(), 255) || `GitHub issue #${issue.number}`;
  return {
    fields: {
      project: { id: JIRA_PROJECT_ID },
      summary,
      description: buildJiraDescription(issue),
      issuetype: { name: JIRA_ISSUE_TYPE },
      labels: mapLabels(issue.labels),
    },
  };
}

/** @param {string} baseUrl @param {string} key */
export function browseUrlFor(baseUrl, key) {
  return `${String(baseUrl).replace(/\/+$/, '')}/browse/${key}`;
}

/**
 * Build the machine-prefixed comment body for the GitHub issue.
 * @param {{ key: string, baseUrl: string, projectKey?: string }} input
 */
export function buildCommentBody({ key, baseUrl, projectKey = JIRA_PROJECT_KEY }) {
  const normalizedKey = String(key).trim().toUpperCase();
  const browseUrl = browseUrlFor(baseUrl, normalizedKey);
  return (
    `${COMMENT_PREFIX} Created Jira issue ${normalizedKey} in project ${projectKey}: ${browseUrl}\n\n` +
    'This comment was written by a workflow, not a person.'
  );
}

/**
 * Find an existing Jira key in GitHub issue comments. Used for idempotency.
 * @param {Array<{ body?: string }>} comments
 * @param {string} projectKey
 * @returns {string | null}
 */
export function findExistingJiraKey(comments, projectKey = JIRA_PROJECT_KEY) {
  const pattern = new RegExp(`\\b${projectKey}-\\d+\\b`, 'i');
  for (const comment of Array.isArray(comments) ? comments : []) {
    const match = String(comment?.body ?? '').match(pattern);
    if (match) return match[0].toUpperCase();
  }
  return null;
}

/** @param {{ baseUrl: string, email: string, token: string, payload: Record<string, any> }} input */
export function buildJiraRequest({ baseUrl, email, token, payload }) {
  return {
    url: `${String(baseUrl).replace(/\/+$/, '')}/rest/api/3/issue`,
    options: {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${email}:${token}`).toString('base64')}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    },
  };
}

/** @param {{ repo: string, number: number, token: string, body: string }} input */
export function buildCommentRequest({ repo, number, token, body }) {
  return {
    url: `https://api.github.com/repos/${repo}/issues/${number}/comments`,
    options: {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'issue-to-jira',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ body }),
    },
  };
}

/** @param {{ repo: string, number: number, token: string }} input */
export function buildListCommentsRequest({ repo, number, token }) {
  return {
    url: `https://api.github.com/repos/${repo}/issues/${number}/comments?per_page=100`,
    options: {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'issue-to-jira',
      },
    },
  };
}

/** @param {string} text @param {string[]} secrets */
function redact(text, secrets) {
  let value = String(text ?? '');
  for (const secret of secrets) {
    if (secret) value = value.replaceAll(secret, '[redacted]');
  }
  return value.replace(/\s+/g, ' ').trim().slice(0, 200);
}

/** @param {Response} response @param {string[]} secrets */
async function errorDetail(response, secrets) {
  try {
    return redact(await response.text(), secrets);
  } catch {
    return '';
  }
}

/**
 * Create one Jira issue. On failure, report only the HTTP status and redacted detail.
 * @param {{ baseUrl: string, email: string, token: string, payload: Record<string, any>, fetchImpl?: typeof fetch }} input
 */
export async function createJiraIssue({ baseUrl, email, token, payload, fetchImpl = fetch }) {
  const request = buildJiraRequest({ baseUrl, email, token, payload });
  const secrets = [token, email, Buffer.from(`${email}:${token}`).toString('base64')];
  let response;
  try {
    response = await fetchImpl(request.url, request.options);
  } catch {
    throw new Error('Jira request failed before a response (network error).');
  }
  if (!response.ok) {
    const detail = await errorDetail(response, secrets);
    throw new Error(`Jira API request failed with HTTP ${response.status}.${detail ? ` ${detail}` : ''}`);
  }
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('Jira API returned a response that was not valid JSON.');
  }
  const key = String(data?.key ?? '').trim();
  if (!key) throw new Error('Jira API response did not include an issue key.');
  return { key: key.toUpperCase(), id: String(data?.id ?? '') };
}

/**
 * List comments on the GitHub issue.
 * @param {{ repo: string, number: number, token: string, fetchImpl?: typeof fetch }} input
 */
export async function listIssueComments({ repo, number, token, fetchImpl = fetch }) {
  const request = buildListCommentsRequest({ repo, number, token });
  let response;
  try {
    response = await fetchImpl(request.url, request.options);
  } catch {
    throw new Error('GitHub request failed before a response while reading issue comments.');
  }
  if (!response.ok) {
    const detail = await errorDetail(response, [token]);
    throw new Error(
      `GitHub API request failed with HTTP ${response.status} while reading issue comments.${detail ? ` ${detail}` : ''}`,
    );
  }
  try {
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch {
    throw new Error('GitHub API returned invalid JSON while reading issue comments.');
  }
}

/**
 * Post the comment on the GitHub issue. This never closes or edits the issue.
 * @param {{ repo: string, number: number, token: string, body: string, fetchImpl?: typeof fetch }} input
 */
export async function postGithubComment({ repo, number, token, body, fetchImpl = fetch }) {
  const request = buildCommentRequest({ repo, number, token, body });
  let response;
  try {
    response = await fetchImpl(request.url, request.options);
  } catch {
    throw new Error('GitHub request failed before a response while posting the comment.');
  }
  if (!response.ok) {
    const detail = await errorDetail(response, [token]);
    throw new Error(
      `GitHub API request failed with HTTP ${response.status} while posting the comment.${detail ? ` ${detail}` : ''}`,
    );
  }
  try {
    return await response.json();
  } catch {
    return { ok: true };
  }
}

/**
 * Full flow: check comments, create the Jira issue once, comment the key back.
 * @param {{
 *   env?: Record<string, string | undefined>,
 *   fetchImpl?: typeof fetch,
 *   stdout?: (line: string) => void,
 * }} options
 */
export async function runIssueToJira({
  env = process.env,
  fetchImpl = fetch,
  stdout = console.log,
} = {}) {
  const dryRun = env.DRY_RUN === '1' || String(env.DRY_RUN ?? '').toLowerCase() === 'true';
  const issue = issueFromEnv(env);
  const jiraPayload = buildJiraPayload(issue);

  if (dryRun) {
    const baseUrl = String(env.JIRA_BASE_URL ?? '').trim().replace(/\/+$/, '') || 'https://example.invalid';
    const placeholderKey = `${JIRA_PROJECT_KEY}-000`;
    const commentBody = buildCommentBody({ key: placeholderKey, baseUrl });
    const commentRequest = buildCommentRequest({
      repo: issue.repo,
      number: issue.number,
      token: '<GITHUB_TOKEN>',
      body: commentBody,
    });
    stdout('DRY_RUN=1: nothing was sent.');
    stdout('');
    stdout('Jira create-issue payload:');
    stdout(JSON.stringify(jiraPayload, null, 2));
    stdout('');
    stdout('GitHub comment payload:');
    stdout(JSON.stringify({ body: commentBody }, null, 2));
    stdout('');
    stdout('GitHub comment request (token redacted):');
    stdout(
      JSON.stringify(
        {
          method: commentRequest.options.method,
          url: commentRequest.url,
          headers: { ...commentRequest.options.headers, Authorization: 'Bearer <GITHUB_TOKEN>' },
          body: JSON.parse(commentRequest.options.body),
        },
        null,
        2,
      ),
    );
    return { dryRun: true, skipped: false, jiraPayload, commentBody };
  }

  const secrets = validateSecrets(env);
  const githubToken = String(env.GITHUB_TOKEN ?? '').trim();
  if (!githubToken) {
    throw new Error('GITHUB_TOKEN is missing. The workflow token is required to read and comment on the issue.');
  }

  const comments = await listIssueComments({
    repo: issue.repo,
    number: issue.number,
    token: githubToken,
    fetchImpl,
  });
  const existingKey = findExistingJiraKey(comments, JIRA_PROJECT_KEY);
  if (existingKey) {
    stdout(`Skipped: issue #${issue.number} already has Jira key ${existingKey} in a comment.`);
    return { skipped: true, reason: 'existing-jira-key', jiraKey: existingKey };
  }

  const created = await createJiraIssue({
    baseUrl: secrets.baseUrl,
    email: secrets.email,
    token: secrets.token,
    payload: jiraPayload,
    fetchImpl,
  });

  const commentBody = buildCommentBody({ key: created.key, baseUrl: secrets.baseUrl });
  await postGithubComment({
    repo: issue.repo,
    number: issue.number,
    token: githubToken,
    body: commentBody,
    fetchImpl,
  });

  stdout(`Created Jira issue ${created.key} and commented the key on GitHub issue #${issue.number}.`);
  return { skipped: false, jiraKey: created.key, jiraId: created.id, jiraPayload, commentBody };
}

async function main() {
  try {
    await runIssueToJira({ env: process.env });
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Issue-to-Jira bridge failed.');
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
