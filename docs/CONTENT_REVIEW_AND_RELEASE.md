# Content review and release runbook

This runbook covers per-question reviewer sign-off and safe topic release for the Cloudflare Workers/D1 application. It does not deploy anything and does not change live data. Only an authorised reviewer or administrator acting in the deployed application can create a real sign-off or release.

## Schema migrations

Apply these migrations through the normal ordered Wrangler D1 migration process. Do not run ad-hoc SQL against the live database.

- `cloudflare/migrations/0010_question_signoffs.sql` — adds `questions.content_review_pass`, creates `question_signoffs`, and adds triggers that start a new review pass and withdraw a released topic when question content or a sign-off changes.
- `cloudflare/migrations/0011_release_audit.sql` — creates `release_audit` for release and withdrawal records.

A sign-off row is stored for one question and one review pass. It includes the question content hash, reviewer user id, decision (`approved` or `rejected`), comment and timestamp. If a question's text, answer or review content changes, its review pass increases and its content hash changes. The old sign-off stays as history but can no longer satisfy the gate.

## Reviewer: sign off a topic

1. Sign in to the Cloudflare application with an enabled `reviewer` or `admin` account.
2. Select the topic in the topic list.
3. Open **Content sign-off and release** and review the current question in the reviewer queue.
4. Check the question text, answer, topic, review dimensions (`curriculum`, `mathematics`, `hintSafety`), content pass, content hash and every required check.
5. Enter a short comment and select **Sign off question** or **Reject question**.
6. Move through the queue with **Previous** and **Next**. The summary shows approved, rejected and missing sign-offs.

The server records the reviewer user id from the verified sign-in token. Do not enter another person's user id. Never create sign-offs in seeds, scripts, migrations or documentation. Only a reviewer's own action creates a real decision.

## Administrator: check the release gate

The server-side function `evaluateTopicReleaseGate` in `cloudflare/reviewRelease.ts` answers whether a topic can be released and returns every blocking reason. The HTTP equivalent is `GET /api/release-gate/:topicId`.

A topic can be released only when all of these are true:

- the topic exists and has at least one question;
- every question matches the current topic content digest;
- every question is marked valid and passes the existing content checks (`publicationStatus` is `published`, `quarantineStatus` is `none`, and `requiresHumanReview` is not set);
- every question has a valid answer that passes the deterministic evaluator self-check;
- every question has a current `approved` sign-off for its current review pass and content hash.

If any check fails, the gate returns exact reasons that name the question and the failed check or sign-off state.

## Administrator: release and withdraw topics

Use the admin panel in **Content sign-off and release**:

- **Release this topic** releases the selected topic when the gate passes.
- **Release selected topics** releases one or more selected topics in one transaction. If any selected topic fails the gate, the whole batch is refused and no topic in that batch is released.
- **Withdraw this topic** clears the release and asks for a reason.

Every release and withdrawal writes a `release_audit` row with the batch id, action, topic id, digest, administrator user id, timestamp and reason (for withdrawal). The HTTP endpoints are:

- `POST /api/release-batch` with `{ "topicIds": ["topic-id"] }` (administrator only).
- `POST /api/withdraw-batch` with `{ "topicIds": ["topic-id"], "note": "Reason" }` (administrator only).

A reviewer cannot release or withdraw a topic. Any new sign-off or content edit also withdraws a released topic automatically, so it must pass the gate and be released again.

## Reviewer and admin API summary

All endpoints require a verified Firebase bearer token and an enabled D1 user account.

- `GET /api/signoff-queue/:topicId` — reviewer queue with question text, answer, topic, dimensions, checks, content hash, review pass and current sign-off.
- `POST /api/signoff/:topicId/:questionId` — body `{ "decision": "approved" | "rejected", "comment": "Short comment", "expectedContentHash": "optional current hash" }`. A stale content hash is refused with `409`. The decision and its audit row are written in one transaction.
- `POST /api/signoff-batch/:topicId` — reviewer or admin. Body `{ "comment": "Short comment" }`. Approves every question in the topic that passes all checks and is not already approved for the current content. Questions that fail a check are skipped and counted. The whole batch, including one `review_events` audit row per approved question, is written in one transaction: if any write fails, no sign-off in the batch is saved. The response is `{ "approved": number, "skipped": number }`.
- `GET /api/release-gate/:topicId` — gate result with `canRelease` and `reasons`.
- `GET /api/release-gates` — gate summary for all topics. Topics that already fail a cheap check show grouped blocker counts instead of one reason per question; only a topic that passes those checks gets the full per-question evaluation.
- `POST /api/release-batch` — administrator batch release.
- `POST /api/withdraw-batch` — administrator batch withdrawal with a reason.

## Tests and checks

Run the normal repository checks:

```powershell
bun run lint
bun run test
bunx tsx --test tests/*.test.ts
bun run cf:build
```

`tests/reviewRelease.test.ts` uses clearly marked synthetic fixtures to check the queue, sign-off records, refusal with one unapproved question, approval of a fully signed-off topic, refusal after a text edit, batch audit and withdrawal. Those fixtures are never loaded into a live database.
