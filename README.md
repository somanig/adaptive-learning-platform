# Making Working Apps — Singapore MOE Adaptive Learning Platform

A child-centred adaptive learning platform, initially focused on Singapore Primary Mathematics. The app includes Student, Parent/Guardian, Content Reviewer and Administrator workspaces. Learner progress is inferred from observed evidence; the product does not use student self-ratings or a global intelligence score.

## Current repository status

This README describes the **GitHub repository snapshot**, not a separate Google AI Studio workspace.

- Tracked draft corpus: 240 JSON files / 19,200 questions.
- P1 draft content: 160 files / 12,800 questions. PR #84 repaired 2,787 repeated prompts across 861 groups; targeted repair tests and strict all-scope validation passed before merge. The P1 repair is now in `main`.
- P6 question content: 80 source files / 6,400 questions across eight P6 Standard micro-topics. The current catalog has 14 official Standard and 9 official Foundation micro-topics: six Standard topics and all nine Foundation topics have no generated runtime bank yet. P6 Foundation currently has zero published runtime questions.
- P5 authoring is paused while P6 is brought to production readiness. P2–P4 and P5 coverage remain incomplete.
- The current GitHub snapshot is the implementation source of truth for this release work. Do not treat any separate AI Studio corpus counts as current until source files and publisher logic are reconciled and verified.

## Development

Prerequisites: Bun and Node.js 24. `.env.example` lists the server runtime, Firebase Admin and browser Firebase configuration variables; fill local secrets only in an untracked `.env` and configure production secrets in the hosting secret manager.

```bash
bun install --frozen-lockfile
bun run dev
```

Useful commands:

| Command | Purpose |
|---|---|
| `bun run dev` | Start the Node development server |
| `bun run build` | Build browser assets and the Node server |
| `bun run start` | Run the built Node server |
| `bun run lint` | TypeScript typecheck |
| `bun run test` | Application verification suite |
| `bun run question-bank:validate-drafts` | Validate P5/P6-scope draft files |
| `bun run question-bank:validate-all-drafts` | Strict all-scope draft validation |
| `bun run question-bank:generate-p6` | Explicitly regenerate the P6 runtime bank |

The generated P6 public and confidential runtime banks are committed as server-only JSON files. Standard `dev`, `build`, `lint`, and `test` commands never regenerate the large question bank. Run `bun run question-bank:generate-p6` explicitly when P6 source drafts or generator logic change; the main-branch workflow also refreshes these artifacts after relevant changes.

## Question-bank security and runtime

- Student delivery uses a server-filtered public projection and fail-closed eligibility.
- Answer evaluation is authoritative and server-side; the browser does not receive canonical answers, accepted equivalents, evaluator specs, correctness flags or L4 material.
- The generated 6,400-question P6 Standard public bank and its confidential evaluator bank are stored as server-side JSON under `server/data/`; the client bundle and student HTTP responses are tested not to contain confidential fields. **The repository is intentionally public as part of the open-source direction. The question/evaluator files are therefore inspectable by repository readers and are not confidential. 'Server-only' means not shipped to the browser/student API, not private from repository readers. The product must not rely on answer secrecy for high-stakes assessment.**
- The P6 runtime generation workflow validates P5/P6 drafts and commits generated server JSON when the P6 generator or P6 draft inputs change.
- See [Question Bank Runtime Layout](docs/QUESTION_BANK_RUNTIME_LAYOUT.md) for the measured browser bundle reduction and isolation checks.

## Production release gates

This repository snapshot is **not production-ready**. Before any real learner data or public launch:

1. Complete the P6 release scope: 14 Standard and 9 Foundation official micro-topics. The current runtime covers only 8 Standard topics (6,400 questions); 6 Standard topics and all 9 Foundation topics remain unbuilt.
2. Restore exact authored internal difficulty levels 1–10 in server-side runtime records and test adaptive selection; keep student-facing labels limited to Basic / Medium / Expert.
3. Verify the student-delivery boundary against actual built browser assets and HTTP responses; keep canonical answers/evaluator specifications server-side at runtime. Public source availability is an accepted open-source trade-off, not a confidentiality promise.
4. Provision isolated staging Firebase, migrate public/confidential question records, and verify identity, role/guardian ownership, real persistence, account switching and session recovery.
5. Select and deploy a reproducible HTTPS staging host with health/readiness checks, monitoring, rate limits, backup/restore and rollback.
6. Complete consent/privacy, retention/deletion, safeguarding, accessibility, incident response and cost controls before real learner data.
7. P5, P1 expansion and other grades remain paused until P6 reaches the production acceptance gate.

## Latest exact-head verification (29 December 2026)

Main commit `f85eeef0b0567ffb2b943ed0ea81c7ef9864b52b` passed Cloud CI run `52503479144` (#1302): typecheck, 78 application verification checks, production frontend/server build, all TypeScript node:test suites, 15/15 Chromium Playwright desktop/mobile tests and 9/9 Firestore Rules emulator tests. The P5/P6 authoring validator checked 80 files / 6,400 P6 questions. PR #84 repaired 2,787 P1 repeated prompts across 861 groups; targeted tests and strict all-scope validation passed before merge. These checks do not certify live Firebase, hosting or production data controls.

The generator maps eight legacy P6 Standard source folders to canonical runtime micro-topic IDs; this source-layout mapping is non-blocking for current delivery. P6 coverage remains incomplete: 8/14 Standard and 0/9 Foundation micro-topics. The current generator change in PR #85 preserves exact source 1–10 difficulty level metadata server-side and strips it from student DTOs. See [P6 Production Readiness Audit](docs/P6_PRODUCTION_READINESS_AUDIT_2026-12-29.md) for the current NO-GO blockers.

No production Firestore writes, rules deployments or production hosting deployments are performed by the development workflow.
