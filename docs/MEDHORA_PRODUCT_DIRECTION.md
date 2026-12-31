# MEDHORA product direction

**Brand:** MEDHORA  
**Tagline:** Learn Smarter. Grow Further.  
**Product promise:** A free, child-centred adaptive learning platform that helps students understand concepts through diagnosis, teaching, practice, feedback and adaptation.

## Product requirements captured from the master brief

- No subscriptions, paid tiers, paywalls, expiring trials or paid feature limits. Core learning remains free.
- Initial curriculum: Singapore Primary Mathematics P1–P6; P5–P6 support separate Standard and Foundation pathways.
- Preserve curriculum hierarchy and exact syllabus mapping. Do not invent objectives or merge pathways.
- Personalisation is evidence-based and provisional. Do not use student self-ratings, one-answer mastery judgements, public rankings or permanent learner labels.
- Question generation must be paired with independent structural, mathematical, curriculum and solution validation. Unvalidated content must not be delivered to students.
- Marking should award justified partial credit and use deterministic calculation where possible.
- The tutor should be age-appropriate, supportive, privacy-aware and should provide hints before revealing answers.
- Video teaching must be genuinely generated or clearly presented as an alternative lesson format; never show fake generation success.
- Student, parent/guardian, reviewer and administrator workspaces must have role-appropriate access.
- Minimise student data and preserve guardian consent, isolation, deletion and audit controls.
- Donations, if ever enabled, remain optional and separate from learning. Do not expose a donation destination or imply charity/tax status before adult authorisation and legal/provider verification.

## Brand and experience direction

Use a premium, modern and welcoming identity: elegant violet, soft lavender, white and silver surfaces with restrained dark-purple text. Use subtle gradients, rounded cards, clear typography and responsive layouts. Keep learning content readable and age-appropriate; preserve distinct semantic colours where they help students distinguish mathematical strands. Avoid a dark, corporate dashboard feel.

## Current repository alignment and decisions

1. The current repository is not a blank Supabase application. Its live P6 pilot currently uses a Cloudflare Worker with Cloudflare D1 as the canonical application database and Firebase Authentication for identity. D1 is the live system of record; Turso is not the canonical live backend. The master brief proposes Supabase. Do not silently replace the live backend or create a second source of truth. Any backend migration requires a separate architecture decision, data migration plan, security review and rollback strategy.
2. The existing source app contains student, parent, reviewer and administrator workspace foundations, curriculum and adaptive-learning logic, and a governed P6 review/release workflow. Keep these working capabilities intact during the brand refresh.
3. The live P6 pilot has stricter content publication controls than the broad product brief describes. AI-generated content must not bypass independent review or the existing fail-closed publication gate. The master brief's request for fully dynamic AI generation must therefore be implemented as a draft-generation pipeline with deterministic validation and independent human review before release—not as direct unreviewed delivery.
4. The current live P6 scope is not evidence that all P1–P6 pathways, all AI features or unrestricted onboarding are production-ready. Do not advertise unavailable features as complete.
5. The current product status and release gates remain authoritative in the handover and production-readiness documents. This file records product direction; it does not override those controls.

## Delivery sequence

1. Apply the MEDHORA identity and accessible visual system without changing learning or backend behaviour.
2. Audit existing screens and connected functionality against all 22 sections of the master prompt; classify each requirement as implemented, partial, missing, blocked or not applicable.
3. Reconcile curriculum coverage and pathway gaps against the authoritative October 2025 MOE syllabus PDF. The source PDF must be present in the repository or supplied as an accessible project file before claiming a complete import.
4. Implement and validate AI question generation, independent validation, fair marking and tutoring behind existing security and content-governance controls. Do not expose unvalidated AI output directly to learners.
5. Complete evidence-based adaptive learning, parent visibility and genuine lesson/video alternatives; use an honest animated-slide fallback when a video provider is not configured.
6. Complete child privacy, role isolation, accessibility, operational and release gates. Keep the current D1/Firebase architecture until a separately reviewed ADR approves any migration.

## Collaboration rule

Work on an isolated feature branch, inspect recent commits and open pull requests before touching shared files, and do not overwrite or revert concurrent work. Reconcile against the latest `main` before proposing integration.
