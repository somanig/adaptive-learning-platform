import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildEmailPayload,
  buildReleaseNotes,
  choosePreviousCommit,
  classifyChange,
  MissingSecretsError,
  redactPayloadForDryRun,
  runReleaseNotes,
  selectCommitRange,
  sendEmail,
  validateSecrets,
} from '../scripts/release-notes.mjs';

const BASE = '65c050a6fc55ae78a4cf5e017f41d887958da4eb';
const NEXT = '9f478b54d0c46b7117dcbfe08f3760640ad1f315';
const FAKE_KEY = 're_test_FAKE_KEY_NOT_A_REAL_SECRET';
const FAKE_TO = 'owner@example.invalid';
const FAKE_FROM = 'notes@example.invalid';

const sampleCommits = [
  {
    sha: '1111111111111111111111111111111111111111',
    subject: 'Merge pull request #410 from example/study-plan',
    body: '',
    files: ['medhora/src/components/StudyPlanBuilder.tsx'],
    pr: {
      number: 410,
      title: '[TASK-105] a student picks a focus and the engine builds the plan (#410)',
      body: 'Adds a focus picker.\nBenefit: Learners can choose a focus and get a study plan that fits it.',
    },
  },
  {
    sha: '2222222222222222222222222222222222222222',
    subject: 'TASK-043: repair broken test files',
    body: '',
    files: ['medhora/tests/leaderboard-ui.test.tsx'],
    pr: {
      number: 411,
      title: 'fix: repair broken practice route for parents',
      body: 'Fixes the broken parent screen.',
    },
  },
  {
    sha: '3333333333333333333333333333333333333333',
    subject: 'Docs: update handover notes (#412)',
    body: '',
    files: ['docs/HANDOVER.md'],
    pr: { number: 412, title: 'Docs: update handover notes', body: '' },
  },
  {
    sha: '4444444444444444444444444444444444444444',
    subject: 'chore: bump build cache',
    body: '',
    files: ['scripts/example.mjs'],
  },
  {
    sha: '5555555555555555555555555555555555555555',
    subject: 'Rate-limit ids unique (#413)',
    body: '',
    files: ['api/worker/rateLimit.ts'],
    pr: { number: 413, title: 'Rate-limit ids unique (#413)', body: 'Benefit: Admins get stable rate-limit reports.' },
  },
];

test('release notes: groups features, fixes and improvements and ignores docs and chore', () => {
  const notes = buildReleaseNotes({
    previousCommit: BASE,
    deployedCommit: NEXT,
    commits: sampleCommits,
    date: '2027-01-02',
  });

  assert.equal(notes.subject, 'MEDHORA release notes - 2027-01-02 - 9f478b5');
  assert.equal(notes.itemCount, 3);
  assert.deepEqual(
    notes.sections.map((section: { heading: string }) => section.heading),
    ['New features', 'Fixes', 'Improvements'],
  );

  const feature = notes.sections[0].items[0];
  assert.equal(feature.title, 'A student picks a focus and the engine builds the plan');
  assert.equal(feature.benefit, 'Learners can choose a focus and get a study plan that fits it.');

  const fix = notes.sections[1].items[0];
  assert.equal(fix.title, 'Repair broken practice route for parents');
  assert.match(fix.benefit, /parents/);

  const improvement = notes.sections[2].items[0];
  assert.equal(improvement.title, 'Rate-limit ids unique');
  assert.equal(improvement.benefit, 'Admins get stable rate-limit reports.');

  assert.match(notes.text, /Deploy date: 2027-01-02/);
  assert.match(notes.text, /Commit: 9f478b5/);
  assert.match(notes.text, /Live site: https:\/\/medhora\.gksomani\.workers\.dev/);
  assert.doesNotMatch(notes.text, /handover notes/i);
  assert.doesNotMatch(notes.text, /bump build cache/i);
});

test('release notes: docs-only and chore commits appear only when nothing else exists', () => {
  const docsOnly = [
    {
      sha: '6666666666666666666666666666666666666666',
      subject: 'Docs: add a deploy note (#420)',
      body: '',
      files: ['docs/HANDOVER.md', 'README.md'],
    },
    {
      sha: '7777777777777777777777777777777777777777',
      subject: 'chore: tidy workflow names',
      body: '',
      files: ['scripts/example.mjs'],
    },
  ];
  const notes = buildReleaseNotes({
    previousCommit: BASE,
    deployedCommit: NEXT,
    commits: docsOnly,
    date: '2027-01-02',
  });

  assert.equal(notes.itemCount, 2);
  assert.deepEqual(
    notes.sections.map((section: { heading: string }) => section.heading),
    ['Improvements'],
  );
  assert.match(notes.text, /Add a deploy note/);
});

test('release notes: strips HTML from titles and hints', () => {
  const result = classifyChange({
    title: 'feat: <script>alert(1)</script> safe learner view',
    body: 'Benefit: <b>Learners</b> see a clean <img src=x onerror=alert(1)> page.',
    files: ['medhora/src/App.tsx'],
  });
  assert.equal(result.category, 'new-features');
  assert.doesNotMatch(result.title, /<|>/);
  assert.doesNotMatch(result.benefit, /<|>/);
  assert.equal(result.benefit, 'Learners see a clean page.');
});

test('release notes: range comes from the cached state, then the committed seed', () => {
  const seed = JSON.stringify({ lastNotifiedCommit: BASE });
  const cached = JSON.stringify({ lastNotifiedCommit: NEXT });

  assert.equal(choosePreviousCommit({ seedState: seed }), BASE);
  assert.equal(choosePreviousCommit({ cachedState: cached, seedState: seed }), NEXT);
  assert.throws(() => choosePreviousCommit({ seedState: '{"lastNotifiedCommit":"nope"}' }), /lastNotifiedCommit/);
  assert.throws(() => choosePreviousCommit({ seedState: null }), /No release-notes state/);

  const range = selectCommitRange({ previousCommit: BASE, deployedCommit: NEXT });
  assert.equal(range.range, `${BASE}..${NEXT}`);
  assert.equal(range.hasNewCommits, true);

  const same = selectCommitRange({ previousCommit: NEXT, deployedCommit: NEXT.slice(0, 7) });
  assert.equal(same.hasNewCommits, false);
});

test('release notes: a failed, cancelled or skipped deploy sends nothing', async () => {
  for (const conclusion of ['failure', 'cancelled', 'skipped']) {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      throw new Error('fetch must not be called');
    }) as unknown as typeof fetch;
    const result = await runReleaseNotes({
      env: {
        DEPLOY_CONCLUSION: conclusion,
        DEPLOYED_COMMIT: NEXT,
        RESEND_API_KEY: FAKE_KEY,
        RELEASE_NOTES_TO: FAKE_TO,
        RELEASE_NOTES_FROM: FAKE_FROM,
      },
      fetchImpl,
      stdout: () => {},
      stderr: () => {},
    });
    assert.equal(result.sent, false);
    assert.equal(result.skipped, true);
    assert.equal(result.reason, 'deploy-not-successful');
    assert.equal(calls, 0, conclusion);
  }
});

test('release notes: missing secrets fail clearly with secret names only', async () => {
  for (const missing of ['RESEND_API_KEY', 'RELEASE_NOTES_TO', 'RELEASE_NOTES_FROM']) {
    const env: Record<string, string> = {
      DEPLOY_CONCLUSION: 'success',
      DEPLOYED_COMMIT: NEXT,
      RESEND_API_KEY: FAKE_KEY,
      RELEASE_NOTES_TO: FAKE_TO,
      RELEASE_NOTES_FROM: FAKE_FROM,
    };
    delete env[missing];

    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      throw new Error('fetch must not be called');
    }) as unknown as typeof fetch;

    await assert.rejects(
      runReleaseNotes({ env, fetchImpl, stdout: () => {}, stderr: () => {} }),
      (error: unknown) => {
        assert.ok(error instanceof MissingSecretsError);
        assert.match(error.message, new RegExp(missing));
        assert.doesNotMatch(error.message, /re_test_FAKE/);
        assert.doesNotMatch(error.message, /@example\.invalid/);
        return true;
      },
    );
    assert.equal(calls, 0);
  }
});

test('release notes: validateSecrets rejects a bad recipient without echoing it', () => {
  assert.throws(
    () =>
      validateSecrets({
        RESEND_API_KEY: FAKE_KEY,
        RELEASE_NOTES_TO: 'not-an-address',
        RELEASE_NOTES_FROM: FAKE_FROM,
      }),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.match(error.message, /RELEASE_NOTES_TO/);
      assert.doesNotMatch(error.message, /not-an-address/);
      return true;
    },
  );
});

test('release notes: Resend payload shape and request are correct', async () => {
  const notes = buildReleaseNotes({
    previousCommit: BASE,
    deployedCommit: NEXT,
    commits: sampleCommits,
    date: '2027-01-02',
  });
  const payload = buildEmailPayload({ notes, to: FAKE_TO, from: FAKE_FROM });

  assert.deepEqual(Object.keys(payload).sort(), ['from', 'subject', 'text', 'to']);
  assert.deepEqual(payload.to, [FAKE_TO]);
  assert.equal(payload.from, FAKE_FROM);
  assert.equal(payload.subject, 'MEDHORA release notes - 2027-01-02 - 9f478b5');
  assert.equal(payload.html, undefined);

  let captured: { url: string; options: any } | null = null;
  const fetchImpl = (async (url: string | URL | Request, options?: RequestInit) => {
    captured = { url: String(url), options };
    return new Response(JSON.stringify({ id: 'email_fake_123' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const response = await sendEmail({ apiKey: FAKE_KEY, payload, fetchImpl });
  assert.equal(response.id, 'email_fake_123');
  assert.ok(captured);
  const request = captured as { url: string; options: any };
  assert.equal(request.url, 'https://api.resend.com/emails');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.headers.Authorization, `Bearer ${FAKE_KEY}`);
  assert.equal(request.options.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(request.options.body), payload);
});

test('release notes: Resend error does not leak the API key', async () => {
  const payload = {
    from: FAKE_FROM,
    to: [FAKE_TO],
    subject: 'MEDHORA release notes - 2027-01-02 - 9f478b5',
    text: 'body',
  };
  const fetchImpl = (async () =>
    new Response(JSON.stringify({ message: `bad key ${FAKE_KEY}` }), { status: 401 })) as typeof fetch;
  await assert.rejects(sendEmail({ apiKey: FAKE_KEY, payload, fetchImpl }), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /HTTP 401/);
    assert.doesNotMatch(error.message, /re_test_FAKE_KEY_NOT_A_REAL_SECRET/);
    return true;
  });
});

test('release notes: DRY_RUN prints notes and redacted payload without sending', async () => {
  const lines: string[] = [];
  let calls = 0;
  const fetchImpl = (async () => {
    calls += 1;
    throw new Error('fetch must not be called');
  }) as unknown as typeof fetch;
  const writes: Array<{ path: string; content: string }> = [];

  const result = await runReleaseNotes({
    env: {
      DEPLOY_CONCLUSION: 'success',
      DEPLOYED_COMMIT: NEXT,
      DRY_RUN: '1',
      RELEASE_NOTES_TO: FAKE_TO,
      RELEASE_NOTES_FROM: FAKE_FROM,
      RESEND_API_KEY: FAKE_KEY,
      RELEASE_NOTES_DATE: '2027-01-02',
    },
    fetchImpl,
    collectCommits: () => sampleCommits,
    readState: (path: string) =>
      path === '.github/release-notes-state.json' ? JSON.stringify({ lastNotifiedCommit: BASE }) : null,
    writeState: (path: string, content: string) => {
      writes.push({ path, content });
    },
    stdout: (line: string) => lines.push(line),
    stderr: () => {},
  });

  assert.equal(result.sent, false);
  assert.equal(result.dryRun, true);
  assert.equal(calls, 0);
  assert.equal(writes.length, 0);
  const output = lines.join('\n');
  assert.match(output, /New features/);
  assert.match(output, /Live site: https:\/\/medhora\.gksomani\.workers\.dev/);
  assert.match(output, /<RELEASE_NOTES_TO>/);
  assert.doesNotMatch(output, /owner@example\.invalid/);
  assert.doesNotMatch(output, /re_test_FAKE_KEY_NOT_A_REAL_SECRET/);

  const payload = buildEmailPayload({
    notes: result.notes,
    to: FAKE_TO,
    from: FAKE_FROM,
  });
  const redacted = redactPayloadForDryRun({ payload });
  assert.deepEqual(redacted.to, ['<RELEASE_NOTES_TO>']);
  assert.equal(redacted.from, '<RELEASE_NOTES_FROM>');
});

test('release notes: successful send advances the cached state and skips the next repeat', async () => {
  let sentBody: any = null;
  const fetchImpl = (async (url: string | URL | Request, options?: RequestInit) => {
    if (String(url) === 'https://api.resend.com/emails') {
      sentBody = JSON.parse(String(options?.body ?? '{}'));
      return new Response(JSON.stringify({ id: 'email_fake_456' }), { status: 200 });
    }
    return new Response('[]', { status: 200 });
  }) as typeof fetch;

  const writes: Array<{ path: string; content: string }> = [];
  const result = await runReleaseNotes({
    env: {
      DEPLOY_CONCLUSION: 'success',
      DEPLOYED_COMMIT: NEXT,
      RESEND_API_KEY: FAKE_KEY,
      RELEASE_NOTES_TO: FAKE_TO,
      RELEASE_NOTES_FROM: FAKE_FROM,
      RELEASE_NOTES_DATE: '2027-01-02',
    },
    fetchImpl,
    collectCommits: () => sampleCommits,
    readState: (path: string) =>
      path === '.github/release-notes-state.json' ? JSON.stringify({ lastNotifiedCommit: BASE }) : null,
    writeState: (path: string, content: string) => {
      writes.push({ path, content });
    },
    now: () => new Date('2027-01-02T10:00:00.000Z'),
    stdout: () => {},
    stderr: () => {},
  });

  assert.equal(result.sent, true);
  assert.equal(sentBody.to[0], FAKE_TO);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].path, '.release-notes/state.json');
  const saved = JSON.parse(writes[0].content);
  assert.equal(saved.lastNotifiedCommit, NEXT);

  const repeat = await runReleaseNotes({
    env: {
      DEPLOY_CONCLUSION: 'success',
      DEPLOYED_COMMIT: NEXT,
      RESEND_API_KEY: FAKE_KEY,
      RELEASE_NOTES_TO: FAKE_TO,
      RELEASE_NOTES_FROM: FAKE_FROM,
    },
    fetchImpl,
    collectCommits: () => {
      throw new Error('collectCommits must not run for an unchanged commit');
    },
    readState: (path: string) =>
      path === '.release-notes/state.json' ? writes[0].content : JSON.stringify({ lastNotifiedCommit: BASE }),
    writeState: () => {},
    stdout: () => {},
    stderr: () => {},
  });
  assert.equal(repeat.sent, false);
  assert.equal(repeat.reason, 'no-new-commits');
});
