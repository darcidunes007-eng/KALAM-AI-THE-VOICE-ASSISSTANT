# KALAM AI — Firestore Security Specification

## 1. Data Invariants
1. **Strict User Isolation**: A user's profile (`/users/{userId}`), conversations (`/users/{userId}/conversations/{conversationId}`), and messages (`/users/{userId}/conversations/{conversationId}/messages/{messageId}`) may only be read, listed, created, updated, or deleted by the authenticated, email-verified owner where `request.auth.uid == userId`.
2. **Master Gate Integrity**: A message document cannot exist without a valid parent conversation owned by the same `userId` (`exists` / `get` check on `/users/{userId}/conversations/{conversationId}`).
3. **Identity & Ownership Immutability**: `uid`, `userId`, `conversationId`, and `createdAt` cannot be altered after creation.
4. **Volumetric & Type Bounds**: Every string field has explicit `.size()` bounds; arrays (`officialSourceUrls`, `officialSourceTitles`) are bounded to `<= 8` entries with first-element type validation; document IDs must match `^[a-zA-Z0-9_\\-]+$`.
5. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` (enforcing `serverTimestamp()`).

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Profile Read**: Read `/users/userA` with `auth == null`.
2. **Cross-User Profile Read (PII Leak)**: Read `/users/userA` signed in as `userB`.
3. **Unverified Email Spoof**: Write `/users/userA` with `auth.uid == "userA"` and `email_verified: false`.
4. **Shadow Field Injection on Profile**: Create `/users/userA` including `isAdmin: true` or `role: "admin"`.
5. **UID Spoofing on Conversation**: Create `/users/userA/conversations/conv1` with `userId: "userB"`.
6. **Junk Document ID Poisoning**: Create `/users/userA/conversations/../../etc/passwd` or 500-char ID.
7. **Unbounded Text Payload**: Create message with `text` exceeding 20,000 characters.
8. **Unbounded Array Payload**: Create message with `officialSourceUrls` having > 8 items or non-string entry.
9. **Client-Forged Timestamp**: Create conversation with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
10. **Immutable Owner Tampering**: Update conversation `userId` or `createdAt`.
11. **Orphaned Message Write**: Create `/users/userA/conversations/nonexistent/messages/m1` without a parent conversation.
12. **Cross-User List Scraping**: List `/users/userA/conversations` while authenticated as `userB`.
