# Coding rules

These rules bind every person and agent that changes this repository. **Must** means the pull request is not ready until the rule is met. `docs/ARCHITECTURE.md` wins if the two disagree.

## 1. Files

- F1. One job per file. If you need "and" to describe it, split it.
- F2. Aim for 500 lines or fewer per file. 1200 is the limit.
- F3. A file may pass 1200 lines only as an exception. The report must give its purpose and why it cannot be split.
- F4. A file already over 500 lines must not grow without a reason in the report. One already over 1200 must not grow without an F3 exception.
- F5. Generated files, data files and lock files are exempt from F1 to F4. Never edit a generated file by hand.
- F6. Tests live in their own files, never inside source files.
- F7. No padding, dead code, commented-out code or copied blocks. Reuse or extract shared code.

## 2. Structure

- M1. Put code in the module that owns it, as listed in `docs/ARCHITECTURE.md` section 4.1: `auth`, `content`, `practice`, `learning`, `guardian`, `admin`, `tutor`, or shared.
- M2. Each module exposes its own routes and data access.
- M3. A module calls another through its internal functions. It never reads another module's tables.
- M4. Shared holds only code that serves several modules, such as rate limits, audit log, flags and validation.

## 3. TypeScript

- T1. New and changed code must type-check under `strict`, including in folders whose config does not turn it on yet.
- T2. No `any`, `@ts-ignore` or unchecked casts. If one cannot be avoided, a comment says why.
- T3. Give exported functions explicit parameter and return types.
- T4. Names say what a thing is or does. Avoid vague names such as `data2`, `tmp` or `handleStuff`.

## 4. Server safety

- S1. Check every input on the server: body, query, path, headers and third-party responses. Browser checks do not count.
- S2. Fail closed. If input, identity, role, consent or a flag is missing, invalid or unreadable, refuse the request.
- S3. Verify the sign-in token and the role on the server for every protected route, and limit each user to records they may see.
- S4. Errors sent to the client reveal no secrets, stack traces or other users' data.

## 5. Public repository

- P1. The repository is public. Never commit secrets, keys, tokens or `.env` files. `.env.example` holds names and placeholders only.
- P2. Never commit real names, emails, ages, answers, progress or any other learner data, including in tests, samples, logs and screenshots. Sample data is made up.
- P3. Database exports and backups never go in git.

## 6. Tests

- Q1. Every new behaviour has a test.
- Q2. Every fixed bug has a test that fails without the fix.
- Q3. Never delete, skip or weaken a test to get a pass. If behaviour changed on purpose, say so in the report.
- Q4. All required checks pass before merge. The `CI gate` is never switched off or bypassed.

## 7. Migrations and packages

- D1. Migrations only add. Old columns or tables are dropped only in a later, separate release. Never edit a migration that has been applied.
- D2. Only the deploy script runs migrations on production, after a backup.
- D3. No new package without a reason in the report: what it does and why existing code or packages cannot.

## 8. Comments

- C1. Keep comments short. Say why, not what the code already says.

## 9. Report

The report must list, for every file added, changed or deleted:

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---|---|
| path | added, changed or deleted | its one job | total | test file, or why none |

It must also state:

- each check run and its result, and any check not run and why
- every exception to these rules, with the rule number and reason
- every new package, with its reason (D3)

## 10. Scope and speed

- Z1. A task has no line target. Build the one job the task names, with the files it needs and the tests that cover it, then stop. Padding to reach a number of lines is a rule break.
- Z2. Write each file whole in one step.
- Z3. Run the module tests and the type check once the code is written, then fix what fails. Do not run them again after every file.
- Z4. Do not merge `main` into your branch. If the pull request conflicts with `main`, say so in the report. The integrator resolves it.
- Z5. Build the module fresh from the task block and `docs/ARCHITECTURE.md`. Read old code only for behaviour and only in the files the task names. Do not copy it file for file, and do not write a slim rewrite from memory.
- Z6. Open the pull request as soon as your local tests pass. Do not wait for CI. The integrator runs CI and merges.
