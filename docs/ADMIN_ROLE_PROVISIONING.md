# Administrator role provisioning

## Security contract

- A verified Firebase account is not automatically an administrator.
- A matching email address, browser setting, custom client field, or `userRoles/{uid}` record alone does not grant administrator privileges.
- Server-side role resolution and Firestore Security Rules both require a server-provisioned `admins/{uid}` marker for administrator access.
- Reviewer status is separately assigned in `userRoles/{uid}` and requires a verified identity.
- The client cannot create or update administrator markers or assign roles to itself.

## First administrator bootstrap

The first administrator marker must be provisioned out-of-band by an operator with Firebase Admin credentials. The repository includes `npm run admin:provision-staging-bootstrap`, which is deliberately guarded and only supports an isolated staging target.

Required environment safeguards:

- `FIREBASE_TARGET_ENV=staging`
- `ALLOW_STAGING_ADMIN_PROVISIONING=true`
- `FIREBASE_PROJECT_ID` exactly matches `STAGING_FIREBASE_PROJECT_ID`
- `PRODUCTION_FIREBASE_PROJECT_ID` is configured and differs from the staging project
- `BOOTSTRAP_ADMIN_EMAIL` identifies an existing verified account in staging
- Firebase Admin credentials target that staging project

The script creates the marker only when it does not already exist. It is not part of CI, application startup, or normal deployment. Never point it at production.

## Verification and deployment boundary

The Firestore emulator suite tests that a verified account with a marker can perform administrator-only reads and that an account whose email merely matches the previous hard-coded bootstrap address cannot. Server role resolution uses the same marker requirement.

These changes do not deploy Firestore rules or provision any live account. A separate isolated staging verification must confirm the Admin SDK project/database identifiers, marker, role endpoints and rules before external learner access.