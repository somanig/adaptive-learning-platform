# OpenHands automation through Jira

This is the process for OpenHands work. It replaces the old fully automated claim and next-task rules that used GitHub issue #302 or self-selection from the board.

## Manual trigger only

OpenHands is started manually by the owner only. There are no automated or scheduled OpenHands triggers anymore and the Jira poller is off.

1. **The owner starts OpenHands by hand.** There is no `@openhands` comment trigger, no 15-minute bridge and no scheduled poller. The owner decides when to start a task and starts it.
2. **Freebuff runs the rest.** Freebuff checks pull requests, runs CI, resolves conflicts where it can, merges and deploys under the owner's standing approval. Jira project `KAN` mirrors the states above.
3. **OpenHands reports on the Jira issue.** It posts a claim, short progress comments with percent complete and the next step, and a `PR ready` comment with the PR link. It uses plain Jira comments. It does not change Jira status or labels, merge a PR or deploy.
4. **Stuck work is fixed by Freebuff.** If a task stalls, Freebuff fixes small work or starts a Freebuff chat on the branch. Freebuff asks the owner only for a decision only the owner can make.

## What the owner sees

The owner does not relay messages. Freebuff sends one short update when a task starts, a PR merges, a deploy finishes or a task is stuck. Readiness stays NO-GO until the owner gives a written GO before the first real child.

## Rules that stay

- One task, one branch, one PR.
- Start from latest `main`. List hot files and any migration number in the Jira claim.
- Never edit shared docs or board files. Use roles only. Never put real names, emails, ages, answers, progress or learner data in code, Jira, commits or docs.
- Do not wait for CI, review, merge or hot-file clearance. Freebuff resolves conflicts.
- Post PR ready on the Jira issue and stop. Wait for the owner's next manual start.
