# Making Working Apps — Singapore MOE Adaptive Learning Platform

A child-centred adaptive learning platform, initially focused on Singapore Primary Mathematics. The app includes Student, Parent/Guardian, Content Reviewer and Administrator workspaces. Learner progress is inferred from observed evidence; the product does not use student self-ratings or a global intelligence score.

## Current repository status

This README describes the **GitHub repository snapshot**, not a separate Google AI Studio workspace.

- Tracked draft corpus: 240 JSON files / 19,200 questions.
- P1 draft content: 160 files / 12,800 questions. Strict all-scope validation currently finds 2,787 duplicate learner-facing prompts across 861 groups; P1 content is not ready to publish.
- Legacy P6 Standard draft content: 80 files / 6,400 questions across eight microtopics and ten internal difficulty levels. P5/P6-scope validation passes for these files; these 80 files are P6, not a P5 draft corpus.
- P5 currently has a small static seed set, including a bar-model extension used by browser coverage. P5 Foundation and broader P2–P4 curriculum content remain incomplete in this snapshot.
- The canonical AI Studio publisher pipeline and 560-file / 44,800-question corpus described in project discussions are not yet reconciled into this GitHub snapshot. Do not treat those larger counts as current repository counts.

## Development

Prerequisites: Bun and Node.js 24.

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
4. Remove P6 generation from normal commands only after generated JSON artifacts are committed and clean-checkout build/test/start checks pass.
5. Complete learner privacy/consent, retention/deletion, backup/restore, incident response, monitoring, cost ceilings and isolated staging deployment verification.
6. Complete missing curriculum coverage, including P2–P4, P5 Foundation and remaining P1 topics.

No production Firestore writes, rules deployments or production hosting deployments are performed by the development workflow.
