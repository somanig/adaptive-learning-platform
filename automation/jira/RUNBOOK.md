# Jira issue-to-PR automation — runbook

Everything here is ready except two values only the owner can supply: the Atlassian
account email and the API token. Nothing has been uploaded, created or dispatched.

Site: `https://gksomani.atlassian.net` · Project: `KAN` · Repo: `somanig/adaptive-learning-platform`

## Files

| File | Purpose |
| --- | --- |
| `main.py` | The poller. Skill script plus three local additions: `jira_project`, `comment_prefix`, `extra_instructions` |
| `config.json` | Configuration for this project. `jira_email` still needs filling in |
| `jira-issue-to-pr.tar.gz` | Packaged upload |
| `bootstrap.sh` | One command: rebuild everything from the skill cache, upload, create, dispatch, verify |
| `deploy.sh` | Upload + create from an existing tarball, keeping the automation id in `automation-id.txt` |

Rebuild the tarball after any edit:

```bash
WORK=$(mktemp -d) && cp main.py config.json "$WORK"/ && tar -czf jira-issue-to-pr.tar.gz -C "$WORK" .
python3 -m py_compile main.py
```

## What the poller does each run

1. JQL `project = "KAN" AND labels = "create-pr" AND statusCategory != Done`.
2. Skips anything already in the KV store `processed_keys`, and anything whose `updated`
   timestamp predates `first_run_at` (set on the very first run, which dispatches nothing).
3. Starts one agent conversation per new issue, up to `max_new_per_run` (3).
4. Comments on the issue: the disclosure line, then `I'm on it: <conversation URL>`.

The conversation clones the repository named in the ticket body, branches, implements,
runs the repo checks, and opens a pull request. It is told never to merge or deploy.

## Before you deploy

1. **Create the API token.** id.atlassian.com → Security → Create and manage API tokens.
2. **Store it as an OpenHands secret** named `JIRA_CLOUD_KEY` (Settings → Secrets), next
   to the existing `GITHUB_TOKEN`. Do not paste it into a chat.
3. **Fill in `jira_email`** in `config.json`, rebuild the tarball.
4. **Create the label** `create-pr` in project `KAN` (Project settings → Labels), or
   apply it to one issue.

## Deploy

Run these where the automation API accepts your key — a cloud conversation, not the
project sandbox (the sandbox key is rejected with `Invalid or expired API key`).

```bash
export OPENHANDS_HOST="https://app.all-hands.dev"
export AUTH_HEADER="Authorization: Bearer $OPENHANDS_API_KEY"

TARBALL_PATH=$(curl -s -X POST \
  "${OPENHANDS_HOST}/api/automation/v1/uploads?name=jira-issue-to-pr" \
  -H "$AUTH_HEADER" -H "Content-Type: application/gzip" \
  --data-binary @jira-issue-to-pr.tar.gz \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['tarball_path'])")

curl -s -X POST "${OPENHANDS_HOST}/api/automation/v1" \
  -H "$AUTH_HEADER" -H "Content-Type: application/json" \
  -d "{
    \"name\": \"Jira KAN issue-to-PR Poller\",
    \"trigger\": {\"type\": \"cron\", \"schedule\": \"*/5 * * * *\", \"timezone\": \"UTC\"},
    \"tarball_path\": \"$TARBALL_PATH\",
    \"entrypoint\": \"python3 main.py\",
    \"timeout\": 540
  }" | python3 -m json.tool
```

Save the returned `id`.

## Verify

```bash
# 1. First dispatch only records the baseline; it should complete with no conversation
curl -s -X POST "${OPENHANDS_HOST}/api/automation/v1/<ID>/dispatch" -H "$AUTH_HEADER"

# 2. Run status
curl -s "${OPENHANDS_HOST}/api/automation/v1/<ID>/runs?limit=1" -H "$AUTH_HEADER" \
  | python3 -c "import sys,json; r=json.load(sys.stdin)['runs'][0]; print(r['status'], r.get('error_detail'))"

# 3. Live test: add create-pr to a KAN issue whose body names the repo, wait one
#    poll interval, then check for the Jira comment and the pull request.
```

## Pause, change or remove

```bash
curl -s -X PATCH "${OPENHANDS_HOST}/api/automation/v1/<ID>" -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" -d '{"enabled": false}'     # pause
curl -s -X DELETE "${OPENHANDS_HOST}/api/automation/v1/<ID>" -H "$AUTH_HEADER"  # remove
```

Updating `main.py` or `config.json`: rebuild the tarball, upload it, then
`PATCH /api/automation/v1/<ID>` with `{"tarball_path": "<NEW_PATH>"}`.

## Known limits

- Dedupe compares each issue's whole `updated` timestamp, so an old issue that already
  carried `create-pr` and is then edited can slip through once. Keep the label for PR
  creation only.
- A processed key is never dispatched again, even if the label is re-applied. Re-trigger
  by clearing the KV state or recreating the automation.
- No repository in the ticket body means no pull request: the agent writes
  `jira/<KEY>/notes.md` in a scratch workspace instead and says so.
- Polling, not webhooks, so no Jira admin is needed. Latency is up to one interval.
