#!/usr/bin/env bash
# One command that builds and deploys the Jira KAN issue-to-PR automation.
#
# Run it where OPENHANDS_API_KEY is a key the automation service accepts:
#   bash bootstrap.sh --dry-run   # build and package only, no network
#   bash bootstrap.sh             # build, upload, create, dispatch once, verify
#
# The poller script comes from the public skill cache, so nothing has to be copied in.
set -euo pipefail

HERE=$(cd "$(dirname "$0")" && pwd)
SKILL="$HERE/main.py"
WORK=$(mktemp -d)
cd "$WORK"
cp "$SKILL" main.py

if ! grep -q 'EXTRA_INSTRUCTIONS = _cfg' main.py; then
python3 - <<'PATCH'
import pathlib
p = pathlib.Path("main.py"); s = p.read_text()

s = s.replace('JIRA_LABEL         = _cfg.get("jira_label", "create-pr")',
'''JIRA_LABEL         = _cfg.get("jira_label", "create-pr")''')

anchor = 'JIRA_LABEL         = _cfg.get("jira_label", "create-pr")\n'
assert anchor in s
s = s.replace(anchor, anchor + '''JIRA_PROJECT       = _cfg.get("jira_project")
JIRA_JQL           = _cfg.get("jira_jql")
COMMENT_PREFIX     = _cfg.get("comment_prefix")
EXTRA_INSTRUCTIONS = _cfg.get("extra_instructions")
''', 1)

old_base = '''JIRA_CLOUD_ID      = _cfg["jira_cloud_id"] if JIRA_MCP_SERVER else None
JIRA_BASE_URL      = None if JIRA_MCP_SERVER else _cfg["jira_base_url"].rstrip("/")'''
assert old_base in s
s = s.replace(old_base, '''JIRA_CLOUD_ID      = _cfg.get("jira_cloud_id")
if JIRA_MCP_SERVER:
    JIRA_BASE_URL = None
elif JIRA_CLOUD_ID:
    JIRA_BASE_URL = f"https://api.atlassian.com/ex/jira/{JIRA_CLOUD_ID}"
else:
    JIRA_BASE_URL = _cfg["jira_base_url"].rstrip("/")''')

old_jql = '''    search = {
        "jql":        f'labels = "{JIRA_LABEL}" AND statusCategory != Done','''
assert old_jql in s
s = s.replace(old_jql, '''    if JIRA_JQL:
        jql = JIRA_JQL
    else:
        jql = f'labels = "{JIRA_LABEL}" AND statusCategory != Done'
        if JIRA_PROJECT:
            jql = f'project = "{JIRA_PROJECT}" AND {jql}'
    search = {
        "jql":        jql,''')

old_tail = """6. Print the {git['short']} URL when done.
{git['delivery']}\"\"\""""
assert old_tail in s
s = s.replace(old_tail, old_tail + """
        if EXTRA_INSTRUCTIONS:
            prompt = f"{prompt}\\n\\n{EXTRA_INSTRUCTIONS.strip()}\\n\"""")

old_comment = '''        post_jira_comment(key, auth_header, f"I'm on it: {conv_url}")'''
assert old_comment in s
s = s.replace(old_comment, '''        comment = f"I'm on it: {conv_url}"
        if COMMENT_PREFIX:
            comment = f"{COMMENT_PREFIX.strip()}\\n\\n{comment}"
        post_jira_comment(key, auth_header, comment)''')

p.write_text(s)
print("patched main.py")
PATCH
else
  echo "main.py already patched, skipping edits"
fi

cat > config.json <<'JSON'
{
  "jira_base_url": "https://gksomani.atlassian.net",
  "jira_cloud_id": "6238bfb5-ab12-40da-8b99-c26a0dd3f033",
  "jira_email": "gksomani@gmail.com",
  "jira_token_secret": "JIRA_CLOUD_KEY",
  "jira_project": "KAN",
  "jira_label": "create-pr",
  "jira_jql": "project = \"KAN\" AND comment ~ \"/build\" AND statusCategory != Done",
  "max_new_per_run": 3,
  "git_provider": "github",
  "comment_prefix": "This comment was created by an AI agent (OpenHands) on behalf of the project owner.",
  "extra_instructions": "Repo rules for this organisation. They override your defaults.\n- Open a pull request only. Never merge it, never enable auto-merge, never deploy, never push to main.\n- Base the branch on the latest main and name it `agent/openhands/<jira-key-lower>-<short-slug>`.\n- Title the pull request `<JIRA-KEY>: <short summary>`.\n- Before opening the pull request run and fix: `npm run lint`, `npm run question-bank:validate-drafts`, `npm run build`, `npm run test`, and every `tests/*.test.ts`. For MEDHORA screen changes also run `npm --prefix medhora run build` and `npm run test:e2e:medhora`.\n- Never use real names, emails, ages or learner data. Synthetic sample ids only.\n- Guardian and child-safety code must not touch Firestore or Firebase.\n- Turso is the only application database.\n- Keep one job per file and aim for 500 lines or fewer.\n- If a dependency blocks the work, say exactly what is missing in the pull request body instead of substituting a placeholder.\n- End the pull request body with a short `Tested` list of the commands you actually ran."
}
JSON

python3 -m py_compile main.py
python3 -c "import json;json.load(open('config.json'))"
tar -czf jira-issue-to-pr.tar.gz main.py config.json
echo "packaged $(pwd)/jira-issue-to-pr.tar.gz"

if [ "${1:-}" = "--dry-run" ]; then
  tar -tzf jira-issue-to-pr.tar.gz
  echo "dry run: built and packaged, no network calls made"
  exit 0
fi

HOST="${OPENHANDS_HOST:-https://app.all-hands.dev}"
: "${OPENHANDS_API_KEY:?OPENHANDS_API_KEY must be set and valid for the automation service}"
AUTH="Authorization: Bearer ${OPENHANDS_API_KEY}"
pick() { python3 -c "import sys,json;d=json.load(sys.stdin);print(d$1)"; }

echo "uploading"
TARBALL_PATH=$(curl -sS -X POST "${HOST}/api/automation/v1/uploads?name=jira-issue-to-pr" \
  -H "$AUTH" -H "Content-Type: application/gzip" \
  --data-binary @jira-issue-to-pr.tar.gz | pick "['tarball_path']")
echo "  $TARBALL_PATH"

echo "creating"
ID=$(curl -sS -X POST "${HOST}/api/automation/v1" \
  -H "$AUTH" -H "Content-Type: application/json" \
  -d "{\"name\": \"Jira KAN issue-to-PR Poller\",
       \"trigger\": {\"type\": \"cron\", \"schedule\": \"*/5 * * * *\", \"timezone\": \"UTC\"},
       \"tarball_path\": \"$TARBALL_PATH\",
       \"entrypoint\": \"python3 main.py\",
       \"timeout\": 540}" | pick "['id']")
echo "  automation id: $ID"

echo "dispatching one verification run"
curl -sS -X POST "${HOST}/api/automation/v1/${ID}/dispatch" -H "$AUTH" >/dev/null
sleep 30
curl -sS "${HOST}/api/automation/v1/${ID}/runs?limit=1" -H "$AUTH" \
  | python3 -c "import sys,json;r=json.load(sys.stdin)['runs'][0];print('run:',r['status'],r.get('error_detail') or '')"
echo "done. automation id $ID"
