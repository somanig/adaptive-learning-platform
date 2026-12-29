# Changelog

All notable changes to this project are documented here.

## [0.1.0-alpha.1] - 2026-12-29

This is a **source-only technical preview**, not a production launch.

### Added
- Initial versioned release of the Making Working Apps adaptive learning platform repository.
- Student, Parent/Guardian, Content Reviewer and Administrator workspace foundations.
- Evidence-led Student Learning Profile foundations, objective-level learning states and adaptive learning structures.
- P6 Standard runtime bank with 6,400 records across eight microtopics.
- Server-side question evaluator metadata with student DTO filtering and generated-artifact parity checks.
- Cloud CI coverage for typecheck, application verification, production build, TypeScript tests, Chromium desktop/mobile smoke tests and Firestore Rules Emulator tests.
- Production HTTPS origin validation and dependency-aware `/api/ready` endpoint.
- Production readiness tracker, release runbook and architecture decision record.

### Fixed
- P1 repeated question-stem and grammar repair in the tracked corpus.
- P6 authored difficulty metadata preservation and generated artifact drift checks.
- Production URL validation now rejects HTTP origins.

### Known limitations
- P6 runtime coverage is 8/14 Standard microtopics and 0/9 Foundation microtopics. Six Standard and all nine Foundation microtopics remain incomplete.
- No hosted staging or production deployment is included.
- Real-account authentication, guardian-child access, live Firestore persistence/rules, migration, backup/restore and rollback are not staging-verified.
- No real learner data is authorised. Use synthetic data only.
- The repository is public, but has no open-source licence in this alpha. Do not assume public visibility grants reuse rights.
- No MOE endorsement or MOE authorship is claimed for generated learning content.
- Not suitable for high-stakes assessment or unsupervised real-child account onboarding.