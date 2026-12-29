# Making Working Apps — Singapore Primary Mathematics Adaptive Learning Platform

A child-centred adaptive learning platform, initially focused on Singapore Primary Mathematics. The app includes Student, Parent/Guardian, Content Reviewer and Administrator workspace foundations. Learner progress is intended to be inferred from observed evidence; the product does not use student self-ratings or a global intelligence score.

**Version 0.1.0-alpha.1 — [published public source-only technical preview](https://github.com/somanig/adaptive-learning-platform/releases/tag/v0.1.0-alpha.1). Not a hosted product or production launch. Use synthetic data only; do not onboard children or enter real learner information.**

## Cloudflare P6 pilot

The separate [P6 pilot](https://adaptive-p6-pilot.gksomani.workers.dev) runs on Cloudflare Workers and D1 with Firebase Authentication. It is a restricted pilot, with no topics released by default. The existing application remains available in the repository. See the [pilot deployment and review guide](docs/CLOUDFLARE_P6_PILOT.md) for scope, access, usage measurements and release checks. Real learner onboarding still requires the child-safety and operational checks described below.

## Current release scope

- Tracked authoring corpus: 240 JSON files / 19,200 questions.
- P1: 160 files / 12,800 questions; PR #84 repaired 2,787 repeated prompts across 861 groups.
- P6: 6,400 runtime questions across eight Standard microtopics.
- P6 catalog: 14 Standard + 9 Foundation microtopics. Runtime coverage is 8/14 Standard and 0/9 Foundation. Six Standard and all nine Foundation microtopics remain incomplete.
- P5 authoring and expansion are paused while P6 is prioritised.
- This release is a reproducible source checkpoint; it does not represent complete P6 syllabus coverage.

## Architecture

The accepted alpha implementation baseline is React/Vite/TypeScript + Express/Node + Firebase Authentication/Firestore. See [ADR 0001](docs/ARCHITECTURE_DECISIONS.md) for the trade-offs and deferred Cloudflare/Hono/Supabase migration question.

Cloud Run in Singapore is the preferred hosting candidate, but it is not deployed or approved yet. It requires a linked Cloud Billing account; its free usage tier is not a no-billing guarantee. The alpha is therefore source-only.

## Development

Prerequisites: Bun and Node.js 24. `.env.example` documents runtime, Firebase Admin and browser Firebase configuration. Keep secrets only in an untracked local `.env` or a hosting secret manager.

```bash
bun install --frozen-lockfile
bun run dev
```

| Command | Purpose |
|---|---|
| `bun run dev` | Start the Node development server |
| `bun run build` | Build browser assets and Node server |
| `bun run start` | Run the built Node server |
| `bun run lint` | TypeScript typecheck |
| `bun run test` | Application verification suite |
| `bun run question-bank:validate-drafts` | Validate P5/P6-scope draft files |
| `bun run question-bank:validate-all-drafts` | Strict all-scope validation |
| `bun run question-bank:generate-p6` | Regenerate P6 runtime bank |

## Question-bank security and runtime

- Student delivery uses a server-filtered public projection and fail-closed eligibility.
- Answer evaluation is authoritative and server-side; student browser responses are designed not to receive canonical answers, accepted equivalents, evaluator specs, correctness flags or reviewer-only material.
- Public source repository contents are inspectable. Evaluator source is therefore not confidential from repository readers; the product must not rely on source secrecy for high-stakes assessment.
- Internal difficulty is retained server-side; student-facing labels remain Basic, Medium and Expert.
- See [Question Bank Runtime Layout](docs/QUESTION_BANK_RUNTIME_LAYOUT.md) for browser bundle and isolation checks.

## Production and child-safety status

The repository has CI evidence for typecheck, build, TypeScript tests, Chromium desktop/mobile smoke tests and Firestore Rules Emulator tests. These are not evidence of live staging or production.

Still required before real learner data:
1. Complete P6 Standard and Foundation content coverage.
2. Provision a separate staging Firebase project/database; never repurpose the development project.
3. Verify real sign-in, guardian-child relationships, consent, role boundaries and cross-account isolation.
4. Verify live Firestore persistence/rules, migrations and rollback.
5. Complete HTTPS hosting, rate limiting, monitoring, backups/restore and cost controls.
6. Complete privacy, retention/deletion, safeguarding, accessibility and incident-response review.

See [P6 Production Readiness Execution](docs/P6_PRODUCTION_READINESS_EXECUTION.md), [Production Release Runbook](docs/PRODUCTION_RELEASE_READINESS_2026-12-29.md) and [Alpha Release Acceptance](docs/RELEASE_0.1.0-alpha.1.md).

## Content and endorsement

Question content is original platform content unless explicitly attributed otherwise. It is not represented as MOE-authored, MOE-approved or MOE-endorsed. Verify syllabus mapping and content quality before educational use.

## Licence

No licence is included in this alpha. Public visibility on GitHub does not by itself grant permission to reuse, modify or redistribute the code or content.
