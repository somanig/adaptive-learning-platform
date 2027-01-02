# TASK

Support Medhora donations (direct owner request, 2 January 2027; not a numbered task)

# PR

Opened against `main` as #364 (https://github.com/somanig/adaptive-learning-platform/pull/364).

# BRANCH

`agent/openhands/donations-support-medhora` (from `main` @ `f240b15`)

# STATUS

Implemented and verified locally (`npm run verify` in `medhora/`: eslint 0 errors, `tsc -b --noEmit`
clean, 60 test files and 443 tests passed, `vite build` succeeded). Real money collection is **not
switched on**: it needs the owner's approvals and two Worker secrets, listed in `docs/DONATIONS.md`
section 9. No migration was run and nothing was deployed.

# What I found before coding

- `StudentAppShell.tsx` had a "Support Medhora" modal whose only content was "Public PayNow donations
  are disabled pending verification" and a "Return to Medhora" button.
- `docs/design/reference/medhora-student-app.md` and
  `docs/CANONICAL_INTEGRATION_RECONCILIATION_2026-12-31.md` both recorded donations as a local modal,
  disabled.
- There was no donation table, route, record or history anywhere in `medhora/`, and the central points
  wallet had no donation role. So the product intent was **real money by PayNow, disabled**, not points.
- Issue #302 was used to announce the claim. PR #362 (TASK-115-118) and the other open branches touch
  student-world and reviewer screens, not donations.

# What I did

- `medhora/migrations/0019_donations.sql`: add-only tables `donation_causes` (three seeded purposes),
  `donations` (unique `(donor_uid, idempotency_key)`, status check, amount in cents, SGD only) and
  `donation_events` (actor, role, from/to status, note).
- `medhora/worker/donations.ts`: cause listing, adult-role resolution, donor totals, donor listing,
  creation with idempotency, submit, cancel, and a shared guarded-transition helper that writes the
  status change and its event in one `db.batch`.
- `medhora/worker/donationAdmin.ts`: administrator listing with totals, one record with events, and the
  verify, reject and refund decisions with their own allowed transitions.
- `medhora/worker/donationRoutes.ts`: the HTTP layer, JSON and CORS helpers, input cleaning, the
  `DONATIONS_LIVE`/PayNow configuration reader, and the payment-disabled response.
- `medhora/worker/index.ts`: dispatch for the donor routes (after sign-in, before the guardian routes)
  and for the administrator routes (after the admin check). `medhora/worker/env.ts`: the three new
  optional configuration values.
- `medhora/src/pages/DonatePage.tsx`, `src/components/DonationSupport.tsx`,
  `src/components/DonationHistory.tsx`, `src/lib/donationsApi.ts`, `src/lib/donationFormat.ts`,
  `src/styles/donations.css`: the `/donate` experience - choose, amount, review, confirm or cancel,
  transfer instructions with a "not paid yet" badge, "I have sent the transfer", cancel, history and
  totals from received donations only. A child account sees a grown-up message with no amount control
  and no button.
- `medhora/src/pages/AdminDonationsPage.tsx` at `/admin/donations`: totals, status filter, and
  confirm/reject/refund with a note. Reject needs a note before Confirm enables.
- `medhora/src/App.tsx`: `/donate` and `/admin/donations` routes. `StudentAppShell.tsx`: the modal now
  carries the same honest copy and links to `/donate`. `AdminPage.tsx`: a Donations link in the header.
- `docs/DONATIONS.md` (model, statuses, endpoints, privacy, child safety, activation checklist),
  `docs/DATABASE.md` (three tables), `medhora/README.md` (section), `docs/tasks/ASSIGNMENTS.md` and
  `docs/AGENT_STATE.md` (claim record).

# Files changed (with line counts)

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---|---|
| `medhora/migrations/0019_donations.sql` | added | Causes, donations, events, indexes, seed | 99 | `medhora/tests/donations.test.ts` |
| `medhora/worker/donations.ts` | added | Donor domain rules and transitions | 408 | `medhora/tests/donations.test.ts` |
| `medhora/worker/donationAdmin.ts` | added | Administrator listing and decisions | 199 | `medhora/tests/donations.test.ts` |
| `medhora/worker/donationRoutes.ts` | added | HTTP layer and configuration | 253 | `medhora/tests/donations.test.ts` |
| `medhora/worker/index.ts` | changed | Route dispatch, two blocks | 1158 | `medhora/tests/donations.test.ts` |
| `medhora/worker/env.ts` | changed | Three optional settings | 12 | typecheck |
| `medhora/src/lib/donationsApi.ts` | added | Typed client calls | 108 | `medhora/tests/donations-ui.test.tsx` |
| `medhora/src/lib/donationFormat.ts` | added | Money, status and amount helpers | 55 | `medhora/tests/donations-ui.test.tsx` |
| `medhora/src/components/DonationSupport.tsx` | added | Choose, amount, review, transfer steps | 362 | `medhora/tests/donations-ui.test.tsx` |
| `medhora/src/components/DonationHistory.tsx` | added | Own record, totals, cancel and sent actions | 113 | `medhora/tests/donations-ui.test.tsx` |
| `medhora/src/pages/DonatePage.tsx` | added | `/donate` page, auth and load states | 176 | `medhora/tests/donations-ui.test.tsx` |
| `medhora/src/pages/AdminDonationsPage.tsx` | added | `/admin/donations` workspace | 303 | `medhora/tests/admin-donations-ui.test.tsx` |
| `medhora/src/styles/donations.css` | added | Cheerful, responsive styles | 579 | screen tests, manual review |
| `medhora/src/App.tsx` | changed | Two routes | 60 | typecheck, build |
| `medhora/src/components/StudentAppShell.tsx` | changed | Modal copy and link | 304 | `medhora/tests/support-modal.test.tsx` |
| `medhora/src/components/StudentAppShell.css` | changed | Two small rules | 4 | manual review |
| `medhora/src/pages/AdminPage.tsx` | changed | Header link | 233 | `medhora/tests/admin.test.ts` |
| `medhora/tests/donations.test.ts` | added | 18 worker tests on real SQLite | 450 | self |
| `medhora/tests/donations-ui.test.tsx` | added | 11 donor screen tests | 342 | self |
| `medhora/tests/admin-donations-ui.test.tsx` | added | 6 administrator screen tests | 204 | self |
| `medhora/tests/support-modal.test.tsx` | added | 3 shell entry tests | 65 | self |
| `docs/DONATIONS.md` | added | Model, decisions, activation checklist | 205 | docs |
| `docs/DATABASE.md`, `docs/AGENT_STATE.md`, `docs/tasks/ASSIGNMENTS.md`, `docs/design/reference/medhora-student-app.md`, `medhora/README.md` | changed | Record the tables, the claim and the model | small | docs |

# Checks run

- `npm run verify` inside `medhora/`: **passed** - `eslint .` (0 errors, the 2 existing
  `TopicVideo.tsx` fast-refresh warnings), `tsc -b --noEmit`, `vitest run` (60 files, 443 tests),
  `vite build` (built in 1.29s).
- New tests: 18 worker, 11 donor screen, 6 administrator screen, 3 shell modal = 38.
- Worker tests run against a real in-memory SQLite database built from `0001`, `0005` and `0019`, with
  the Worker's `getDb` swapped for that database and a fixed token-to-uid verifier. No mock stands in
  for the donation code itself.
- Screen tests drive the real page, real components and real client against a stateful fake server.

# Pull request checks

- Branch pushed, PR opened against `main`. The CI gate runs on GitHub Actions.

# Open questions and risks

1. **Live payments are off.** `DONATIONS_LIVE=1` and `DONATION_PAYNOW_NUMBER` must be set as Worker
   secrets, and the owner must approve collection, name who checks transfers and state a refund policy.
   Until then `POST /api/donations` answers 409 `PAYMENTS_DISABLED` and the page says support is not
   open. The PayNow number the owner supplied was deliberately kept out of this public repository.
2. **The migration has not been run.** `0019_donations.sql` needs the TASK-041 backup guard at release
   time.
3. **Verification is manual.** No bank feed is approved, so an administrator marks each transfer in
   `/admin/donations`. Automated reconciliation, email receipts and any card acquirer are not built.
4. **Seeded causes are copy I wrote** from the product's own claims. The owner may reword or retire
   them in `donation_causes` without a code change.
5. **Decision left to the owner:** whether a child should see the cause list at all. This build shows it
   with no amount and no button.
6. `medhora/worker/index.ts` (1158 lines) was already over 500 lines; this change adds two dispatch
   blocks and does not split it (Rule F4).

# Update: administrator view of the live switch (2 January 2027)

The branch was rebased onto `main` after TASK-115 to 118 moved `StudentAppShell.tsx` and
`worker/index.ts`, and one gap was closed.

- An owner who sets the Worker secrets had no way to see, without reading the Worker code, whether
  donations were actually open or which number donors would be shown. `GET /api/admin/donations` now
  returns `payment: { paymentsEnabled, paynowConfigured, paynowNumber, paynowName }` and
  `/admin/donations` shows it in a payment status panel. While donations are off the panel names the
  settings to change. A child account receives none of it.
- `medhora/tests/donations-workflow.test.ts` walks the whole path in order against a real database:
  causes, confirm, duplicate submit, transfer sent, pending totals, child refused, another donor 404,
  administrator check, received totals, donor refused when marking their own donation paid.
- The donation secrets are now listed in the comments of `medhora/wrangler.toml` and
  `medhora/wrangler.deploy.toml`, so an operator setting the Worker up finds them where the other
  secrets are listed.

Checks after the update: `npm run lint` 0 errors (the 2 existing `TopicVideo.tsx` warnings),
`tsc -b --noEmit` clean, 64 test files / 482 tests, `vite build` succeeded, worker bundle builds.
