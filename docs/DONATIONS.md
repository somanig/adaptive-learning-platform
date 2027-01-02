# Support Medhora (donations)

Status: the donation workflow is implemented end to end in `medhora/`. Real money collection is
**switched off** until the owner completes the approvals and configuration in section 9. Nothing in
this document authorises a live payment.

## 1. What existed before this work

| Place | What it said |
|---|---|
| `medhora/src/components/StudentAppShell.tsx` | A modal titled "Support Medhora" with the text "Public PayNow donations are disabled pending verification." One button, "Return to Medhora". |
| `docs/design/reference/medhora-student-app.md` | The owner's mock: a "Support Medhora" button in the sidebar and avatar menu, a donate modal, and a canvas box that says public PayNow donations are disabled pending verification. |
| `docs/CANONICAL_INTEGRATION_RECONCILIATION_2026-12-31.md` | "Student shell · Support Medhora · Local modal; donations disabled". |
| `medhora/migrations/` | No donation table. |
| `medhora/worker/` | No donation route. |

So the product intent that existed was **real money by PayNow**, disabled pending verification. There
was no donation table, no route, no record, no history and no points involvement. The points wallet is
earned from practice and spent on games, stories and pets; it was never a donation balance.

## 2. Donation model (the decision this change follows)

| Question | Decision | Why |
|---|---|---|
| Points or money? | **Real money only.** Points cannot be donated. | Points are a child's reward for practice. Turning them into money would be a payment feature, and the existing product never offered it. `donations.currency` is fixed to `SGD`; there is no points column. |
| Which payment method? | **PayNow transfer to the Medhora account**, then a hand check. | That is the method the product already named. There is no approved card acquirer or payment provider in this repository, and no provider keys exist. |
| Who may donate? | **Adults only:** an enabled `guardian` or `parent` account, or an `admin`. | The product is for children. A child can read what support pays for, and nothing else. |
| Who confirms the money arrived? | **An administrator**, in `/admin/donations`. | No server can see a PayNow credit without a bank feed. A donor marking their own donation "paid" would be a false success. |
| Is there a public total or a leaderboard? | **No.** A donor sees only their own record and totals. | Competition and public amounts would pressure children and expose private giving. |
| Are rewards given for donating? | **No.** | Donating must not buy points, badges, ranks or features. |

### Decisions still owned by the owner

These are recorded, not invented as settled facts. Each is safe to leave as it is now.

1. **Funding purposes.** The three seeded causes ("Keep Medhora free", "More practice questions",
   "Videos and accessibility") are honest descriptions of what MEDHORA spends money on. The owner may
   reword, add or retire them in `donation_causes`; no code change is needed.
2. **Whether children may see the cause list at all.** This build shows a child the causes with no
   amount and no button. If the owner prefers children to see nothing, the page can hide the list.
3. **Refund wording and who authorises a refund.** This build records a refund as a status an
   administrator sets, with a note.
4. **Receipts.** No email receipt is sent. A donor reads the reference and status on `/donate`.
5. **Minimum and maximum amounts.** Each cause carries its own bounds (currently S$1 to S$500).

## 3. What a donor does

1. A grown-up opens **Support Medhora** (sidebar or account menu) and chooses **See support options**,
   which opens `/donate`.
2. They read the three funding purposes, each with a summary and a longer purpose line.
3. They choose one, choose a suggested amount (S$5, S$10, S$25) or type another amount inside the
   cause's bounds.
4. They review: recipient ("MEDHORA · cause"), amount, currency (SGD), payment status ("Not started").
5. They confirm or cancel. Cancel returns to the amount step; a second cancel returns to the list.
   Nothing is written until confirm.
6. Confirm creates a record with a reference (for example `MDH-ABC123`) and the status
   **waiting for your transfer**. The page shows the PayNow number, the exact amount and the reference,
   and says plainly that the donation is not paid yet.
7. The donor sends the transfer in their own bank app, optionally types a short bank reference, and
   presses **I have sent the transfer**. The status becomes **waiting for MEDHORA to check**.
8. An administrator checks the Medhora account and marks the donation **received**, **not matched** or,
   after receipt, **refunded**. The donor's page and totals follow that record.

A child who opens `/donate` sees: "Supporting Medhora is a grown-up choice", the cause list without
amounts or buttons, and the sentence "You never need to pay". No amount control is rendered at all.

## 4. Statuses

| Status | Meaning | Who can set it | Allowed from |
|---|---|---|---|
| `awaiting_transfer` | Record created, nothing sent yet. | The donor (by creating) | — |
| `submitted` | Donor says the transfer was sent. Not paid. | The donor | `awaiting_transfer` |
| `verified` | An administrator saw the money. This is the only paid state. | An administrator | `submitted`, `awaiting_transfer` |
| `failed` | No matching transfer. | An administrator, with a note | `submitted`, `awaiting_transfer` |
| `cancelled` | Donor stopped before sending. | The donor | `awaiting_transfer` |
| `refunded` | Money returned. | An administrator | `verified` |

Every change writes a `donation_events` row with the actor, role, from-status, to-status and note.
`verified`, `failed`, `cancelled` and `refunded` are closed states; a second change is refused with
409. Totals count `verified` only; "waiting" counts the two open states.

## 5. Server rules

- **Identity.** Every donation route needs a verified Firebase ID token. No token is 401; sign-in not
  configured is 503; no database is 500.
- **Role.** `POST /api/donations` and the two donor actions require an enabled `guardian`, `parent` or
  `admin` account. A `student`, `teacher` or `reviewer` account gets 403 `ADULT_REQUIRED` and nothing is
  written. A disabled account gets 403.
- **Ownership.** The donor id always comes from the token. `GET /api/donations/me` filters on it, and
  the cancel and submit routes filter on it too, so another donor's id returns 404.
- **Amounts.** Whole cents, integer, inside the cause's own bounds, and never above S$1,000. The browser
  sends cents; the server re-checks them against the cause row.
- **Idempotency.** `donations(donor_uid, idempotency_key)` is unique. The browser generates one key per
  donation attempt. A retried request returns the first record with `created: false`; a double tap
  cannot make two records. A second press of Confirm is also blocked while the first request is open.
- **Atomic writes.** A donation is inserted with its `created` event in one `db.batch` transaction. Each
  status change is a guarded `UPDATE ... WHERE status IN (...)` plus an event insert in the same batch;
  the event insert runs only when the update changed a row (`changes() > 0`), so a refused change leaves
  no false history. A zero-row update becomes 409 with the current status in the message.
- **Rate and abuse limits.** At most five open donations per donor; the sixth returns 429. Amounts,
  references and notes have length and character limits. The PayNow number is never returned to a
  child, and never to a signed-out caller.
- **No secrets in the browser.** The PayNow number comes from Worker configuration, not from source.
  No card number, CVV, bank login or account number is accepted anywhere, and there is no field for
  them.
- **Errors.** Messages are plain and never include SQL, stack traces or another donor's data.

## 6. Endpoints

| Method and path | Who | What it does |
|---|---|---|
| `GET /api/donations/causes` | Any signed-in account | Active causes, `paymentsEnabled`, and whether this account may donate. |
| `GET /api/donations/me` | Any signed-in account | This account's donations and totals. `payment` (the PayNow number) is included only for an adult account while payments are live. |
| `POST /api/donations` | Adult | Body `{ causeId, amountCents, idempotencyKey }`. Creates the record and returns it with the payment details. 409 `PAYMENTS_DISABLED` while payments are off. |
| `POST /api/donations/:id/submitted` | The donor | Body `{ transferReference? }`, at most 60 characters. Moves the record to `submitted`. |
| `POST /api/donations/:id/cancel` | The donor | Cancels a record that is still `awaiting_transfer`. |
| `GET /api/admin/donations?status=&limit=` | Administrator | All records with totals, plus `payment: { paymentsEnabled, paynowConfigured, paynowNumber, paynowName }` so the administrator can see whether the function is switched on and which number donors will see. |
| `GET /api/admin/donations/:id` | Administrator | One record with its event history. |
| `POST /api/admin/donations/:id/verify` | Administrator | Marks the transfer received. |
| `POST /api/admin/donations/:id/reject` | Administrator | Marks it not matched. A note is required. |
| `POST /api/admin/donations/:id/refund` | Administrator | Marks a received donation refunded. |

## 7. Data and privacy

- A donation row holds: donor uid, cause, amount in cents, currency, status, reference, idempotency key,
  an optional donor-typed bank reference, and timestamps.
- It holds **no child name, age, level, answer, points or progress**, and no personal detail beyond the
  donor's own account uid.
- Administrator lists show a truncated donor uid, not a name or email. If support needs to contact a
  donor, the administrator uses the existing accounts screen.
- The export and delete screens keep working: a donation is the adult's own record, and deleting a
  learner's data does not touch another adult's donation. A donor's own deletion request is handled by
  the existing `data_requests` flow; the donation rows are keyed by the donor uid, so they can be found
  and removed if the owner decides donations are in scope for deletion.
- Nothing is logged to a third party, and no analytics are added.

## 8. Child safety

| Rule | How it is met |
|---|---|
| Do not pressure children | The child view has no amount, no button and no prompt. The modal says supporting is voluntary and changes nothing. |
| Voluntary | Every adult screen says it is voluntary, can be cancelled before sending, and does not change learning. |
| No manipulation, competition or rankings | No public totals, no leaderboard, no badges, no streaks, no "most needed" urgency. |
| Guardian permissions | Only an adult account can donate; a child account is refused on the server, not just in the UI. |
| No child personal data | Donation rows contain no child data at all. |
| Clear confirmation and cancellation | Review step before confirm; cancel at review, cancel a waiting record, and the donor cannot cancel after saying they sent money (an administrator then decides). |
| Safe by default | Payments are off unless the owner configures them; a missing number or flag shows an honest "not open" state and refuses to create anything. |

## 9. What is needed before live payments

Nothing below has been done, and none of it should be done without the owner's decision.

1. **Owner approvals.** Organisation and legal sign-off to collect donations, a named person who checks
   transfers, and a stated refund policy.
2. **PayNow destination.** A Medhora PayNow account (UEN or mobile number) that the organisation
   controls. The owner supplied a PayNow number privately; it is deliberately **not committed**, because
   this repository is public. Set it as a Worker secret:
   ```bash
   cd medhora
   npx wrangler secret put DONATION_PAYNOW_NUMBER   # the number, with country code
   npx wrangler secret put DONATION_PAYNOW_NAME     # the name shown next to it, optional
   npx wrangler secret put DONATIONS_LIVE           # value: 1
   ```
   `DONATIONS_LIVE=1` and a valid number are both required. Without either, `paymentsEnabled` is false,
   `POST /api/donations` returns 409 `PAYMENTS_DISABLED`, and the page says support is not open.
   `/admin/donations` shows a payment status panel with the live switch, the configured PayNow number
   and, while donations are off, the exact settings needed to open them, so the owner can check the
   configuration without reading the Worker code. A child account never receives any of this.
3. **Migration.** `medhora/migrations/0019_donations.sql` has not been run on Turso. Apply it with the
   TASK-041 backup guard as part of a release, per the repository rules.
4. **Daily process.** Someone checks the Medhora account and uses `/admin/donations` to mark each
   transfer received or not matched, with a note.
5. **Optional later work.** Automated bank reconciliation, email receipts, and a card acquirer (which
   would need its own provider, keys, webhooks and server-side verification). None of these are built.

## 10. Not built (on purpose)

- No card, Apple Pay, Google Pay or bank-debit collection, and no provider SDK.
- No automated verification of a transfer; verification is a recorded administrator decision.
- No public donation total and no donor list.
- No points donations, no donations from a child account, no donation in exchange for points or
  features.
- No recurring or monthly donation.
- No email or SMS receipt.

## 11. Tests and checks

| File | What it covers |
|---|---|
| `medhora/tests/donations.test.ts` | 20 Worker tests against a real in-memory SQLite database built from the migrations: 401 without a token, causes for an adult, child refused and no row written, teacher/reviewer/disabled refused, creation with a reference and payment details, duplicate idempotency key returns one row and one `created` event, amount bounds, unknown cause, fractional cents, weak key, cross-donor privacy (404 on read, cancel and submit), cancel once then 409, submit then cancel refused, long reference trimmed, payments switched off (409 `PAYMENTS_DISABLED`), five-open-donation cap (429), administrator-only list, verify and totals, duplicate verify 409, event history with the admin role, reject needs a note, refund only after receipt, the administrator payment status with donations on and off, and no payment details for a child account. |
| `medhora/tests/donations-ui.test.tsx` | 11 screen tests driving the real page and client against a stateful fake server: full choose → amount → review → confirm → transfer note path, recipient/amount/currency/status on review, "not paid yet" wording, back and cancel before confirming, amount below the minimum, double confirm makes one donation, cancel from the record, the waiting card closing when the donor cancels, totals from received donations only, child view with no controls, payments-off state, load error with retry, signed-out sign-in prompt. |
| `medhora/tests/donations-workflow.test.ts` | 1 test that walks the whole path in order against a real database built from the migrations: browse the causes, confirm one record with a reference and the PayNow number, repeat the same submit and get the first record back, mark the transfer sent, see the amount as pending and not received, a child refused and given no payment details, another grown-up getting 404, the administrator checking the transfer, the donor total turning into money received only after that check, and the donor refused when they try to mark their own donation paid. |
| `medhora/tests/admin-donations-ui.test.tsx` | 8 administrator tests: the payment status panel showing the live switch and payee number, the switched-off panel naming the settings to change, confirm marks received and sends the note, reject needs a note before Confirm enables, refund only for a received donation, status filter, non-administrator is blocked, signed-out prompt. |
| `medhora/tests/support-modal.test.tsx` | 3 tests for the shell entry point: the modal is honest, links to `/donate`, has no "disabled pending verification" text, closes, and opens from the account menu. |

Commands run in `medhora/`: `npm run lint` (0 errors, the 2 existing `TopicVideo.tsx` warnings),
`npm run typecheck`, `npm run test` (full Vitest suite), `npm run build`.
