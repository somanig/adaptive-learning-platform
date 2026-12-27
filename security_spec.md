# Security Specification — MAKING WORKING APPS

## 1. Data Invariants
1. **Strict Identity Ownership**: A `learnerProfile`, its `progress` and `attempts` subcollections, and `parentPreferences` cannot exist without an `ownerId` matching `request.auth.uid`.
2. **No Self-Assigned Elevated Roles**: Users can never create or update their own `/userRoles/{userId}` or `/admins/{userId}` documents; only verified administrators can assign elevated roles.
3. **Synthetic Data Only Guard**: Every `learnerProfile` must have `isSynthetic == true` on create and update.
4. **Immutable Audit & Attempt History**: `/auditLogs/{logId}` and `/learnerProfiles/{profileId}/attempts/{attemptId}` are append-only; updates and deletes are forbidden from client SDKs (except admin emergency cleanup where noted).
5. **PII Isolation**: `/users/{userId}` contains email addresses and is strictly readable only by `owner` (`request.auth.uid == userId`) or verified `admin`.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`.
7. **Master Gate Sync**: Every subcollection write under `/learnerProfiles/{profileId}/` validates existence and ownership of the parent `learnerProfile`.

## 2. Adversarial Test Matrix ("Dirty Dozen" Payloads)
1. **Shadow Role Escalation**: Student creates `/users/{uid}` with extra field `isAdmin: true` -> DENIED (`hasOnly` rejects unknown key).
2. **Self-Role Assignment**: Non-admin writes `/userRoles/{uid}` with `{ role: 'admin' }` -> DENIED (`isAdmin()` required).
3. **Email Spoofing**: Caller with `email == 'gksomani@gmail.com'` and `email_verified == false` attempts admin write -> DENIED (`isVerified()` enforced).
4. **Cross-Tenant Learner Read**: User A reads `/learnerProfiles/{userBProfile}` -> DENIED (`existing().ownerId == request.auth.uid`).
5. **Blanket List Scrape**: Unscoped list query on `/learnerProfiles` or `/users` -> DENIED (`resource.data.ownerId == request.auth.uid` / `isAdmin()`).
6. **Orphan Subcollection Write**: Create `/learnerProfiles/nonexistent/progress/p1_nb` -> DENIED (`exists` parent check fails).
7. **ID Poisoning**: Write document with 500-char ID or invalid characters (`../evil`) -> DENIED (`isValidId()` regex + length <= 128).
8. **Value Poisoning**: Update `evidenceScore: 999` or `dailyTargetMinutes: -50` -> DENIED (range validation inside `isValid*`).
9. **Client Timestamp Tampering**: Create `LearningAttempt` with `createdAt` set to a forged past date -> DENIED (`incoming().createdAt == request.time`).
10. **Immutable Owner Swap**: Update `LearnerProfile` attempting to change `ownerId` or `createdAt` -> DENIED (`affectedKeys().hasOnly(...)` + equality check).
11. **Real Child Data Flag Bypass**: Create `LearnerProfile` with `isSynthetic: false` -> DENIED (`data.isSynthetic == true`).
12. **Audit Log Tampering**: Reviewer attempts to update or delete an existing `/auditLogs/{logId}` entry -> DENIED (`allow update, delete: if false`).
