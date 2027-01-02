# Agent Execution Rules
- **Multi-agent rule (2 January 2027): Start from latest main, claim one task before you work, touch only the files your task needs, never edit the board or shared docs, open one PR and stop; Freebuff merges and resolves conflicts.** Full framework: `docs/AGENT_COLLABORATION.md`. Shared docs are owned by Freebuff; put your report in the PR body. List hot files in your claim on issue #302 and wait if another open task owns that hot file. Never pick a duplicate migration number.
- Complete the full requested milestone in one branch/PR without stopping early for intermediate check-ins.
- Never hand-write large JSON question files token-by-token. Always write and run a deterministic TypeScript script (`npx tsx ...` or `bun run ...`) to generate, convert, validate, and publish batches.
- Do not run live Firestore writes (`--execute`), rules deployment, or hosting deployment unless explicitly requested.
- Before finishing, run and fix all failures in: `npm run lint`, `npm run question-bank:validate-drafts`, `npm run build`, `npm run test`, and all `tests/*.test.ts` files.
- For MEDHORA screen changes, also run `npm --prefix medhora run build` then `npm run test:e2e:medhora` (four-role Playwright suite, see `docs/medhora-browser-tests.md`). It uses a throwaway SQLite file under `.medhora-e2e/`, never the live database.
