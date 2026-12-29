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
- The generated 6,400-question P6 Standard public bank and its confidential evaluator bank are stored as server-only JSON under `server/data/`; the client keeps only lightweight objective metadata and 43 small static safe fallback records.
- The P6 runtime generation workflow validates P5/P6 drafts and commits generated server JSON when the P6 generator or P6 draft inputs change.
- See [Question Bank Runtime Layout](docs/QUESTION_BANK_RUNTIME_LAYOUT.md) for the measured browser bundle reduction and isolation checks.

## Production release gates

This repository snapshot is **not production-ready**. Before any real learner data or public launch:

1. Repair P1 duplicate stems and pass strict all-scope validation without weakening guards.
2. Reconcile all eight legacy P6 folders against canonical `sg-math-p6-*` folders using the required field-by-field diff. No historical files have been deleted; canonical counterparts are currently absent from this GitHub snapshot.
3. Reconcile or restore the canonical validated-draft publisher from the AI Studio workspace.
4. Keep the verified server-only P6 JSON runtime artifacts and explicit generation workflow; the generator has already been removed from normal `dev`, `build`, `lint`, and `test` commands. Preserve this fast-path architecture.
5. Complete learner privacy/consent, retention/deletion, backup/restore, incident response, monitoring, cost ceilings and isolated staging deployment verification.
6. Complete missing curriculum coverage, including P2–P4, P5 Foundation and remaining P1 topics.

## Latest exact-head verification (29 December 2026)

Main commit `0d7996c293c452cd81da0887ddb11162d8284f93` passed Cloud CI run `52448669879`: TypeScript typecheck, 63/63 application verification checks, production frontend/server build, all `tests/*.test.ts` suites, 15/15 Chromium Playwright tests (including the real Node server on port 3000, P5/P6 question delivery, diagnostic/SLP journey and all four workspaces), 9/9 Firestore Rules emulator tests, and P5/P6 draft validation (80 files / 6,400 P6 questions). The CI also emits a read-only duplicate-stem diagnostic. The passing P5/P6 validator does not validate all P1 drafts. A strict all-scope run on the same 240-file repository corpus failed with 2,787 duplicate learner-facing records across 861 prompt groups; the validator remains strict and P1 is not publishable.

The eight legacy P6 folders (80 files / 6,400 questions) have no canonical `sg-math-p6-*` counterparts in this GitHub snapshot. Their identical/modified/unique counts are therefore not computable; no files were deleted or archived. The 560-file / 44,800-question corpus and canonical publisher reported from the separate AI Studio workspace remain unreconciled here.

No production Firestore writes, rules deployments or production hosting deployments are performed by the development workflow.
