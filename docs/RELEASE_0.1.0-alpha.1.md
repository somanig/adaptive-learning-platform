# v0.1.0-alpha.1 — Release decision and acceptance record

**Release class:** Public GitHub source pre-release / technical preview  
**Release date:** 29 December 2026  
**Audience:** Developers and adult-led evaluators using synthetic data only  
**Production status:** Not production-ready; no hosted deployment  
**Release owner:** Product owner  
**Published release:** [GitHub v0.1.0-alpha.1](https://github.com/somanig/adaptive-learning-platform/releases/tag/v0.1.0-alpha.1)  
**Tag target:** `5883e1e8c1ccb84abcab514a2cc7fa1c4955dede`  
**Release ID:** `502354632`

## Why this release exists

Create a reproducible, versioned source checkpoint so development, review and future Google AI Studio/ChatGPT work can refer to one immutable baseline. This release demonstrates that the repository has a working application foundation and a repeatable cloud CI pipeline. It is not a declaration that the P6 product is complete.

## Included

- React/Vite/TypeScript frontend and Express/Node API.
- Firebase Authentication/Firestore integration and Firestore rules.
- Student, Parent/Guardian, Reviewer and Administrator workspace foundations.
- Evidence-led SLP and adaptive-learning foundations.
- 6,400 P6 Standard runtime questions across eight microtopics.
- Server-side evaluator metadata and student DTO filtering.
- P1 duplicate-stem repair.
- Production HTTPS configuration validation and dependency-aware readiness endpoint.
- Cloud CI with build, typecheck, TypeScript tests, Chromium desktop/mobile smoke tests and Firestore Rules Emulator checks.
- Architecture and release readiness documentation.

## Deliberately not included / not claimed

- No live app URL, cloud deployment, hosting configuration, live Firestore migration or production data.
- No complete P6 syllabus: 6/14 Standard and 9/9 Foundation topics are missing from runtime.
- No real child account onboarding, guardian-child linking verification or live account-isolation evidence.
- No staging-verified backups, restore, monitoring, incident response or rollback.
- No independent safeguarding, privacy, consent or accessibility sign-off.
- No MOE approval, endorsement or claim that generated questions are MOE-authored.
- No licence grant; public repository visibility is not a licence.
- Not for high-stakes assessment.

## Release acceptance evidence

- PR #84: P1 duplicate repair merged; strict validation passed before merge.
- PR #85: P6 internal difficulty/evaluator boundary and generated artifact checks merged.
- PR #86: production release runbook and execution tracker merged.
- PR #87: HTTPS-only production APP_URL and `/api/ready` merged after exact-head CI success.
- Main Cloud CI run #1314 passed on commit `714d91435e458af48ec7ec844bd84436aa6fab10`.
- Main Cloud CI run #1319 passed on PR #86 merge commit `55675cf99c0fd67cbc7f674f772f62782953692c`.
- Main Cloud CI run #1321 must pass on PR #87 merge commit `9721b071fb2e0373593ce6443b0311d01c7f77e6` before the release-preparation PR is merged.
- PR #88 exact-head Cloud CI #1322 passed: [run 52519427170](https://github.com/somanig/adaptive-learning-platform/actions/runs/52519427170).
- Main Cloud CI #1323 passed on the release commit: [run 52519906923](https://github.com/somanig/adaptive-learning-platform/actions/runs/52519906923).
- GitHub release/tag `v0.1.0-alpha.1` was created and verified against the release commit.

## Operational restrictions

- Keep all learner data synthetic.
- Do not enable public registration or direct children to a live service.
- Do not use the current development Firebase project as staging or production.
- Do not run production migrations or deploy Firestore rules from this source release.
- Do not advertise this alpha as complete P6 curriculum coverage.

## Next milestone: hosted, controlled P6 pilot

1. Complete all 23 P6 Standard/Foundation runtime microtopics and validate coverage.
2. Finalise a staging Firebase project and the Cloud Run billing decision.
3. Verify authentication, guardian-child relationships, consent, access isolation and persistence with synthetic identities.
4. Complete security, safeguarding, privacy, accessibility and operational drills.
5. Only then consider a controlled real-learner pilot and a later beta/production release.