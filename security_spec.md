# Nexoma Anime — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict PII & Account Isolation**: `/users/{userId}` and all nested subcollections (`profiles`, `watchlist`, `watchHistory`, `readingHistory`, `collections`) are readable and writable strictly by the owning authenticated user (`request.auth.uid == userId`) or a verified Admin.
2. **Verified Writes Only**: Every client write requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Zero Privilege Escalation**: Users cannot create or alter `/admins/{adminUid}` or inject `role`/`isAdmin` shadow keys into `/users/{userId}`. Admin status is verified solely via `request.auth.token.email == 'semigod128@gmail.com' && request.auth.token.email_verified == true` or `exists(/databases/$(database)/documents/admins/$(request.auth.uid))`.
4. **Master Gate & Immutability**: Subcollection documents under `/users/{userId}` verify `incoming().userId == userId` and `userId == request.auth.uid` on create/update; `createdAt` and `userId` are immutable once written.
5. **Temporal Integrity & Volumetric Bounds**: All `createdAt`/`updatedAt` timestamps must match `request.time`; all strings and arrays enforce explicit `.size()` ceilings.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Shadow Role Escalation**: Writing `{ userId: uid, ..., isAdmin: true }` to `/users/{uid}`.
2. **Cross-Tenant PII Read**: Authenticated User B attempting `get` on `/users/{userA}`.
3. **Unverified Admin Email Spoof**: Request with `token.email == 'semigod128@gmail.com'` and `token.email_verified == false` writing `/catalog_overrides/test`.
4. **Oversized Document ID Poisoning**: Creating `/users/{uid}/collections/{150-char-id}` or ID with spaces/slashes.
5. **Unbounded Array Flood**: Creating a collection with `itemIds` length > 50 or `favoriteGenres` length > 10.
6. **Non-String Array Element**: Submitting `favoriteGenres: [12345]` in `/users/{uid}`.
7. **Forged Client Timestamp**: Creating a watchlist item with `createdAt` set to a past timestamp instead of `request.time`.
8. **Immutable Field Mutation**: Updating `createdAt` or `userId` on an existing `/users/{uid}/watchlist/{itemId}`.
9. **Non-Admin Catalog Tampering**: Standard verified user writing to `/catalog_overrides/astral-blade`.
10. **Non-Admin Provider Injection**: Standard verified user writing to `/media_providers/rogue-cdn`.
11. **Self-Granted Admin Document**: Standard verified user writing to `/admins/{theirUid}`.
12. **Blanket User List Scrape**: Standard verified user issuing `list` on `/users`.
