# DuoStudy Security Specification

## 1. Data Invariants
1. **PII Isolation**: User email addresses reside exclusively in `/users/{userId}/private/info`, strictly gated to `request.auth.uid == userId`. Partner profiles at `/users/{userId}` contain zero PII (`email`, `phone`, `address`).
2. **Ownership & Partner Integrity**: Tasks, calendar events, and study sessions enforce `ownerId == request.auth.uid` on creation unless a couple member assigns a task (`assignedByUid == request.auth.uid` + `isCoupleMember(coupleCode)`).
3. **Bounded Member Lists**: `memberIds` on tasks, events, activities, sessions, pings, and partnerMessages is strictly bounded (`size() >= 1 && size() <= 2`) so `allow list` rules evaluate `request.auth.uid in resource.data.memberIds` without `get()` lookups.
4. **Private Task Isolation**: Private tasks (`visibility == 'private'`) must only have `memberIds == [ownerId]` and cannot be read by a partner.
5. **Path Variable & Payload Size Hardening**: Every document ID matches `^[a-zA-Z0-9_\\-]+$` (`<= 128` chars), and every string and array field enforces strict `.size()` bounds (including compressed `avatarDataUrl <= 70000` and `bannerDataUrl <= 150000` with base64 image data-URI validation on `/users/{userId}`).
6. **Temporal Integrity**: `createdAt` and `updatedAt` are validated against `request.time`, and `createdAt` / `ownerId` / `uid` / `code` remain immutable after creation.
7. **Verified Email Gate**: All authenticated writes require `request.auth.token.email_verified == true`.
8. **Couple-Gated Timed Call Signaling**: `/calls/{coupleCode}` and `/calls/{coupleCode}/candidates/{candidateId}` are readable/writable strictly by current members of `couples/{coupleCode}` with bounded SDP/candidate lengths, immutable `coupleCode`/`createdAt`, and server `request.time` timestamps.

## 2. Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read or write on `/tasks/{taskId}` (`request.auth == null`).
2. Unverified email user writing `/users/{userId}` (`email_verified == false`).
3. Cross-user PII read on `/users/{otherUserId}/private/info`.
4. Shadow field injection on `/tasks/{taskId}` create (`isAdmin: true` ghost key).
5. Identity spoofing on `/tasks/{taskId}` create (`ownerId: "victimUid"` with `coupleCode: ""`).
6. Oversized document ID (`"a".repeat(200)`) on `/tasks/{taskId}`.
7. Oversized title (`"x".repeat(500)`) on `/tasks/{taskId}`.
8. Unbounded `memberIds` array (`size() == 5`) on `/tasks/{taskId}`.
9. Non-member reading a `visibility == 'private'` task belonging to another user.
10. Client-forged `createdAt` timestamp (not matching `request.time`) on `/couples/{coupleCode}`.
11. Mutating immutable `ownerId` or `createdAt` on `/tasks/{taskId}` update.
12. Partner hijacking `partnerAId` or overwriting an already-claimed `partnerBId` on `/couples/{coupleCode}`, sending an oversized/invalid-URI `imageDataUrl` on `/partnerMessages/{messageId}`, or non-member writing `/calls/{coupleCode}`.

