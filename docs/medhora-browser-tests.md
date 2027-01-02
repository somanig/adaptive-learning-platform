# MEDHORA four-role browser tests (TASK-086)

One browser test per job: student, parent, reviewer and administrator. They run the
real MEDHORA screens against the real MEDHORA Worker, so routes, permissions, SQL
and the single points wallet are the product's own, not stand-ins.

## How it runs

| Part | What it is |
| --- | --- |
| `scripts/medhora-e2e/server.ts` | Local HTTP server that answers `/api/*` by calling `createWorker()` from `medhora/worker`, backed by an in-process `node:sqlite` database file under `.medhora-e2e/`, and serves the built screens from `medhora/dist`. It deletes and rebuilds the database on every start. |
| `scripts/medhora-e2e/seed.ts` | The made-up rows: sample accounts, two curriculum objectives, practice history, guardian links and one-time codes, one released topic, one unreleased topic and one served generated question. |
| `tests/medhora-e2e/medhoraAuth.mjs` | Writes the Firebase sign-in record the SDK would have written, and answers the two Google token endpoints. The server accepts any token whose payload names the account, so no Firebase project is contacted. |
| `playwright.medhora.config.mjs` | Playwright project for these files only. It starts the server, waits for `/api/health`, and runs one worker. |
| `tests/medhora-e2e/roleStudent.spec.mjs` | Student job. |
| `tests/medhora-e2e/roleParent.spec.mjs` | Parent job. |
| `tests/medhora-e2e/roleReviewer.spec.mjs` | Reviewer job. |
| `tests/medhora-e2e/roleAdmin.spec.mjs` | Administrator job. |
| `tests/medhora-e2e/mobile.spec.mjs` | The same four screens on a 390 × 844 phone viewport. |

Nothing here touches the live Turso database, Firebase or production hosting. The
database is a throwaway file, the accounts are sample ids, and the only network
calls are to the local server.

## Sample accounts

Each test owns its own accounts so the suite gives the same result in any order.

| Account | Role | State |
| --- | --- | --- |
| `e2e-student` | Student | Linked to `e2e-guardian`, consent on, seven saved practice attempts |
| `e2e-child` | Student | Waiting for a guardian, one-time code `PAR234`, seven saved attempts |
| `e2e-newcomer` | Student | Never linked, consent off, one-time code `XYZ789` |
| `e2e-guardian` | Guardian | Linked to `e2e-student` |
| `e2e-guardian-two` | Guardian | No children, so the empty state is real |
| `e2e-reviewer` | Reviewer | One unreleased topic to review |
| `e2e-admin` | Administrator | Four accounts to administer |

## What each job proves

Student: practice is refused until a guardian links and consents, the one-time code
is shown to the child and accepted by the guardian, a question is answered through
the screen, the answer is checked on the server, 10 points are added once, the
wallet balance and ledger match, the attempt is saved, and submitting the same
answer twice is only paid once.

Parent: the empty state, a bad code being refused, linking a learner through the
form, granting progress consent, then the child's saved attempts rendered as
numbers, topics and tabs. The link and the consent survive a reload, and
withdrawing consent hides the details again.

Reviewer: the topic picker, the review queue for that topic, approving one review
area, the queue then being clear for that area, a second area still needing work,
requesting changes with a note, and both decisions still there after a reload. A
reviewer is not offered the administrator release button.

Administrator: the account list, a role change, disabling and enabling an account,
each surviving a reload, plus a learner being refused the account list.

## Running it

```bash
npm --prefix medhora install          # once
npm --prefix medhora run build        # builds medhora/dist
npx playwright install chromium       # once
npm run test:e2e:medhora
```

`npm run e2e:medhora:serve` starts only the server, on `http://127.0.0.1:4300`.

CI runs the same command in the `Medhora checks` job of
`.github/workflows/cloud-ci.yml`, after MEDHORA's own lint, typecheck, tests and
build. That job feeds the required `CI gate` check, so a broken job fails the pull
request.

## Known gaps

- The staff review console is a desktop tool. Its topic picker is 505 px wide, so
  the `/reviewer` page scrolls sideways on a 390 px screen. The phone test keeps
  the workspace and queue readable and does not claim the layout is finished.
  Fixing it belongs with the reviewer workspace styling, not with these tests.
- Points lending and borrowing (TASK-115) is not exercised: it is a separate
  feature with its own permissions and limits, and it is not part of this task.
- Only Chromium runs in CI. Real phones and tablets are TASK-087.
- The tests cover what a job does end to end, not every screen. Areas outside the
  four jobs (Chill corner, Stories, Pet shop, Study circle) are covered by their
  own unit and Worker tests, not here.
