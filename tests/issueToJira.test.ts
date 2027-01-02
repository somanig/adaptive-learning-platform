import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCommentBody,
  buildJiraPayload,
  COMMENT_PREFIX,
  createJiraIssue,
  findExistingJiraKey,
  JIRA_PROJECT_ID,
  mapLabels,
  MissingSecretsError,
  runIssueToJira,
  validateSecrets,
} from '../scripts/issue-to-jira.mjs';

const FAKE_TOKEN = 'FAKE_JIRA_API_TOKEN_NOT_A_REAL_SECRET';
const FAKE_EMAIL = 'owner@example.invalid';
const FAKE_BASE_URL = 'https://example.atlassian.invalid';
const FAKE_GH_TOKEN = 'FAKE_GITHUB_TOKEN_NOT_A_REAL_SECRET';

const sampleIssue = {
  repo: 'somanig/adaptive-learning-platform',
  number: 42,
  title: 'Practice screen fails after sign-in',
  body: 'Steps to reproduce:\nOpen the practice screen.\n\nExpected: the plan loads.',
  labels: ['bug', 'help wanted', 'good first issue', 'area: ui', 'a'.repeat(40), 'bug', 'extra', 'another'],
  htmlUrl: 'https://github.com/somanig/adaptive-learning-platform/issues/42',
};

function baseEnv(overrides: Record<string, string | undefined> = {}) {
  return {
    GITHUB_TOKEN: FAKE_GH_TOKEN,
    GITHUB_REPOSITORY: sampleIssue.repo,
    ISSUE_NUMBER: String(sampleIssue.number),
    ISSUE_TITLE: sampleIssue.title,
    ISSUE_BODY: sampleIssue.body,
    ISSUE_LABELS: JSON.stringify(sampleIssue.labels),
    ISSUE_HTML_URL: sampleIssue.htmlUrl,
    JIRA_BASE_URL: FAKE_BASE_URL,
    JIRA_USER_EMAIL: FAKE_EMAIL,
    JIRA_API_TOKEN: FAKE_TOKEN,
    ...overrides,
  };
}

test('issue-to-jira: builds the Jira payload from a GitHub issue', () => {
  const payload = buildJiraPayload(sampleIssue);
  assert.equal(payload.fields.project.id, JIRA_PROJECT_ID);
  assert.equal(payload.fields.project.id, '10001');
  assert.equal(payload.fields.issuetype.name, 'Task');
  assert.equal(payload.fields.summary, sampleIssue.title);

  const description = payload.fields.description;
  assert.equal(description.type, 'doc');
  assert.equal(description.version, 1);
  const text = JSON.stringify(description);
  assert.match(text, /Open the practice screen\./);
  assert.match(text, /Expected: the plan loads\./);
  assert.match(text, /Steps to reproduce:/);
  assert.match(text, /somanig\/adaptive-learning-platform#42/);
  assert.match(text, /issues\/42/);

  assert.ok(payload.fields.labels.length <= 6);
  assert.deepEqual(payload.fields.labels.slice(0, 4), ['bug', 'help-wanted', 'good-first-issue', 'area-ui']);
  for (const label of payload.fields.labels) {
    assert.match(label, /^[a-z0-9_.-]+$/);
    assert.ok(label.length <= 24);
  }
  assert.equal(new Set(payload.fields.labels).size, payload.fields.labels.length);
});

test('issue-to-jira: label mapping drops invalid and duplicate labels and caps at six', () => {
  const labels = mapLabels(['Bug', 'bug', '  two words  ', '!!!', 'ok_label', 'x'.repeat(50), 'b', 'c', 'd', 'e', 'f']);
  assert.deepEqual(labels, ['bug', 'two-words', 'ok_label', 'x'.repeat(24), 'b', 'c']);
});

test('issue-to-jira: comment body is machine-prefixed and names the key and browse URL', () => {
  const body = buildCommentBody({ key: 'kan-123', baseUrl: `${FAKE_BASE_URL}/` });
  assert.ok(body.startsWith(COMMENT_PREFIX));
  assert.match(body, /KAN-123/);
  assert.match(body, new RegExp(`${FAKE_BASE_URL}/browse/KAN-123`));
  assert.equal(findExistingJiraKey([{ body: 'hello' }, { body: 'see KAN-7 for details' }]), 'KAN-7');
  assert.equal(findExistingJiraKey([{ body: 'hello' }]), null);
});

test('issue-to-jira: skip path when a Jira key already exists in a comment', async () => {
  const requests: Array<{ url: string; method: string }> = [];
  const fetchImpl = (async (url: string | URL | Request, options?: RequestInit) => {
    requests.push({ url: String(url), method: String(options?.method ?? 'GET') });
    return new Response(JSON.stringify([{ body: 'Previously created KAN-99 for this issue.' }]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const lines: string[] = [];
  const result = await runIssueToJira({
    env: baseEnv(),
    fetchImpl,
    stdout: (line: string) => lines.push(line),
  });

  assert.equal(result.skipped, true);
  assert.equal(result.jiraKey, 'KAN-99');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, 'GET');
  assert.match(requests[0].url, /\/repos\/somanig\/adaptive-learning-platform\/issues\/42\/comments/);
  assert.match(lines.join('\n'), /Skipped: issue #42 already has Jira key KAN-99/);
});

test('issue-to-jira: creates one Jira issue and comments the key back', async () => {
  const requests: Array<{ url: string; method: string; headers: any; body: any }> = [];
  const fetchImpl = (async (url: string | URL | Request, options?: RequestInit) => {
    const request = {
      url: String(url),
      method: String(options?.method ?? 'GET'),
      headers: options?.headers ?? {},
      body: options?.body ? JSON.parse(String(options.body)) : null,
    };
    requests.push(request);
    if (request.method === 'GET' && request.url.includes('/comments')) {
      return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (request.url.endsWith('/rest/api/3/issue')) {
      return new Response(JSON.stringify({ id: '20001', key: 'KAN-321' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (request.method === 'POST' && request.url.includes('/comments')) {
      return new Response(JSON.stringify({ id: 9001 }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    throw new Error(`Unexpected request: ${request.method} ${request.url}`);
  }) as typeof fetch;

  const result = await runIssueToJira({ env: baseEnv(), fetchImpl, stdout: () => {} });

  assert.equal(result.skipped, false);
  assert.equal(result.jiraKey, 'KAN-321');
  assert.equal(requests.length, 3);

  const jira = requests.find((request) => request.url.endsWith('/rest/api/3/issue'));
  assert.ok(jira);
  assert.equal(jira.method, 'POST');
  assert.equal(jira.headers['Content-Type'], 'application/json');
  assert.equal(
    jira.headers.Authorization,
    `Basic ${Buffer.from(`${FAKE_EMAIL}:${FAKE_TOKEN}`).toString('base64')}`,
  );
  assert.equal(jira.body.fields.summary, sampleIssue.title);
  assert.equal(jira.body.fields.issuetype.name, 'Task');
  assert.equal(jira.body.fields.project.id, '10001');

  const comment = requests.find((request) => request.method === 'POST' && request.url.includes('/comments'));
  assert.ok(comment);
  assert.equal(comment.url, `https://api.github.com/repos/${sampleIssue.repo}/issues/42/comments`);
  assert.equal(comment.headers.Authorization, `Bearer ${FAKE_GH_TOKEN}`);
  assert.ok(String(comment.body.body).startsWith(COMMENT_PREFIX));
  assert.match(comment.body.body, /KAN-321/);
  assert.match(comment.body.body, /https:\/\/example\.atlassian\.invalid\/browse\/KAN-321/);
  assert.doesNotMatch(comment.body.body, /@openhands/i);
});

test('issue-to-jira: missing secrets fail clearly with secret names only', async () => {
  for (const missing of ['JIRA_BASE_URL', 'JIRA_USER_EMAIL', 'JIRA_API_TOKEN']) {
    const env = baseEnv();
    delete (env as Record<string, string | undefined>)[missing];
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      throw new Error('fetch must not be called');
    }) as unknown as typeof fetch;

    await assert.rejects(
      runIssueToJira({ env, fetchImpl, stdout: () => {} }),
      (error: unknown) => {
        assert.ok(error instanceof MissingSecretsError);
        assert.match(error.message, new RegExp(missing));
        assert.doesNotMatch(error.message, /FAKE_JIRA_API_TOKEN/);
        assert.doesNotMatch(error.message, /@example\.invalid/);
        return true;
      },
    );
    assert.equal(calls, 0);
  }
});

test('issue-to-jira: validateSecrets rejects bad values without echoing them', () => {
  assert.throws(
    () => validateSecrets(baseEnv({ JIRA_USER_EMAIL: 'not-an-address' })),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.match(error.message, /JIRA_USER_EMAIL/);
      assert.doesNotMatch(error.message, /not-an-address/);
      return true;
    },
  );
  assert.throws(
    () => validateSecrets(baseEnv({ JIRA_BASE_URL: 'http://not-secure.example.invalid' })),
    /JIRA_BASE_URL must be an https URL/,
  );
});

test('issue-to-jira: Jira 400 fails with the status and no leaked secrets', async () => {
  const fetchImpl = (async () =>
    new Response(
      JSON.stringify({
        errorMessages: [`bad request for ${FAKE_EMAIL} with token ${FAKE_TOKEN}`],
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    )) as typeof fetch;

  await assert.rejects(
    createJiraIssue({
      baseUrl: FAKE_BASE_URL,
      email: FAKE_EMAIL,
      token: FAKE_TOKEN,
      payload: buildJiraPayload(sampleIssue),
      fetchImpl,
    }),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.match(error.message, /HTTP 400/);
      assert.doesNotMatch(error.message, /FAKE_JIRA_API_TOKEN/);
      assert.doesNotMatch(error.message, /@example\.invalid/);
      assert.doesNotMatch(error.message, new RegExp(Buffer.from(`${FAKE_EMAIL}:${FAKE_TOKEN}`).toString('base64')));
      return true;
    },
  );
});

test('issue-to-jira: DRY_RUN prints both payloads and sends nothing', async () => {
  const lines: string[] = [];
  let calls = 0;
  const fetchImpl = (async () => {
    calls += 1;
    throw new Error('fetch must not be called');
  }) as unknown as typeof fetch;

  const result = await runIssueToJira({
    env: baseEnv({ DRY_RUN: '1' }),
    fetchImpl,
    stdout: (line: string) => lines.push(line),
  });

  assert.equal(result.dryRun, true);
  assert.equal(calls, 0);
  const output = lines.join('\n');
  assert.match(output, /DRY_RUN=1: nothing was sent/);
  assert.match(output, /Jira create-issue payload/);
  assert.match(output, /GitHub comment payload/);
  assert.match(output, /Practice screen fails after sign-in/);
  assert.match(output, new RegExp(COMMENT_PREFIX));
  assert.match(output, /bearer/i);
  assert.match(output, /<GITHUB_TOKEN>/);
  assert.doesNotMatch(output, /FAKE_JIRA_API_TOKEN/);
  assert.doesNotMatch(output, /FAKE_GITHUB_TOKEN/);
  assert.doesNotMatch(output, /@example\.invalid/);
});
