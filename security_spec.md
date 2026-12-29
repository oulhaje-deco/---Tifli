# Tifli Security Specification (`security_spec.md`)

## 1. Data Invariants
1. Every `/familles/{familyId}` document must have a valid `familyId` matching `^[a-zA-Z0-9_-]+$` (3–80 chars) and matching the path parameter `{familyId}`.
2. Only verified Google-authenticated users (`request.auth != null && request.auth.token.email_verified == true`) can read or write `/familles/{familyId}` or `/users/{userId}`.
3. Only the creator (`ownerUid`), a member in `memberUids`, or a verified email in `allowedEmails` can read a family document.
4. `ownerUid`, `ownerEmail`, `familyId`, and `createdAt` are immutable after creation.
5. On `create`, `createdAt == request.time`, `updatedAt == request.time`, `ownerUid == request.auth.uid`, and `updatedByUid == request.auth.uid`.
6. On `update`, `updatedAt == request.time`, `updatedByUid == request.auth.uid`, and only explicitly allowlisted keys may change per action (`syncData`, `manageInvites`, `joinFamily`).
7. Only `ownerUid` can modify `allowedEmails` (or delete the family space).
8. `memberUids` and `allowedEmails` arrays are strictly bounded to `<= 10` entries.
9. Each `/users/{userId}` document is private to `request.auth.uid == userId`.
10. `updatedByRole` and `role` must be strictly `'mama'` or `'baba'`.
11. No shadow / ghost fields are accepted (`keys().hasOnly(...)`).
12. `data` must be a map (never a JSON string).

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated read/write** to `/familles/famille-amir-2025` -> `PERMISSION_DENIED`.
2. **Unverified email write** (`email_verified: false`) -> `PERMISSION_DENIED`.
3. **ID poisoning** (`/familles/bad id with spaces!`) -> `PERMISSION_DENIED`.
4. **Owner spoofing on create** (`ownerUid: "someone-else"`) -> `PERMISSION_DENIED`.
5. **Shadow field injection on create** (`isAdmin: true`) -> `PERMISSION_DENIED`.
6. **Non-member reading family doc** (different UID and email not in `allowedEmails`) -> `PERMISSION_DENIED`.
7. **Partner trying to mutate `ownerUid` or `createdAt`** -> `PERMISSION_DENIED`.
8. **Client-forged `updatedAt` timestamp** (not `request.time`) -> `PERMISSION_DENIED`.
9. **Non-owner trying to edit `allowedEmails`** -> `PERMISSION_DENIED`.
10. **Oversized `memberUids` or `allowedEmails`** (`size() > 10`) -> `PERMISSION_DENIED`.
11. **Invalid `updatedByRole`** (e.g. `"admin"`) -> `PERMISSION_DENIED`.
12. **Reading another user's `/users/{otherUid}` document** -> `PERMISSION_DENIED`.
