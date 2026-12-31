# Identity module

This module owns server-side session verification, profile lookup, role guards and
caller-scoped profile access for the unified API. Its only supported roles are
`student`, `guardian` and `admin`; unknown roles fail closed. It does not store
passwords or Firebase credentials.

## Ports

- `IdentityStore.getProfileById(id)` reads one profile by its stable id.
- `IdentityStore.getGuardianLinkByChildId(childId)` reads the guardian link
  associated with a child id. Callers must still compare the returned guardian id
  with the authenticated caller and require an active link.
- `TokenVerifier.verify(token)` validates a bearer token outside this module and
  returns normalized subject, issue/expiry/auth times and email-verification state.
  A production adapter must validate the signature, issuer, audience, revocation,
  and Firebase claims before returning these claims.

## Access rules

Students may read only their own profile. Guardians may read only student profiles
with an active link whose guardian id matches the authenticated caller. Admin
authorization is role-only. Browser-supplied roles and user ids are never trusted.
All errors returned by request guards use generic messages and no-store responses.

## Tests

Run the isolated suite with:

```sh
npm run test:identity
```

The module uses plain TypeScript and has no Firestore, Firebase SDK or Gemini imports.
