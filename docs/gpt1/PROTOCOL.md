# gpt1 work loop

This page sets how the ChatGPT worker called gpt1 and Buffy pass work to each other.

## Roles

- Gopal sends the word `go` to gpt1 to start the open task.
- gpt1 does the task and opens a pull request.
- gpt1 writes its report into `docs/gpt1/REPORT.md` inside that same branch, so the report travels with the code.
- Gopal sends the word `gpt1` to Buffy when gpt1 is done.
- Buffy reads `docs/gpt1/REPORT.md` from the pull request, checks the work, fixes small problems, merges, deploys, and writes the next task.

## For gpt1, on every task

1. Read the open task in `docs/AGENT_TASKS.md`.
2. Do the work on a new branch from `main` and open a pull request.
3. Replace the whole of `docs/gpt1/REPORT.md` in that branch with a report for this one task, using the headings in the file.
4. Put the pull request number in the report.
5. Stop there. Do not merge. Do not write the next task.
6. If the work is blocked, still replace `docs/gpt1/REPORT.md` in a pull request and say what blocked it.

## For Buffy, on the word `gpt1`

1. Find the newest pull request from gpt1 and open `docs/gpt1/REPORT.md` in it.
2. Read only the block for the task named in the report.
3. Check the report against the pull request: the files, the checks, the test results.
4. If the work is good, merge, deploy when code changed, and mark the task done on the board.
5. If the work is small and broken, fix it. If it needs a decision from Gopal or lost a key part, send it back to gpt1 with a short note.
6. Write the next task into `docs/AGENT_TASKS.md`, then tell Gopal the one word to send to gpt1 (`go`).

## If the report is missing

A report that is not in the repository cannot be read by Buffy. If gpt1 cannot commit the file, Gopal can paste the file text into the Buffy chat instead.
