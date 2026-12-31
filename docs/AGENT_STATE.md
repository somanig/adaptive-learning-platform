# Agent state

Architecture: `docs/ARCHITECTURE.md` (system of record for the platform design).

Updated: 2026-12-31 11:55 SGT (Freebuff)

## One repository, one project

- There is ONE project and ONE repository: `somanig/adaptive-learning-platform`.
- Medhora is a part of this repository, in the `medhora/` folder. It has its own web address and worker, but the same code base, the same database and the same goal.
- Do not create new repositories, projects or folders for Medhora. Names and branding are undecided and come later.

## Live

- Pilot URL: https://adaptive-p6-pilot.gksomani.workers.dev
- Pilot build: 606b80013cba7ab997c9e6d494d567abf6c10935
- Database: Turso `adaptive-p6-pilot` (Singapore), shared by the pilot and Medhora
- Released topics: none yet

## Medhora

- Code lives in `medhora/` inside the same repository.
- On main: foundation, curriculum, practice engine, geometry templates, Firebase sign-in.
- Live at https://medhora.gksomani.workers.dev (deploy workflow `medhora-deploy.yml`, merged 3ecffba).
- Uses the same Turso database as the pilot. Its tables are in `medhora/migrations/` and the 288 curriculum objectives are loaded into the `curriculum` table.
- Google sign-in works: the Medhora address is in the Firebase authorized domains.
- Changes that touch only `medhora/` or docs run only the Medhora check in Cloud CI.

## Merge batch in progress

- Branch: none
- Changed lines so far: 0 of 5000
- Early-merge exceptions: none

## Handover

- Lines since last refresh of `docs/HANDOVER.md`: 0 of 10000
- Last full refresh: 2026-12-30

## Function lanes

| Lane | Function | Lead agent | Status | Branch |
| --- | --- | --- | --- | --- |
