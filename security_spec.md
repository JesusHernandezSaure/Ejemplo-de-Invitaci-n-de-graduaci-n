# Security Specification: Graduation Invitation & QR Check-In

## 1. Data Invariants
1. **PII Isolation**: Guest contact fields (`email`, `phone`, `notes`) live exclusively in `/guests/{ticketId}` and are readable only by verified administrators (`isAdmin()`).
2. **Atomic Split-Collection Sync**: Creating a public RSVP requires an atomic batch creating both `/guests/{ticketId}` and `/passes/{ticketId}` simultaneously (`existsAfter()` on the sibling document).
3. **High-Entropy Ticket IDs**: Every `ticketId` created publicly must match `^[a-zA-Z0-9_\-]+$` with length `16..64` to prevent enumeration.
4. **No Public List Scraping**: `allow list` on `/guests`, `/passes`, and `/admins` is strictly restricted to verified admins (`isAdmin()`).
5. **Immutable Audit & Identity Fields**: `ticketId`, `ticketCode`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. **Verified Admin Gate**: Admin privileges require `request.auth != null && request.auth.token.email_verified == true` and either the bootstrapped organizer email (`saurej@gmail.com`) or existence in `/admins/{uid}`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Guest Create**: Including `isVip: true` in `/guests/{ticketId}` -> rejected by `keys().hasOnly(...)`.
2. **Pre-Checked-In Forgery**: Public guest submitting `status: "checked_in"` or non-null `checkedInAt` on create -> rejected by `status == 'confirmed'` and `checkedInAt == null`.
3. **Backdated Timestamp Spoofing**: Submitting client `createdAt` != `request.time` -> rejected by `createdAt == request.time`.
4. **Orphaned Guest Without Pass**: Writing `/guests/{ticketId}` without atomic `/passes/{ticketId}` sibling -> rejected by `existsAfter(...)`.
5. **Orphaned Pass Without Guest**: Writing `/passes/{ticketId}` without atomic `/guests/{ticketId}` sibling -> rejected by `existsAfter(...)`.
6. **Short Predictable Ticket ID**: Creating `/guests/123` -> rejected by `ticketId.size() >= 16`.
7. **ID Poisoning / Resource Exhaustion**: Writing a 1.5KB string in `fullName` or `ticketId` -> rejected by `.size()` bounds.
8. **Guest Count Overflow**: Submitting `guestsCount: 99` or `"2"` -> rejected by `guestsCount is int && guestsCount >= 1 && guestsCount <= 4`.
9. **Public Guest List Scrape**: Unauthenticated or non-admin `list` on `/guests` or `/passes` -> rejected by `isAdmin()`.
10. **PII Read by Non-Admin**: Signed-in non-admin calling `get(/guests/{ticketId})` -> rejected by `isAdmin()`.
11. **Unverified Admin Email Spoof**: User with `email: "saurej@gmail.com"` and `email_verified: false` -> rejected by `request.auth.token.email_verified == true`.
12. **Self-Promotion to Admin**: Non-admin writing `/admins/{uid}` -> rejected by `isAdmin()` gate on `/admins`.
