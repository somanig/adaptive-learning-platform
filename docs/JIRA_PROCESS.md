# Jira management process

Project: **medhora** (key `KAN`) at https://gksomani.atlassian.net.

Jira is the owner's live view of open work. The repository stays the source of truth for agents: `docs/tasks/ASSIGNMENTS.md` for assignments and `docs/tasks/ROADMAP_TASKS.md` plus the task docs for the full task block.

## What is in Jira

One Jira task for each open roadmap task, plus the owner gate TASK-066. Done tasks (TASK-001 to 037, 040 to 042, 044 to 049, 051 to 055, 057 to 062, 064 to 065, 067 to 069, 077, 079 to 081, 086, 090, 093 to 094, 106, 115 to 118 and the donations work) are not loaded; they stay in the repository history.

Jira keys TASK-001 to TASK-003 are the template examples. They are not part of this process.

## Status and what it means

| Jira status | Meaning | Who moves it |
| --- | --- | --- |
| To Do | Assigned, not started. A `blocked-by-...` label means a prerequisite is not merged yet. A `ready` label means it can start now. | Freebuff sets at load and when a prerequisite merges |
| In Progress | OpenHands started from the `@openhands` trigger and posted a claim comment on the Jira issue. | Freebuff when the start comment appears |
| In Review | Pull request is open for this task. | Freebuff when the PR opens |
| Done | PR is merged on main, CI is green and any deploy is checked. | Freebuff after merge and deploy check |

OpenHands works in Jira through its Jira integration. Freebuff posts the `@openhands` trigger on the Jira issue. OpenHands posts its claim, progress with percent complete and next step, and PR links on the same issue. Freebuff moves status and labels. Issue #302 is retired for claims and status. See `docs/OPENHANDS_AUTOMATION.md`.

## Labels

- `openhands`: the task is in the OpenHands queue.
- `owner`: the task is an owner account action (TASK-066 only).
- `batch-2`, `batch-3`, `batch-4`, `batch-5`, `moved`: which queue batch the task came from.
- `ready`: all prerequisites are merged. The task can start now.
- `blocked-by-TASK-xxx`: a prerequisite is not merged. Freebuff removes this label and adds `ready` when the prerequisite merges.
- `blocker`: the task opens other work.
- `gate`: safety or privacy gate before any real child uses the product.

## Priority

- Highest: TASK-038. It opens TASK-071 and TASK-072, and through those most of batch five.
- High: TASK-050, TASK-085, TASK-043 and TASK-066. These are safety gates or pilot retirement.
- Medium: every other task.

## Freebuff update rules

1. Take the next task from the small active queue. Post one `@openhands` comment on its Jira issue with the task, branch and main commit. Tell OpenHands to post all progress and PR links on that Jira issue, with percent complete and the next step.
2. When OpenHands posts its start comment, set the task to In Progress and add the conversation link.
3. When a PR opens or OpenHands posts `PR ready`, mark draft PRs ready, set the task to In Review and add the PR link.
4. Merge green PRs. Set the task to Done with the merge commit, deploy when code changed, and check health and the new bundle.
5. For each waiting task whose last prerequisite merged, remove the `blocked-by-...` label, add `ready`, post a comment, then trigger it with `@openhands` when it enters the active queue.
6. Keep `docs/tasks/ASSIGNMENTS.md` and Jira in step at milestones. OpenHands may comment on Jira but never changes status or labels.

## Open task map

Live status is in Jira. This map shows where each task started. The claim and automation rules are in `docs/OPENHANDS_AUTOMATION.md`.

| Task | Jira | Batch | State at load |
| --- | --- | --- | --- |
| TASK-076 | KAN-4 | batch-2 | ready |
| TASK-082 | KAN-5 | batch-2 | ready |
| TASK-083 | KAN-6 | batch-2 | ready |
| TASK-084 | KAN-7 | batch-2 | ready |
| TASK-105 | KAN-8 | batch-2 | ready |
| TASK-119 | KAN-9 | batch-2 | ready |
| TASK-078 | KAN-10 | batch-2 | ready |
| TASK-085 | KAN-11 | batch-3 | ready |
| TASK-089 | KAN-12 | batch-3 | ready |
| TASK-091 | KAN-13 | batch-3 | blocked by TASK-082 |
| TASK-092 | KAN-14 | batch-3 | ready |
| TASK-097 | KAN-15 | batch-3 | ready |
| TASK-101 | KAN-16 | batch-3 | ready |
| TASK-109 | KAN-17 | batch-3 | blocked by TASK-083 |
| TASK-120 | KAN-18 | batch-3 | blocked by TASK-119 |
| TASK-087 | KAN-19 | batch-3 | ready |
| TASK-108 | KAN-20 | batch-3 | blocked by TASK-078 |
| TASK-098 | KAN-21 | batch-4 | ready |
| TASK-102 | KAN-22 | batch-4 | ready |
| TASK-104 | KAN-23 | batch-4 | blocked by TASK-073 |
| TASK-095 | KAN-24 | batch-4 | blocked by TASK-073 |
| TASK-096 | KAN-25 | batch-4 | blocked by TASK-095 |
| TASK-100 | KAN-26 | batch-4 | blocked by TASK-095 |
| TASK-103 | KAN-27 | batch-4 | blocked by TASK-096 |
| TASK-099 | KAN-28 | batch-4 | blocked by TASK-095 and TASK-100 |
| TASK-070 | KAN-29 | batch-5 | blocked by TASK-072 |
| TASK-071 | KAN-30 | batch-5 | blocked by TASK-038 |
| TASK-072 | KAN-31 | batch-5 | blocked by TASK-038 |
| TASK-073 | KAN-32 | batch-5 | blocked by TASK-070 |
| TASK-074 | KAN-33 | batch-5 | blocked by TASK-073 |
| TASK-075 | KAN-34 | batch-5 | blocked by TASK-074 |
| TASK-088 | KAN-35 | batch-5 | blocked by TASK-073 |
| TASK-107 | KAN-36 | batch-5 | blocked by TASK-072 |
| TASK-110 | KAN-37 | batch-5 | blocked by TASK-073 |
| TASK-111 | KAN-38 | batch-5 | blocked by TASK-110 |
| TASK-112 | KAN-39 | batch-5 | blocked by TASK-111 |
| TASK-113 | KAN-40 | batch-5 | blocked by TASK-085 |
| TASK-114 | KAN-41 | batch-5 | blocked by TASK-085 |
| TASK-121 | KAN-42 | batch-5 | blocked by TASK-050 |
| TASK-038 | KAN-43 | moved | ready, key blocker |
| TASK-039 | KAN-44 | moved | ready |
| TASK-050 | KAN-45 | moved | ready |
| TASK-043 | KAN-46 | moved | ready |
| TASK-068 | KAN-47 | moved | ready |
| TASK-066 | KAN-48 | owner | owner action |

Count at load: 45 open tasks. 21 ready now (20 OpenHands tasks plus the owner gate), 24 blocked on prerequisites.

## Release notes after a production deploy

Workflow `.github/workflows/medhora-release-notes.yml` (`Medhora Release Notes`) runs on `workflow_run` when `Medhora Production Deploy` (`medhora-deploy.yml`) completes. The job runs only when that deploy concluded with `success`. A failed, cancelled or skipped deploy sends no notes. The deploy workflow and its `production` environment approval are not changed.

The job runs `node scripts/release-notes.mjs`. It takes first-parent commits on `main` from the previous noted deploy commit to the deployed commit. It groups items under **New features**, **Fixes** and **Improvements**, with one plain benefit line per item. A pull request or commit body can give that line with `Benefit: <one line>`. Otherwise the script makes a short line from the title. Docs-only and chore commits are ignored unless nothing else exists. The notes include the deploy date, the short commit and the live URL `https://medhora.gksomani.workers.dev`.

The email goes through the Resend HTTP API (`POST https://api.resend.com/emails`). Add these three GitHub Actions secrets (names only):

- `RESEND_API_KEY`: API key from the mail provider account.
- `RELEASE_NOTES_TO`: the owner's recipient address. It is never in the repository.
- `RELEASE_NOTES_FROM`: a sender address verified in the mail provider account.

If a secret is missing, the release-notes job fails with a clear message that names the missing secret. The deploy job is not changed. No secret value or real address is printed.

State: `.github/release-notes-state.json` is the committed seed with the last known deployed commit. Each successful send saves the new state in the GitHub Actions cache `medhora-release-notes-state-*`, and the next run restores it. If a send fails, the state does not move, so the next successful deploy covers the missed commits. Do not print or commit real addresses.

Test locally without sending mail:

```bash
DRY_RUN=1 DEPLOYED_COMMIT=$(git rev-parse main) node scripts/release-notes.mjs
```

`DRY_RUN=1` prints the notes and the email payload with sender and recipient redacted, and calls no mail API. To change the recipient later, update the GitHub Actions secret `RELEASE_NOTES_TO`. No code or docs change is needed.

## GitHub issue to Jira bridge

Workflow `.github/workflows/issue-to-jira.yml` runs when a new GitHub issue is opened (`issues`, type `opened`). It runs `node scripts/issue-to-jira.mjs` with built-in `fetch`, no Jira SDK and no third-party package. The job has only `contents: read` and `issues: write`.

The script first reads the GitHub issue comments. If a comment already has a Jira key (for example `KAN-51`), it skips the run, so a replay does not create a second Jira issue. If there is no key, it creates one Jira issue in project `KAN` (project id `10001`, issue type `Task`). The summary is the GitHub issue title. The description is the issue body plus a line with the repository and issue number. GitHub labels become short valid Jira labels, at most six. The script then comments the Jira key and browse URL on the GitHub issue. The comment starts with a clear robot marker so readers know a machine wrote it. The script never closes or edits the GitHub issue. It never posts an `@openhands` comment and never starts an agent.

Add these three GitHub Actions secrets (names only):

- `JIRA_BASE_URL`: the Jira site URL, `https://gksomani.atlassian.net`.
- `JIRA_USER_EMAIL`: the Atlassian account email for the API user.
- `JIRA_API_TOKEN`: the Atlassian API token for that account.

If a secret is missing, the job fails with a message that names the missing secret. If Jira returns an error, the job fails with a message that names the HTTP status. The script never prints the email, the token or the basic auth value.

Test locally without sending anything:

```bash
DRY_RUN=1 node scripts/issue-to-jira.mjs
```

`DRY_RUN=1` prints the Jira create-issue payload and the GitHub comment payload (with the token redacted) and calls no API. To test with a real issue shape, set `GITHUB_REPOSITORY`, `ISSUE_NUMBER`, `ISSUE_TITLE`, `ISSUE_BODY`, `ISSUE_LABELS` (JSON array) and `ISSUE_HTML_URL` together with `DRY_RUN=1`.

To change the Jira project later, update the constants `JIRA_PROJECT_KEY` and `JIRA_PROJECT_ID` in `scripts/issue-to-jira.mjs` (and the issue type if needed). The key is also used to find existing comments for idempotency. Do not change the secrets for a project change.
