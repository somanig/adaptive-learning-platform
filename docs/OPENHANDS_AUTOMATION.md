# OpenHands automation through Jira

This is the single process for OpenHands work. It replaces the old claim and next-task rules that used GitHub issue #302 or self-selection from the board.

## One path, fully automated

1. **Freebuff owns the queue.** Freebuff takes ready tasks from Jira project `KAN` in a small active queue. It posts one comment on the Jira issue that starts with `@openhands`. The comment names the task, the branch and the main commit.
2. **OpenHands starts only from that trigger.** OpenHands starts only when Freebuff posts `@openhands` on a Jira issue. It does not start from the `openhands` label alone, does not watch issue #302 and does not pick tasks on its own.
3. **OpenHands reports on the same Jira issue.** It posts a claim, a short progress comment with percent complete and the next step, and a PR ready comment with the PR link. It also posts `Blocked` or `Fixed` when needed. It uses plain Jira comments. It does not change Jira status or labels, merge a PR or deploy.
4. **Freebuff runs the rest.** A 15-minute bridge reads Jira comments and GitHub PRs. It moves the issue from To Do to In Progress to In Review to Done, marks draft PRs ready, merges green PRs, resolves conflicts or fixes small failures, deploys under the owner's standing approval, checks health, releases blocked Jira tasks and triggers the next task with `@openhands`.
5. **Stuck work is fixed by Freebuff.** If OpenHands does not reply to a trigger in 10 minutes, Freebuff retries once. If the task still has no progress for 20 minutes or the same CI failure twice, Freebuff fixes small work or starts a Freebuff chat on the branch. Freebuff asks the owner only for a decision only the owner can make.

## What the owner sees

The owner does not relay messages. Freebuff sends one short update when a task starts, a PR merges, a deploy finishes or a task is stuck. Readiness stays NO-GO until the owner gives a written GO before the first real child.

## Rules that stay

- One task, one branch, one PR.
- Start from latest `main`. List hot files and any migration number in the Jira claim.
- Never edit shared docs or board files. Use roles only. Never put real names, emails, ages, answers, progress or learner data in code, Jira, commits or docs.
- Do not wait for CI, review, merge or hot-file clearance. Freebuff resolves conflicts.
- Post PR ready on the Jira issue and stop. Wait for the next `@openhands` trigger from Freebuff.
