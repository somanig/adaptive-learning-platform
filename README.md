# Making Working Apps — Singapore Mathematics Adaptive Learning Platform

A child-centred adaptive learning platform, beginning with Singapore MOE Primary Mathematics. The application has Student, Parent/Guardian, Reviewer and Administrator workspaces. It is currently a development / synthetic-data project, not a production service for real learner data.

## Technology

- React, TypeScript and Vite for the web application.
- Express server and /api/* routes.
- Firebase Authentication and Firestore, with Firebase Admin for server-side token verification and privileged operations.
- Server-side question evaluation; the browser receives student-safe question records only.
- Playwright browser tests and Firestore Rules emulator tests in GitHub Actions.

## Local commands

Install dependencies with the repository's locked Bun dependencies:

```sh
bun install --frozen-lockfile
```

Common commands:

| Command | Purpose |
|---|---|
| `bun run dev` | Start the development server |
| `bun run lint` | TypeScript typecheck |
| `bun run build` | Build the frontend and bundled Node server |
| `bun run test` | Run the application verification suite |
| `bun run question-bank:validate-drafts` | Validate the P5/P6 draft scope |
| `bun run question-bank:validate-all-drafts` | Validate every question-bank draft file |
| `bun run question-bank:generate-p6` | Explicitly regenerate the current P6 Standard generated bank |
| `npm run start` | Start the built Node server from server.js |
| `npm run preview` | Preview the built frontend without the Express API |

The current P6 generator is still wired into dev, build, lint and test. Do not remove those invocations until the generated-bank consumers have been migrated to server-only published data and a clean-checkout build has been verified. This is tracked as an architecture migration blocker.

## Automated verification

GitHub Actions runs:

- TypeScript typecheck and application verification.
- Frontend and Node server production build.
- A startup smoke test of npm run start on port 3000, checking /api/health and the app root.
- Chromium Playwright desktop/mobile workspace tests.
- Firestore Security Rules emulator tests.
- All-scope draft validation, question-bank topic coverage and a read-only legacy P6 comparison report.

Playwright currently uses a temporary CI installation of @playwright/test; it is not yet a locked project devDependency. The browser config uses npm run preview. The production Node server is separately smoke-tested in CI.

## Question-bank snapshot in GitHub

The current GitHub snapshot contains 240 draft JSON files: 160 P1 files and 80 files across eight legacy P6 folders. The eight corresponding canonical sg-math-p6-* folders, P5 draft folders and P6 Foundation draft folders are not present in this snapshot. The eight legacy P6 folders contain 6,400 draft records and passed the existing P5/P6 validation path.

The expected 560-file / 44,800-question corpus reported from the separate Google AI Studio workspace is not present in this GitHub tree. No missing corpus is fabricated and no legacy P6 folders are deleted. The read-only field-level audit reports canonical folders missing and blocks archiving until parity is proven. See docs/WORKSPACE_RECONCILIATION_2026-12-29.md for the full reconciliation.

The canonical publisher pipeline reported from the other workspace (server/lib/questionDraftPublisher.ts, scripts/publish-validated-drafts.ts, and content/published/publish-report.json) is not yet in this repository snapshot. It must be synced and reconciled before large generated banks can be moved or the existing generator removed.

## Security and release status

- Answer evaluation requires a verified Firebase identity in every environment.
- Administrator status requires a verified account and a server-provisioned admins/{uid} marker; email matching alone does not grant admin privileges.
- Reviewer/admin routes require server-side role checks.
- Firestore rules default-deny and are tested in the emulator.
- No production Firestore writes, rules deployments or hosting deployments are performed by CI.

Production readiness is not yet certified. Do not use real learner data until isolated staging verifies Firebase Admin credentials, administrator bootstrap, learner/guardian ownership, privacy and deletion controls, backups/recovery, monitoring, and the complete student journey. P2–P4, P5 Foundation and other missing curriculum coverage must also be reconciled and validated.

## Project documentation

- docs/MASTER_DEVELOPMENT_ROADMAP.md
- docs/ARCHITECTURE_IMPLEMENTATION_BASELINE.md
- docs/PRIVATE_BETA_RELEASE_READINESS.md
- docs/ADMIN_ROLE_PROVISIONING.md
- docs/WORKSPACE_RECONCILIATION_2026-12-29.md

**Workspace authorization note:** the workspace switcher is currently a demo/navigation affordance, not an identity boundary. Server-side API and Firestore rules enforce privileged operations, but role-aware workspace visibility and authenticated parent/learner linking still require end-to-end staging verification before production.
