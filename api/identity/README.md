# Identity module

The identity module owns server-side authentication and authorization decisions used by the modular API. It is plain TypeScript and has no Firestore, Firebase Admin SDK or Gemini dependency. The production adapter verifies Firebase ID tokens and supplies normalized claims through the TokenVerifier port.

## Module responsibilities

- Extract and validate a Bearer JWT from the Authorization header.
- Verify Firebase ID-token signature and required claims through an injected verifier.
- Distinguish invalid credentials (401) from an unavailable verifier (503).
- Resolve the caller's enabled role from server-side profile state.
- Enforce only student, guardian and admin. Unknown values, including legacy parent and reviewer, are refused.
- Limit students to their own profile.
- Limit guardians to student profiles with an active link owned by that guardian.
- Check guardian consent ownership, active status, withdrawal and purpose scope.
- Check admin access from the stored role only; browser-supplied role or UID headers are ignored.
- Return generic no-store request errors without exposing verifier or other-user details.

## Ports

### IdentityStore

IdentityStore.getProfileById(id) reads a profile by stable id. An adapter backed by the unified users table should map firebase_uid to this id and return enabled: false for disabled accounts. Unknown or disabled accounts fail closed.

IdentityStore.getGuardianLinkByChildId(childId, guardianId?) reads a link by child id from the canonical `guardian_links` table owned by `api/guardian`; this module does not define a link table of its own, and a returned link is always an active one. Supplying guardianId selects the exact owner when a child has more than one guardian. The adapter may join the existing consents table and include matching guardian-owned consent rows on the returned link. Callers still verify the returned owner and active status.

### TokenVerifier

TokenVerifier.verify(token) validates the token outside the request guard and returns the verified subject, issue time, expiry, authentication time and email-verification state. FirebaseTokenVerifier is the included JOSE adapter: it validates RS256, Firebase signing-key id, issuer, audience, required claims, verified email and time bounds. Signing-key fetch failures become a safe verifier-unavailable result.

## Role and guardian rules

| Caller | Permitted access |
|---|---|
| Student | Own profile only |
| Guardian | Student profiles linked to that guardian by an active link |
| Admin | Profile access by stored admin role; no guardian link required |

Consent is a separate decision from link ownership. A practice grant is active only when it belongs to the same guardian as the active link, has not been withdrawn, and has practice or all scope. Analytics-only consent does not authorize practice. Multiple guardians can hold separate links to one child; each lookup is scoped to the authenticated guardian id.

## Tests

Run the module tests with:

```sh
npm run test:identity
```

The root test:unit command chains this suite after the existing shared and practice module suites. The CI workflow also runs test:identity explicitly in its risky-change tier.