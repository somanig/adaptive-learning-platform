# P6 collaborative review and release

## Review workflow

Verified reviewers and administrators can open **P6 collaborative review** from their workspace. Select a topic and navigate its questions. Review curriculum alignment, mathematical correctness and hint safety. Record a reason when requesting changes. Decisions are saved immediately and topic progress refreshes every 20 seconds. The activity view records recent decisions and releases.

Each question needs approvals in all three areas from at least two distinct accounts. A reviewer can update their own decision. Another reviewer cannot overwrite it. Reviewers can work on different questions or dimensions concurrently. Coordinate assignments in the team’s usual channel to avoid duplicating work.

An administrator can release a topic after every question has independent approval and passes automated validation. The administrator can withdraw a release with a reason. Any new review decision withdraws the topic automatically. Production learner delivery only serves topics with a release matching the current content digest. Editing source content changes the digest and requires fresh review before release. The first guided question is used as the topic’s worked example and is excluded from question delivery.

## Operations

Provision verified reviewer accounts through the trusted `userRoles/{uid}` mechanism and administrators through `admins/{uid}`. See [administrator provisioning](ADMIN_ROLE_PROVISIONING.md). Never grant roles through client settings. The review service stores decisions and audit events in `p6ReviewTopics` using the server Admin SDK. Clients cannot access these collections directly.

Deploy the server with `content/drafts/question-bank` available under its working directory, the generated runtime data and the production frontend build. Configure Firebase Admin for the intended project and database. Deploy the updated Firestore rules with the application before opening learner access. Verify the reviewer and administrator roles, review persistence, release and withdrawal in an isolated staging environment first. Check `/api/ready` for service readiness and the review workspace for individual topic release status. Service readiness does not certify that every topic is released.

The review catalog is cached for the server process lifetime. Restart the server when deploying source changes. All reviewers should use the same deployed revision. The older static review manifest and generation checks remain useful for source and preview verification. The production learner release gate uses the collaborative review records.

No human approvals or production releases are created by tests or by merging this code. The admin must release each reviewed topic in the production workspace before learners can access it.


## Batch-review limitation — 30 December 2026

The current workflow is a per-question review workflow. It does not provide a bulk approve, approve-selected, approve-all or multi-topic publish operation. A batch queue or assignment tool may be added to reduce navigation overhead, but it must still create a separate, attributable decision for every question, every review area and every required reviewer. It must not auto-approve content or allow one reviewer to satisfy the independent-review requirement for another.

The latest pilot handover and status are recorded in [P6 bulk approval process — status and handover](P6_BULK_APPROVAL_STATUS_2026-12-30.md). Account-request approval in the Cloudflare pilot is a separate workflow and must not be confused with content approval.
