# Work log

Add the newest entry at the top. One entry per pull request or session. Read the top entries before you start work.

## 2026-12-31 - Freebuff - Medhora app import

- What: imported the Medhora app into `medhora/`: React + TypeScript + Vite web app, Cloudflare Worker, Turso migrations, 288 curriculum objectives (P1-P6), practice engine, tests and README. Supabase is not used.
- Folder: `medhora/`
- Checks: `npm run verify` passed (lint, typecheck, 12 tests, production build). Covered rows: 255; 33 geometry rows uncovered.
- Open: Firebase sign-in, geometry question templates for the 33 uncovered rows, deployment, AI later.

## 2026-12-31 08:26 SGT - Freebuff - PR #158

- What: after a wrong answer or skip, the student screen shows a walkthrough with the worked solution, the correct answer, and the hint steps.
- Files: `cloudflare/worker.ts`, `cloudflare/web/main.tsx`.
- Checks: local `verify:fast`, CI gate passed.
- Open: worked solutions in the content are one line each. A fuller walkthrough needs better content.

## 2026-12-31 08:12 SGT - Freebuff - PR #157

- What: an admin account can also learn as a student. The role `admin` can call the student endpoints and sees the student section in the UI.
- Files: `cloudflare/worker.ts`, `cloudflare/web/main.tsx`.
- Checks: local `verify:fast`, CI gate passed.
- Also: live database role of somanipoojasg@gmail.com set to admin.

## 2026-12-31 07:56 SGT - Freebuff - PR #155

- What: added the missing `POST /api/signoff-batch/{topicId}` route so "Sign off all passing questions" works.
- Files: `cloudflare/reviewRelease.ts`, `cloudflare/worker.ts`.
- Checks: local typecheck, CI gate passed.
