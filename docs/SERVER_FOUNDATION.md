# Server-Side Foundation (Phase 0A)

This document describes the secure server-side runtime introduced in Phase 0A for **MAKING WORKING APPS**.

## Overview

Phase 0A adds a thin, fail-closed Express server running alongside Vite on port `3000`:

- **Development (`npm run dev`)**: runs `tsx server.ts`, mounting `/api/*` routes before Vite's SPA middleware.
- **Standalone Vite option (`npm run dev:vite`)**: preserves direct Vite dev server usage if needed.
- **Production build (`npm run build`)**: runs `vite build` (browser bundle only into `dist/`) followed by `esbuild server.ts --bundle --platform=node --format=esm --packages=external --outfile=server.js`.
- **Production start (`npm run start`)**: runs `node server.js`, serving `/api/*` routes and static `dist/` assets with SPA fallback.

No question bank collection, migration, AI question generation, embeddings, or student adaptive selection changes are included in Phase 0A.

## API Endpoints

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Non-sensitive service readiness flags |
| `GET` | `/api/auth/whoami` | Authenticated | Verifies Firebase Bearer token and returns server-resolved role |
| `GET` | `/api/reviewer/ping` | Verified `reviewer` or `admin` | Protected reviewer middleware verification probe |
| `GET` | `/api/admin/ping` | Verified `admin` | Protected admin middleware verification probe |
| `GET` | `/api/ai/status` | Verified `admin` | Non-sensitive server-side Gemini readiness metadata |

Unknown `/api/*` paths return a structured JSON `404` (`NOT_FOUND`). Errors return `{ error: { code, message, requestId } }` without stack traces.

## Environment Variables

Configure secrets strictly on the server (never prefix with `VITE_`). See `.env.example` for placeholder names.

- `PORT` / `HOST`: defaults to `3000` / `0.0.0.0`.
- `APP_URL`: allowed CORS origin (exact origin match; wildcard `*` is never emitted).
- `GEMINI_API_KEY`: server-side Gemini API key (never exposed to browser bundles).
- `GEMINI_MODEL`: optional override, defaults to `gemini-helium` (deprecated models rejected).
- `GEMINI_USE_MOCK`: set `true` to force `ServerMockAIProviderAdapter` with zero external calls.
- `FIREBASE_PROJECT_ID` / `FIREBASE_DATABASE_ID`: optional overrides; default to the non-secret values in `firebase-applet-config.json`.
- `FIREBASE_SERVICE_ACCOUNT_JSON`: raw JSON string of a Firebase service account key with Auth + Firestore permissions (Priority 1).
- `GOOGLE_APPLICATION_CREDENTIALS`: path to a service account JSON file on disk (Priority 2).
- `FIREBASE_USE_ADC`: set `true` on Cloud Run/GCP when using attached Application Default Credentials (Priority 2).
- `BOOTSTRAP_ADMIN_EMAIL`: verified email treated as bootstrap admin for server-side RBAC.

## Firebase Admin Behaviour

- Firebase Admin initializes lazily using `firebase-admin/app`, `firebase-admin/auth`, and `firebase-admin/firestore` (targeting the named Firestore database ID from `firebase-applet-config.json`).
- **Validated configuration only**: `server/lib/firebaseAdmin.ts` consumes only `ServerEnvConfig` produced by `server/lib/env.ts` (including strictly validated boolean `FIREBASE_USE_ADC`, `clientFirebaseProjectId`, and `clientFirebaseDatabaseId`). It does not read `process.env` directly.
- **Credential precedence & conflict rejection**:
  1. **Pre-existing Admin app** (`getApps().length > 0`): verified against the configured project ID and reported with the neutral mode `existing_app` (never assumed to be `service_account_json`). Mismatches fail closed (`EXISTING_APP_PROJECT_MISMATCH`).
  2. **`FIREBASE_SERVICE_ACCOUNT_JSON`** (service-account JSON secret): parsed without forwarding raw JSON or `SyntaxError` snippets to logs (`INVALID_SERVICE_ACCOUNT_JSON` / `SERVICE_ACCOUNT_MISSING_FIELDS`). Its `project_id` must match both `firebaseProjectId` and `firebase-applet-config.json` (`PROJECT_ID_MISMATCH`).
  3. **ADC (`GOOGLE_APPLICATION_CREDENTIALS` file path and/or `FIREBASE_USE_ADC=true`)**: `GOOGLE_APPLICATION_CREDENTIALS` and `FIREBASE_USE_ADC=true` may be used together; missing credential files fail closed (`CREDENTIAL_FILE_NOT_FOUND`). When the credential file is readable JSON, its `project_id` or `quota_project_id` must match the configured project (`ADC_PROJECT_ID_MISMATCH`).
  - Combining `FIREBASE_SERVICE_ACCOUNT_JSON` with either `GOOGLE_APPLICATION_CREDENTIALS` or `FIREBASE_USE_ADC=true` fails closed with `CONFLICTING_CREDENTIAL_CONFIG`.
- **Database consistency**: `firebaseDatabaseId` defaults to `firebase-applet-config.json` and rejects mismatches when overridden to a different database ID (`DATABASE_ID_MISMATCH`).
- **Fail-closed**: when neither `FIREBASE_SERVICE_ACCOUNT_JSON`, `GOOGLE_APPLICATION_CREDENTIALS`, nor `FIREBASE_USE_ADC=true` is configured, protected routes return `401` for missing/malformed tokens and `503 FIREBASE_ADMIN_NOT_CONFIGURED` for structurally valid Bearer tokens.
- Role resolution is performed strictly server-side (`verifyIdToken(..., true)` with revocation checking, followed by `admins/{uid}` / `userRoles/{uid}` or verified `BOOTSTRAP_ADMIN_EMAIL`). Client headers such as `X-Role` are ignored.

### Required External Setup for Live Admin Verification

1. Create or choose a least-privilege GCP service account in Firebase project `magnificent-era-14flp` with roles allowing Firebase Auth token verification and Firestore document reads/writes.
2. Provide **one** credential source: either `FIREBASE_SERVICE_ACCOUNT_JSON`, or ADC (`GOOGLE_APPLICATION_CREDENTIALS` / `FIREBASE_USE_ADC=true` on Cloud Run).
3. Verify `GET /api/auth/whoami` and `GET /api/admin/ping` with a real Firebase ID token.

## Gemini SDK Compatibility

- Installed `@google/genai` version: `2.32.0` (no upgrade required).
- `GeminiServerAdapter` uses the `ai.interactions.create` API with `store: false`, `User-Agent: aistudio-build`, timeout/abort handling, and no live calls during startup.
- `ServerMockAIProviderAdapter` provides deterministic zero-cost responses for local development and automated tests.

## Verification

- Existing platform checks: `npx tsx tests/runVerification.ts`
- Phase 0A server foundation checks: `npx tsx tests/serverFoundation.test.ts`
- Typecheck & build: `npm run lint && npm run build`
