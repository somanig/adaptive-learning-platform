# Cloudflare P6 Mathematics application — live Workers / D1 deployment

The P6 Mathematics application is already deployed and live on Cloudflare Workers and D1. “Pilot” is the historical name used during its implementation; it is not a separate future deployment. Firebase Authentication provides identity tokens, while D1 is the application system of record. Parent dashboards, the AI tutor and the full adaptive learning experience remain outside the current P6 application scope.

## Access and content

Select **Continue with Google** on the pilot sign-in page and choose a Google account. The first administrator is activated automatically when their verified email matches the address preconfigured by the deployment operator. Other verified users select **Request access**. Administrators can approve or deny requests and choose student or reviewer access from **Account approvals**.

Email and password sign-in remains available under **Use email and password**. It requires email verification. Password reset is available there.

Google sign-in is configured in the pilot's separate Firebase project. Its Authentication authorized domains include the Worker hostname. The Google OAuth client uses the Firebase project's `/__/auth/handler` redirect. Keep OAuth client secrets in Firebase and the support email in private deployment configuration. To set up a new project, configure the Firebase CLI `googleSignIn` provider as described in the [Firebase provider guide](https://firebase.google.com/docs/auth/configure-providers-cli), then authorize the new Worker hostname in Firebase Authentication settings.

If the Firebase verification page fails, sign in to the pilot and expand **Verification link not working?** Copy the link address from the email and paste it into the private field, then select **Verify email here**. The pilot checks the code with Firebase and confirms it belongs to the signed-in account. Never share the link or its code. Request a new email if the link has expired.

The first administrator is configured in the private D1 `bootstrap_admin` table. Insert one lowercase email into the singleton row before first activation. The Worker clears the email after a successful claim and only permits one initial administrator. Never commit the email to source control.

Accounts must have a verified Firebase email and an enabled entry in the D1 `users` table. Do not give students reviewer or administrator access.

```sql
INSERT INTO users(uid, role, enabled) VALUES ('FIREBASE_UID', 'admin', 1);
```

Use `student`, `reviewer` or `admin` as appropriate. To revoke access immediately, set `enabled=0` for the UID. The Worker checks this on each protected request. Do not put passwords or ID tokens in SQL or Git.

The 8,800 source questions are private in D1. No topic is released by the seed. Each question needs approvals for curriculum, mathematics and hint safety from at least two distinct reviewers. An administrator can then publish the topic. Changing a review withdraws the topic. Students see only released questions and receive server-side answer feedback. Review and release actions are recorded in `review_events`.

## Free plan usage

A local D1 simulation used four fictional students, each browsing and answering 500 questions. It measured 23,996 rows read, 8,004 rows written, 10,000 SQL queries and 4,000 Worker requests. Browsing accounted for 6,000 reads and no writes. Answers accounted for 17,996 reads and 8,004 writes. Authentication was simulated and initial seeding was excluded. Actual traffic, retries, database query plans and Worker CPU can differ.

Cloudflare currently lists free daily limits of 5 million D1 rows read, 100,000 rows written and 100,000 Worker requests. This scenario uses about 0.48%, 8.0% and 4.0% respectively. D1 writes include index and trigger effects. The initial remote seed wrote 35,269 rows and used about 51.43 MB. Free Worker CPU limits also apply. When free D1 daily limits are exceeded, queries can fail until the quota resets. Monitor usage in the Cloudflare dashboard before expanding the pilot.

See [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) and [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/). Firebase authentication has separate quotas and pricing. This setup does not enable paid plans.

## Development and deployment

Run `npm run lint`, `npm run cf:build`, `npm run cf:seed:generate` and `npm run cf:measure` from the repository root. The seed contains confidential answers and is generated under the ignored `.cloudflare` directory. Never serve or commit it.

For a new deployment, create a D1 database and a separate Firebase identity project with email/password enabled. Set `CF_ACCOUNT_ID`, `CF_D1_DATABASE_ID`, `FIREBASE_PROJECT_ID` and `FIREBASE_WEB_CONFIG` to the public Firebase web configuration JSON. Set `CF_FREE_PLAN_CONFIRMED=yes` only after checking the Cloudflare account is on Workers Free. Run `npm run cf:config` to create the ignored `wrangler.local.jsonc`. The script refuses to overwrite an existing configuration.

Apply the migration and import the generated seed using the same local configuration. Importing a changed revision withdraws affected topics. Back up and review the database before any later import.

```powershell
npx wrangler d1 migrations apply adaptive-p6-pilot --remote --config wrangler.local.jsonc
npx wrangler d1 execute adaptive-p6-pilot --remote --config wrangler.local.jsonc --file .cloudflare/generated/p6-seed.sql
npm run cf:deploy
```

After deployment, verify `/api/config`, sign-in, rejection of unenrolled accounts, review permissions, and an approved synthetic topic before enrolling learners. Firebase ID tokens can remain valid for up to about an hour after an identity change. Disable the D1 enrollment for immediate access removal. The application is already live. Before expanding access or deploying schema/content changes, verify the deployed Worker revision, applied D1 migrations, reviewer permissions, a synthetic approved topic, student delivery, backup and rollback readiness. Do not infer live D1 release state from the original seed report.


## Independent review and resumable review queues

A question requires **two distinct reviewer accounts for each** of the three review areas: curriculum alignment, mathematical correctness and hint safety. This means six attributable approval decisions per question, not merely two reviewers distributed across the three areas. A reviewer may update their own decision but cannot replace another reviewer's decision. A change request blocks publication until resolved; any review change withdraws a previously released topic.

Migration `0003_independent_reviewers.sql` changes the D1 review key to `(question_id, dimension, uid)`, preserving existing review records while allowing the second reviewer to submit an independent decision. Apply it through the normal ordered Wrangler D1 migration process before deploying the corresponding Worker code. Do not run ad hoc SQL against the live database.

The reviewer interface provides a resumable **Next needing my review** queue for the selected review area. It finds questions for which the signed-in reviewer has not yet recorded a decision. It does not approve questions automatically. Topic publication checks that every current valid question has two distinct approvals in every review area and has no outstanding change request.
