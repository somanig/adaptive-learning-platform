# Public routes, rate limits and replies

One page for the new API Worker (`api/worker/`). Every route has a rate limit.
A signed-in caller is counted by user id. A public caller is counted by client
IP (`CF-Connecting-IP`). Limits are per bucket, per key, per minute.

| Route | Caller | Limit | Reply fields |
|---|---|---|---|
| `GET /api/health` | public | 300/min per IP | `ok` |
| `POST /api/auth/login` | public, wired later | 10/min per IP (tighter) | `error`, `message` (501 until wired) |
| `POST /api/report` | student | 5/min per user (tighter) | `report.id`, `report.itemId`, `report.objectiveId`, `report.reason`, `report.status`, `report.at`, `duplicate` |
| `GET /api/report` | admin | 120/min per user | `reports[].id`, `reports[].itemId`, `reports[].objectiveId`, `reports[].reason`, `reports[].status`, `reports[].at` |
| `GET /api/config` | public | 120/min per IP | `configured`, `firebase.apiKey`, `firebase.authDomain`, `firebase.projectId`, `firebase.appId` (or only `configured: false`) |
| `GET /api/subjects` | public | 120/min per IP | `subjects` |
| `GET /api/me` | any signed-in role | 120/min per user | `user.id`, `user.role` |
| `GET /api/me/profile` | any signed-in role | 120/min per user | `profile.persona`, `profile.fullName`, `profile.age`, `profile.primaryLevel`, `profile.mathsPathway`, `profile.practiseAsStudent` (or `profile: null`) |
| `GET /api/me/summary` | student practice profile | 120/min per user | `attempts`, `correct`, `incorrect`, `topicsPractised`, `activityDaysLast7`, `lastActive`, `points`, `streakDays`, `activityDatesLast7`, `recentAttempts[]` (`attemptId`, `curriculumId`, `topic`, `outcome`, `createdAt`), `accuracyByTopic[]` (`topic`, `correct`, `incorrect`, `accuracy`) |
| `POST /api/practice/sessions` | student | 30/min per user | `session.id`, `session.learnerId`, `session.kind`, `session.objectiveId`, `session.startedAt`, `session.endedAt` |
| `POST /api/practice/attempts` | student | 30/min per user | `outcome`, `correct`, `correctAnswer`, `steps`, `duplicate`, `attempt.id`, `attempt.sessionId`, `attempt.learnerId`, `attempt.itemId`, `attempt.generatedItemId`, `attempt.response`, `attempt.correct`, `attempt.outcome`, `attempt.timeMs`, `attempt.hintsUsed`, `attempt.misconceptionCode`, `attempt.at` |
| `POST /api/practice/answer` | student | 30/min per user | `outcome`, `correctAnswer`, `steps`, `duplicate` |
| `POST /api/guardian/link` | guardian | 30/min per user | `linked`, `learnerId` |
| `GET /api/guardian/children` | guardian | 120/min per user | `children[].learnerId`, `children[].fullName`, `children[].primaryLevel`, `children[].mathsPathway`, `children[].consentActive`, `children[].scopes`, `children[].linkedAt` |
| `POST /api/guardian/consent` | guardian | 30/min per user | `ok`, `learnerId`, `scope`, `granted` |
| `POST /api/guardian/export` | guardian | 30/min per user | `requestId`, `status`, `exportedAt`, `profile`, `attempts`, `links`, `consents`, `loginHistory` |
| `POST /api/guardian/delete` | guardian | 30/min per user | `requestId`, `status`, `deleted` |
| `POST /api/review/:topicId/:questionId` | reviewer or admin | 30/min per user | `saved` |
| `POST /api/signoff/:topicId/:questionId` | reviewer or admin | 30/min per user | `saved`, `signoff`, `contentHash`, `reviewPass` |
| `POST /api/signoff-batch/:topicId` | reviewer or admin | 30/min per user | `approved`, `skipped` |
| `POST /api/release/:topicId` | admin | 30/min per user | `released` |
| `POST /api/withdraw/:topicId` | admin | 30/min per user | `withdrawn` |
| `POST /api/release-batch` | admin | 30/min per user | `released`, `batchId`, `releasedTopics` (or `released`, `refused`, `error`) |
| `POST /api/withdraw-batch` | admin | 30/min per user | `withdrawn`, `batchId`, `withdrawnTopics` (or `withdrawn`, `refused`, `error`) |
| `PATCH /api/admin/accounts/:uid`, `PATCH /api/admin/users/:uid` | admin | 30/min per user | `updated`, `account.uid`, `account.role`, `account.enabled` |
| `PATCH /api/admin/students/:uid/profile` | admin | 30/min per user | `updated` |
| `GET /api/content/*` | public, wired later | 120/min per IP | `error`, `message` (501 until wired) |
| `POST /api/content/*` | public, wired later | 30/min per IP | `error`, `message` (501 until wired) |
| `GET /api/learning/*` | public, wired later | 120/min per IP | `error`, `message` (501 until wired) |
| `POST /api/learning/*` | public, wired later | 30/min per IP | `error`, `message` (501 until wired) |
| `GET /api/admin/summary` | admin | 120/min per user | `students`, `attempts`, `correct`, `incorrect`, `activeDaysLast7`, `objectivesPractised`, `curriculumObjectives` |
| `GET /api/admin/students` | admin | 120/min per user | `students[].uid`, `students[].displayName`, `students[].level`, `students[].pathway`, `students[].attempts`, `students[].lastActive` |
| `GET /api/admin/students/:uid` | admin | 120/min per user | `student.uid`, `student.displayName`, `student.level`, `student.pathway`, plus the summary fields above |
| `POST /api/admin/*` | public, wired later | 30/min per IP | `error`, `message` (501 until wired) |
| `PUT /api/admin/*` | public, wired later | 30/min per IP | `error`, `message` (501 until wired) |
| `PATCH /api/admin/*` | public, wired later | 30/min per IP | `error`, `message` (501 until wired; question edits stay here) |
| `DELETE /api/admin/*` | public, wired later | 30/min per IP | `error`, `message` (501 until wired) |

## What happens at the limit

The reply is 429 with `Cache-Control: no-store` and `Retry-After` in seconds.
The body has two short fields and no other detail:
`{ "error": "rate_limited", "message": "Too many requests. Please try again later." }`

One monitoring event is logged per blocked request. Its name is
`rate_limit.blocked`, its level is `warn`, and its fields are `bucket`,
`keyType` (`user` or `ip`) and `route`. It never holds a user id, an IP address,
a token or a request body. A broken monitor never changes the reply.

## Samples

Each route above has one sample reply file in `api/worker/tests/samples/`.
The files hold made-up ids and values only. `api/worker/tests/routeSamples.test.ts`
and `api/worker/tests/writeRoutes.test.ts` check the reply shape of every route
against its sample file. The write-route tests also cover 401, 403, 429 and the
guardian scope refusal.
