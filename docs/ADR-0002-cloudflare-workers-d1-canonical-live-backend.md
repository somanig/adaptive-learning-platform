# ADR 0002 — Cloudflare Workers / D1 as canonical live backend

- **Status:** Accepted
- **Date:** 30 December 2026
- **Decision owner:** Product owner
- **Scope:** Live platform and all forward P6 production development
- **Supersedes:** Earlier roadmap wording that treated Firebase/Firestore as the active application database or Cloudflare/D1 as a separate deployment candidate.

## Context

The platform is already live. The repository contains a Cloudflare Workers application backed by D1. The Worker uses Firebase Authentication only to verify identity tokens; application roles, enrolment, question content, review decisions, release state, attempts and progress are stored in D1. Earlier project documentation described this as a separate pilot and retained a Firebase/Firestore implementation path, creating ambiguity about the production source of truth.

## Decision

Cloudflare Workers / D1 is the canonical backend for the live platform and all forward P6 work.

- Preserve the existing live Worker deployment and D1 data.
- Keep P6 topics, questions, reviewer decisions, releases, attempts and progress in D1.
- Firebase Authentication may remain the identity-token provider used by the Worker. This does not authorise a parallel Firestore content or review database.
- Do not migrate live users, content or approval history to Firebase/Firestore.
- Port any required behaviour from the Firebase/Firestore implementation into the Cloudflare/D1 application after inspecting the current implementation and schema.
- Make D1 schema changes through ordered, versioned Wrangler migrations. Back up and verify before any production migration.
- Do not seed, reset, bulk-approve or publish live content automatically. Tests use synthetic data; human review decisions remain attributable to actual authorised reviewers.

## Consequences

- All P6 development, tests, review UX and release gates target the Cloudflare Worker and D1 schema.
- CI must test Worker code and D1 migrations together, including the production review rules.
- Deployment evidence must record the exact Worker commit, D1 migration version, environment and observed topic-release state.
- Existing Firebase/Firestore code may remain in the repository temporarily as legacy/reference implementation, but it is not the P6 production system of record. Its removal or archival is a separate cleanup task and must not affect live Cloudflare service.

## Safety and release constraints

This decision does not waive student privacy, child safeguarding, content correctness, independent review, access control, backups, recovery, monitoring or deployment verification. A successful build or CI run is not proof of live production readiness.
