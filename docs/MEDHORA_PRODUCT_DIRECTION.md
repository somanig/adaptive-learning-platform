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

1. The current repository is not a blank Supabase application. Its live P6 pilot currently uses a Cloudflare Worker with Turso as the canonical application database and Firebase Authentication for identity. The master brief proposes Supabase. Do not silently replace the live backend or create a second source of truth. Any backend migration requires a separate architecture decision, data migration plan, security review and rollback strategy.
2. The existing source app contains student, parent, reviewer and administrator workspace foundations, curriculum and adaptive-learning logic, and a governed P6 review/release workflow. Keep these working capabilities intact during the brand refresh.
3. The live P6 pilot has stricter content publication controls than the broad product brief describes. AI-generated content must not bypass independent review or the existing fail-closed publication gate.
4. The current live P6 scope is not evidence that all P1–P6 pathways, all AI features or unrestricted onboarding are production-ready. Do not advertise unavailable features as complete.
5. The current product status and release gates remain authoritative in the handover and production-readiness documents. This file records product direction; it does not override those controls.

## Delivery sequence

1. Apply the MEDHORA identity and accessible visual system without changing learning or backend behaviour.
2. Audit existing screens against the student, parent, reviewer and administrator requirements; improve the student journey first.
3. Reconcile curriculum coverage and pathway gaps against the authoritative syllabus source.
4. Implement and validate the AI question, marking and tutor capabilities behind the existing security and content-governance controls.
5. Complete adaptive learning, parent visibility and genuine lesson/video alternatives.
6. Revisit backend architecture only through an approved ADR; then complete privacy, accessibility, operational and release gates.

## Collaboration rule

Work on an isolated feature branch, inspect recent commits and open pull requests before touching shared files, and do not overwrite or revert concurrent work. Reconcile against the latest `main` before proposing integration.
