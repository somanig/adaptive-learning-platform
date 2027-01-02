# MEDHORA four-role browser tests (TASK-086)

One browser test per job: student, parent, reviewer and administrator. They run the
real MEDHORA screens against the real MEDHORA Worker, so routes, permissions, SQL
and the single points wallet are the product's own, not stand-ins.

## How it runs

| Part | What it is |
| --- | --- |
| `scripts/medhora-e2e/server.ts` | Local HTTP server that answers `/api/*` by calling `createWorker()` from `medhora/worker`, backed by an in-process `node:sqlite` database file under `.medhora-e2e/`, and serves the built screens from `medhora/dist`. It deletes and rebuilds the database on every start. |
| `scripts/medhora-e2e/seed.ts` | The made-up rows: sample accounts, two curriculum objectives, practice history, guardian links and one-time codes, one released topic, one unreleased topic, one served generated question, one class study circle and one focus block that started twenty minutes ago. |
| `tests/medhora-e2e/medhoraAuth.mjs` | Writes the Firebase sign-in record the SDK would have written, and answers the two Google token endpoints. The server accepts any token whose payload names the account, so no Firebase project is contacted. |
| `playwright.medhora.config.mjs` | Playwright project for these files only. It starts the server, waits for `/api/health`, and runs one worker. |
| `tests/medhora-e2e/roleStudent.spec.mjs` | Student job. |
| `tests/medhora-e2e/roleParent.spec.mjs` | Parent job. |
| `tests/medhora-e2e/roleReviewer.spec.mjs` | Reviewer job. |
| `tests/medhora-e2e/roleAdmin.spec.mjs` | Administrator job. |
| `tests/medhora-e2e/world.spec.mjs` | The four student areas: Chill corner, Stories, Pet shop and Study circle. |
| `tests/medhora-e2e/donation.spec.mjs` | The donation money path, with payments switched on and a made-up payee. |
| `tests/medhora-e2e/help.spec.mjs` | The help page reached from each of the four workspaces. |
| `tests/medhora-e2e/routes.spec.mjs` | Every route, for a learner, a guardian, an administrator and a visitor with no account. |
| `tests/medhora-e2e/zoom.spec.mjs` | The screens at 200% zoom, including the skip link. |
| `tests/medhora-e2e/mobile.spec.mjs` | The four screens and the student areas on a 390 × 844 phone viewport. |
| `tests/medhora-e2e/tablet.spec.mjs` | The same jobs on a 768 × 1024 and a 1024 × 768 tablet viewport. |

The folder is the list: run `ls tests/medhora-e2e/*.spec.mjs` for the set that is
current. A file missing from this table is a stale table, not a missing test.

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
| `e2e-quiet` | Student | Linked and consented, never practised, so the wallet is empty |
| `e2e-shopper` | Student | Linked and consented, twelve correct answers, so the wallet holds 120 |
| `e2e-guardian` | Guardian | Linked to `e2e-student`, `e2e-quiet` and `e2e-shopper` |
| `e2e-guardian-two` | Guardian | No children, so the empty state is real |
| `e2e-reviewer` | Reviewer | One unreleased topic to review |
| `e2e-admin` | Administrator | Every account above to administer |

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

Student world: a calm activity pays five points once and a refresh does not pay
again; a calm game charges thirty points on start and pays ten only after five
stars are caught; a story chapter is read part by part, pays fifteen once, leaves a
treat in the pet bag and pays nothing when read again; a learner adopts a pet, is
paid for the first care action, buys a wearable for 120 points and wears it; an
empty wallet is refused a purchase by the server with `INSUFFICIENT_POINTS` and the
screens do not offer what it cannot pay for; a seeded focus block finishes for ten
points once, the same session completed twice pays nothing, and a class circle is
joined with the teacher's code and cheered with a ready-made message; the points
pill, the wallet panel and all four areas show the same balance, and every area
that earned or spent appears in the one ledger under its own source name. The
areas also hand things to each other: the treat a finished story left in the bag is
fed to the pet for the first care reward of the day. A learner whose guardian has
not consented can read the wallet but is refused every earn and spend with
`CONSENT_REQUIRED`, and the balance does not move.

Donation: a grown-up picks a cause, chooses an amount, reviews it, confirms, is told
plainly that no money has moved yet and gets the payee details, says the transfer
was sent, and an administrator then records it as verified. Alongside that: asking
twice creates one donation, not two; cancelling before sending counts nothing; a
transfer whose reference does not match is not counted and a refund is recorded
against the donor's total; one grown-up can neither read nor cancel another
grown-up's donation; and a child account reads what support pays for, is offered no
amounts and no payee, and is refused by the server with `ADULT_REQUIRED`.

Help: each of the four workspaces reaches the same page from its own link, reads the
answers written for that workspace, and a visitor with no account can open it from
the address bar.

Routes: every route the app can open is loaded for a learner, a guardian, an
administrator and a visitor with no account. Each one must render exactly one
heading, throw nothing and stay inside the viewport, and each staff screen must
still refuse a learner and a guardian by name.

Tablet: practice, all five student areas, the guardian dashboard, a donation to the
review step and back out, the administrator screens, the help page, the reviewer
console and the donation amounts, at 768 × 1024 and 1024 × 768. Every step asserts
there is no sideways scroll.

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
  the `/reviewer` page scrolls sideways on a 390 px phone, which is why the phone
  test keeps the workspace and queue readable without claiming the layout is
  finished. On a tablet in landscape it fits, and `tablet.spec.mjs` holds that.
  Fixing the phone width belongs with the reviewer workspace styling, not with
  these tests.
- Points lending and borrowing (TASK-115) is not exercised: it is a separate
  feature with its own permissions and limits, and it is not part of this task.
- Only Chromium runs in CI, at three viewports: desktop, 390 × 844 and tablet.
  Real hardware is still TASK-087; a viewport is not a device.
- The four student areas are covered for their main paths, not every branch. Still
  unit-tested only: the three-game daily reward cap, the story keeper bonus for
  finishing every chapter, the eight-care-action daily limit, the six-focus-block
  daily limit, and the study circle's weekly group target.
- `world.spec.mjs` runs its tests in file order against one seeded database, so
  the later tests see the points the earlier ones earned. Playwright runs a file in
  order with one worker, and the server rebuilds the database on every start, so
  the suite is repeatable; a single test run on its own is not.
