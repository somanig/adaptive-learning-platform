# CL1 work loop

This page sets how the Claude worker called CL1 and Buffy pass work to each other. It mirrors `docs/gpt1/PROTOCOL.md`.

## Roles

- Gopal sends the words `CL1 go` to CL1 to start the open task.
- CL1 does the task and opens a pull request.
- CL1 writes its report into `docs/cl1/REPORT.md` inside that same branch, so the report travels with the code. CL1 also shows the same report text and the pull request link in its own reply.
- Gopal tells Buffy `CL1 done` when CL1 has finished and he has read the reply.
- Buffy reads `docs/cl1/REPORT.md` from the pull request, checks the work, fixes small problems, merges, deploys, and writes the next task into `docs/AGENT_TASKS.md`.
- Buffy then tells Gopal the words to send to CL1 for the next task: `CL1 go`.

## For CL1, on every task

1. Read the open task in `docs/AGENT_TASKS.md` whose Agent line names claude (CL1).
2. Read `docs/ARCHITECTURE.md` for the section named in the task. Never change that file.
3. Do the work on a new branch `agent/cl1/task-NNN` from `main` and open one pull request to `main`.
4. Replace the whole of `docs/cl1/REPORT.md` in that branch with a report for this one task, using the headings in the file.
5. Put the pull request number, the branch, the files changed, the checks run and their results in the report.
6. Show the same report text and the pull request link in the final reply, then stop. Do not merge. Do not edit another task. Do not write the next task.
7. If the work is blocked, still replace `docs/cl1/REPORT.md` in a pull request, say what blocked it, and stop.

## Rules that apply to every CL1 task

- Work only inside the scope of the task.
- Never put real names, emails, ages, answers, progress or any learner data in git. The repo is public. Sample data stays made up.
- Never commit secret keys or `.env` files.
- Open pull requests and commits under the one GitHub account named in the task.
- Do not switch off or bypass the `CI gate` check.
- Do not run migrations on production by hand. Only the deploy script does that.

## For Buffy, on the words `CL1 done`

1. Find the newest pull request from CL1 and open `docs/cl1/REPORT.md` in it.
2. Read only the block for the task named in the report.
3. Check the report against the pull request: the files, the checks, the test results.
4. If the work is good, merge, deploy when code changed, and mark the task done on the board.
5. If the work is small and broken, fix it. If it needs a decision from Gopal or lost a key part, send it back to CL1 with a short note.
6. Write the next task into `docs/AGENT_TASKS.md`, then tell Gopal the words to send to CL1 (`CL1 go`).

## If the report is missing

A report that is not in the repository cannot be read by Buffy. If CL1 cannot commit the file, Gopal can paste the file text into the Buffy chat instead.
