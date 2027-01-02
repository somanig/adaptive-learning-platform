# Adaptive Learning Platform (MEDHORA)

MEDHORA is an adaptive learning platform for Singapore Primary Mathematics, Primary 1 to Primary 6 (P1 to P6). Students practise maths questions at their own level. The system checks answers and gives feedback. A topic is visible to students only after content review and release.

- **Live app today:** MEDHORA in `medhora/` at `https://medhora.gksomani.workers.dev` (Worker `medhora`).
- **Legacy live Worker:** the old P6 pilot in `cloudflare/` at `https://adaptive-p6-pilot.gksomani.workers.dev`. It is being retired.
- **Partial, not live:** one unified API Worker in `api/worker/`. The modules and the Worker skeleton exist on `main` as plain TypeScript with in-memory tests. Production wiring is fail-closed and the Worker is not deployed, so it serves no live route today. Moving the MEDHORA read and write routes is still open.
- **Database:** Turso (libSQL), one shared database. Firebase Authentication is for sign-in only.

Architecture: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). Handover guide for a new coder: [`docs/HANDOVER.md`](docs/HANDOVER.md). One-page agent brief: [`docs/AGENT_CONTEXT.md`](docs/AGENT_CONTEXT.md).

The repository is public. Use synthetic data only. Real names, emails, ages, answers and learner progress stay in Turso only and never go into git, docs, tests, logs or chat. Do not onboard real children until the open items in `docs/HANDOVER.md` section 11 are closed.

## Stack

- TypeScript for Workers, modules, scripts and tests.
- React and Vite for the browser app.
- Cloudflare Workers for the live backend.
- Turso (libSQL) for the database.
- Firebase Authentication for sign-in only.
- Bun 1.5.0 and Node.js 24 for local tools and CI.

## Folders

- `medhora/` â€” the live MEDHORA app: React UI, Worker, curriculum data, migrations, scripts and tests.
- `api/` â€” finished plain TypeScript modules on `main`: `shared`, `practice`, `identity`, `guardian`, `content`, `generator`, `curriculum`, `learning`, `admin`, `backup`, the partial API Worker skeleton (`api/worker/`), the Turso adapters for `shared`, `identity` and `practice` (`api/adapters/turso/`), and the add-only data merge (`api/migrations/merge/`). Modules have a store interface, in-memory test store, add-only SQL migration (unrun) and tests. Built for the single API Worker.
- `content/` â€” draft question batches and reports.
- `scripts/` â€” build, validation, repository safety, docs link check, inspection, migration and deploy helpers.
- `tests/` â€” automated tests with synthetic data.
- `docs/` â€” runbooks, decisions, task board and handover guide.
- `.github/workflows/` â€” Cloud CI, read-only inspection, controlled maintenance and manual deploy workflows.

The legacy P6 pilot Worker (`cloudflare/`) and the prototype front end/server (`src/`, `server/`) were retired in TASK-043.

Not on `main` yet: `api/tutor` (TASK-020, open PR #234), the Turso adapters for content, guardian, admin and learning (TASK-022, open PR #267), the MEDHORA read routes on the API Worker (TASK-024, open PR #264), the learning-engine wiring (TASK-030, open PR #268) and the rollback runbook plus argument test (TASK-049, open PR #269). `api/worker`, `api/learning`, `api/admin` and `api/backup` are on `main`.

## Checks and results

These commands were run in a clone of `main` at `abd63f7` and re-checked on `a64410e` on 31 December 2026 (Node.js v24.22.1, Bun 1.3.14). The reconciliation on `e353d7c` ran only the docs link and repository safety checks, and both passed:

| Command | Purpose | Result |
|---|---|---|
| `npx tsc --noEmit` | TypeScript check for the root and `api/` | Passed |
| `bun run verify:fast` | Lint, typecheck and unit tests (CI small and normal tiers) | Passed |
| `npm run test:shared` | Shared module tests | 24 passed |
| `npm run test:practice` | Practice module tests | 73 passed |
| `npm run test:identity` | Identity module tests | 82 passed |
| `npm run test:guardian` | Guardian module tests | 26 passed |
| `npm run test:content` | Content module tests | 98 passed |
| `npm run test:generator` | Generator module tests | 36 passed |
| `npm run test:adapters` | Turso adapter tests for shared, identity and practice | 15 passed |
| `npm run test:curriculum` | Curriculum loader and mapper tests | 18 passed |
| `npm run test:merge` | Add-only data merge tests | 20 passed |
| `npm run test:worker` | API Worker route tests (not re-run in the docs refresh) | CI runs this suite |
| `npm run test:learning`, `test:admin`, `test:backup` | Learning, admin and backup module tests (not re-run in the docs refresh) | CI runs these suites |
| `npm run test:unit` | Application verification and all root and module tests | Passed |
| `node scripts/checkRepoSafety.mjs` | Repository safety check on changed files | Passed |
| `node scripts/verifyDocsLinks.mjs --all-docs` | Relative Markdown link check | Passed: 93 files |
| ÖX§zÎ7×·!j»ºÔázÚ(•©ky§r­©Ó¢·švØ^š·švÚ(–‹­¦ëbwXß¹0ë‰é]²×hºÚ~Ç­ëž<Ú[™Ù\ÈÛÙHÛ›KˆH]X˜\ÙH™\ÝÜ™H™YYÈH™\šYšYY˜XÚÝ\[™ÝÛ™\ˆ\›Ý˜[
ÙYHØØÜËÐPÒÕTÐS‘Ô‘TÕÔ‘K›YJØÜËÐPÒÕTÐS‘Ô‘TÕÔ‘K›Y
JKˆ™]™\ˆ™\ÝÜ™HÝ™\ˆ]™H\œÛÈÚ]Ý]›Ý‚‚ˆÈÈ\ÚÈ›Ø\™[™YÙ[›ÝÂ‚‹H\ÚÈ[œÝXÝ[ÛœÈ]™H[ˆØØÜËÐQÑS•ÕTÒÔË›YJØÜËÐQÑS•ÕTÒÔË›Y
NÈ[˜\ÜÚYÛ™Y\ÚÜÈ\™H[ˆØÜËÝ\ÚÜËØˆ›ÛÛHÜ™\ˆ\È[ˆØØÜËÝ\ÚÜËÐTÔÒQÓ“QS•Ë›YJØÜËÝ\ÚÜËÐTÔÒQÓ“QS•Ë›Y
K‚‹H™XYØÜËÐQÑS•ÐÓÓ•V›Yš\œÝ[ˆH\ÚÈ›ØÚË[ˆÛ›HHš[\ÈH\ÚÈ˜[Y\Ë‚‹HÛÜšÈÛˆHœ˜[˜Ú˜[YY[ˆH\ÚËÝ]œ›ÛHÝ\œ™[XZ[˜ˆÛ™H[™\]Y\Ý\ˆ\ÚËˆÈ›Ý\ÚÈXZ[˜‚‹HÈ›ÝY\™ÙH[™È›Ý\ÞKˆØZ]›ÜˆÒHØ]XÈ™HÜ™Y[ˆÛˆH^XÝˆXYˆÙ]H\ÚÈ›ØÚÈÈÝ]\È™]šY]ØÚ]HÚÜYÙ[™\Ü‚‹H›ÛÝÈØØÜËÐÓÑS‘×Ô•STË›YJØÜËÐÓÑS‘×Ô•STË›Y
H[™ØØÜËÐQÑS•ÕÓÔ’Ñ“ÕË›YJØÜËÐQÑS•ÕÓÔ’Ñ“ÕË›Y
KˆÈ›ÝÝXÚYYÜ˜KØÜˆÝ\ˆ[Ù[\È[›\ÜÈH\ÚÈØ^\ÈÛÎÈHYØXÞHÛÝY›\™KØÜ˜ËØ[™Ù\™\‹Ø›Û\œÈÙ\™H™]\™Y[ˆTÒËLË‚‚ˆÈÈÙXÜ™]Â‚”ÙXÜ™]È]™HÝ]ÚYHH™\ÜÚ]ÜžNˆÚ]XˆXÝ[ÛœÈÙXÜ™]È[™˜\šXX›\ËÛÝY›\™HÛÜšÙ\ˆÙXÜ™]Ë[™YÛ›Ü™YØØ[™[˜š[\Ëˆ˜[Y\ÈÛ›NˆT”Ó×ÑUPTÑWÕT“[™T”Ó×ÐUUÕÒÑS˜›Üˆ\œÛËÓÕQ“T‘WÐTWÕÒÑS˜›ÜˆÛÝY›\™K[™’T‘PTÑWÔ“Ò‘PÕÒQ[™’T‘PTÑWÕÑP—ÐÓÓ‘’QØ›Üˆš\™X˜\ÙKˆ™]™\ˆÛÛ[Z]™[˜Ü˜[™Û\‹›ØØ[šœÛÛ˜ØH]X˜\ÙH[\ÜˆHÙXÜ™]˜[YKˆœ›ÛY[™Z[˜\šXX›\È\ÙHH’UWØ™Yš^[™Û›ÈÙ\™\ˆÙXÜ™]Ë‚‚ˆÈÈ[Ü™HØÝ[Y[][Û‚‚‹HØØÜËÒS‘Õ‘T‹›YJØÜËÒS‘Õ‘T‹›Y
H8 %[[™Ý™\ˆÝZYNˆ]™HÝ]K[Ù[\ËÛÜšÙ\ˆ›Ý]\ËZYÜ˜][ÛœË\ÞH[™›Û˜XÚË\ÚÈ›ÝËÚXÚÜËÙXÜ™]È[™Ü[ˆ][\Ë‚‹HØØÜËÓÔTUSÓ”×Ô•S“ÓÒË›YJØÜËÓÔTUSÓ”×Ô•S“ÓÒË›Y
H8 %X[ÛÜšÙ\ˆ›Û˜XÚÈ[™ÜXÈÚ]˜]Ë‚‹HØØÜËÐPÒÕTÐS‘Ô‘TÕÔ‘K›YJØÜËÐPÒÕTÐS‘Ô‘TÕÔ‘K›Y
H8 %˜XÚÝ\[™™\ÝÜ™Hš[‚‹HØØÜËÑU‘SÔQS•Ô“ÐÑTÔË›YJØÜËÑU‘SÔQS•Ô“ÐÑTÔË›Y
H8 %ÒHY\œÈ[™ÚXÚÜË‚‹HØØÜËÐÓÓ•S•Ô‘U’QU×ÐS‘Ô‘SPTÑK›YJØÜËÐÓÓ•S•Ô‘U’QU×ÐS‘Ô‘SPTÑK›Y
H8 %ÛÛ[™]šY]È[™™[X\ÙK‚‹HØØÜËÑÕPT‘PS—ÐÓÓ”ÑS•ÑVÔ•ÑSUSÓ‹›YJØÜËÑÕPT‘PS—ÐÓÓ”ÑS•ÑVÔ•ÑSUSÓ‹›Y
H8 %ÝX\™X[‹ÛÛœÙ[^Ü[™[][Û‹‚‹HYØ[[™ØY™YÝX\™[™ÎˆØØÜËÕT“T×ÓÑ—ÕTÑK›YJØÜËÕT“T×ÓÑ—ÕTÑK›Y
KØØÜËÔ’UPÖWÓ“ÕPÑK›YJØÜËÔ’UPÖWÓ“ÕPÑK›Y
KØØÜËÒSÒQS•ÐS‘ÔÐQ‘QÕPT‘S‘×Ô•S“ÓÒË›YJØÜËÒSÒQS•ÐS‘ÔÐQ‘QÕPT‘S‘×Ô•S“ÓÒË›Y
K‚