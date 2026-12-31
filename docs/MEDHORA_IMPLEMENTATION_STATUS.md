# MEDHORA implementation status

**Status: INCOMPLETE — not approved for unrestricted production or real learner data.**

This tracker maps the MEDHORA master prompt to the repository as documented on 31 December 2026. A feature is not complete merely because a screen, type, seed, mock or draft exists. Completion requires connected behaviour, security controls, tests and evidence.

## Product-wide non-negotiables

- Learning remains free; no subscriptions, paid tiers, paywalls, compulsory payments or payment-gated features.
- Donations remain disabled until an authorised adult verifies ownership, consent and legal/provider eligibility. The proposed PayNow destination must remain hidden and admin-controlled.
- Use synthetic learner data until child-safety, consent, privacy, isolation, deletion and operational release gates are closed.
- Never expose canonical answers or marking internals to student clients.
- Do not release AI-generated content until deterministic validation and required independent human review pass.
- Do not claim MOE endorsement or approval.
- Do not claim a feature is AI-powered, video-generated or payment-enabled unless the real integration is configured and verified.

## Phase-by-phase acceptance tracker

| Prompt section | Requirement | Current repository evidence/state | Status | Acceptance evidence still required |
|---|---|---|---|---|
| 1 | Product vision and learning cycle | Adaptive-learning foundations and workspaces exist; live service is a restricted P6 pilot | Partial | End-to-end diagnose, teach, practise, grade, analyse and adapt flow across supported pathways |
| 2 | Free product and optional donations | No payment tiers documented; donation destination not activated | Partial | Automated absence-of-paywall checks; admin-controlled donation setting; adult verification before public destination |
| 3 | MEDHORA brand and responsive experience | Brand refresh is in PR #159; main React app and Cloudflare P6 pilot styling changed on feature branch | Partial | Exact-head CI, visual review, accessibility and responsive browser checks |
| 4 | P1–P6 Mathematics; P5/P6 Standard and Foundation | Curriculum and P6 pilot foundations exist; live pilot is not all-pathway coverage | Partial | Verify each level/pathway end-to-end; keep Science/English unavailable until implemented |
| 5 | Complete MOE October 2025 curriculum hierarchy | Existing curriculum artifacts and P6 catalogue; handover documents incomplete P6 runtime coverage | Blocked / partial | Authoritative Mathematics.pdf, exact objective-by-objective import and independent syllabus reconciliation, including P6 transition |
| 6 | Multi-question AI diagnostic | Evidence-based adaptive engine foundations exist | Partial | Verified multi-item diagnostic, confidence/consistency logic, misconception/prerequisite detection and learning-plan tests |
| 7 | Dynamic AI question engine | Question repository and generated/draft banks exist; this does not prove fully dynamic generation for every learner | Partial | Real provider integration, batch adaptation, one-at-a-time delivery, history-aware generation and honest provider failure |
| 8 | Independent question validation | Draft validation and question-bank safeguards exist | Partial | Independent mathematical verification, curriculum/pathway matching, bounded retries, failure logs and adversarial tests |
| 9 | Fair partial-credit marking | Server-side evaluation and marking foundations exist | Partial | Rubric-level intermediate-step scoring, deterministic numeric checks, uncertainty escalation and feedback tests |
| 10 | Personal AI tutor | Existing lesson/tutor-related foundations require end-to-end audit | Partial / unverified | Real connected tutor, safe hint-first behaviour, contextual follow-ups, privacy and provider-failure tests |
| 11 | Personalised teaching videos | No verified production video-generation pipeline established by current handover | Missing / blocked | Real provider integration or clearly labelled working animated-slide/narration/caption fallback; no fake generation claims |
| 12 | Adaptive learning engine | Evidence-based adaptive engine and objective-state foundations exist | Partial | Validated mastery, prerequisites, difficulty, retention and recommendation behaviour; no pathway auto-switch |
| 13 | Student dashboard | Student workspace exists in source app | Partial | Verify persisted learner state and every dashboard action; no synthetic-only controls presented as live |
| 14 | Parent dashboard | Parent workspace and guardian-link foundations exist | Partial | End-to-end guardian-child linking, server authorisation, progress views and cross-family isolation tests |
| 15 | Admin dashboard | Reviewer/admin workspaces and governance foundations exist | Partial | Verify user, curriculum, generation, grading, lesson, analytics, cost and donation settings are real and role-protected |
| 16 | Student onboarding | Firebase identity and role approval foundations documented | Partial | Minimal-data onboarding, guardian consent, pathway selection and negative authorisation tests |
| 17 | Supabase backend proposal | Live architecture is Cloudflare Worker + D1 + Firebase Authentication; D1 is system of record | Architecture conflict | No silent migration. Separate ADR with migration, security, cost and rollback plan before adopting Supabase |
| 18 | AI integrations and operations | Google GenAI dependency and AI provenance/usage foundations exist; complete provider coverage is unproven | Partial | Server-only credentials, provider adapters, structured schema checks, limits, retries, monitoring and real integration tests |
| 19 | Child safety and privacy | Consent, role and isolation foundations exist; handover explicitly says NO-GO for real learner data | Partial / release blocker | Consent, guardian linkage, least privilege, retention/deletion, abuse testing, privacy review and incident procedures |
| 20 | Future subject expansion | Subject-aware foundations may exist; no complete Science/English products are claimed | Planned | Keep future subjects disabled until subject-specific curriculum, validation and grading are complete |
| 21 | Eight delivery phases | Foundations and a governed P6 pilot exist; the complete eight-phase product is not delivered | Partial | Close every phase's acceptance criteria with test and release evidence |
| 22 | Connected functionality, testing and maintainability | CI, tests, governed deployment and runbooks are documented | Partial | Exact-head CI, end-to-end browser tests, operational checks and truthful release decision |

## Architecture decision

The master prompt proposes Supabase. The repository's documented live architecture is Cloudflare Workers + D1 with Firebase Authentication. D1 is the system of record. This tracker does not authorise a backend migration or a parallel database. Any change requires an architecture decision record, migration plan, security review, cost review, rollback plan and verified data reconciliation.

## Immediate blockers and delivery order

1. Locate and version the authoritative Mathematics.pdf (MOE Primary Mathematics Syllabus, October 2025) in project files. Without it, do not claim complete curriculum import.
2. Run the full CI gate and inspect the exact main/PR tree. Do not infer test success from a missing workflow status.
3. Make the core student learning loop real and connected before adding decorative or future-facing screens.
4. Complete generation → deterministic validation → independent review → secure delivery → marking → tutor feedback.
5. Verify P1–P4 common syllabus and separate P5/P6 Standard and Foundation coverage.
6. Verify real persistence and role isolation for every parent/admin action.
7. Implement a genuine video provider or honest animated lesson fallback.
8. Keep real learner onboarding and public donations disabled until all relevant gates pass.

## Release decision

**NO-GO** for unrestricted public launch, real learner data or public donations at this point. A brand refresh or successful build alone does not satisfy the master prompt. The existing restricted P6 pilot remains subject to its current release gates.

## Verification record

- Repository: som anig/adaptive-learning-platform
- Branch: feat/medhora-brand-refresh
- Date: 2026-12-31
- No local build or test execution is claimed in this record.
- No production deployment or database migration is authorised by this work.