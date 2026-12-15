# SUN AI Marketplace — Security Specification (Phase 0)

## 1. Data Invariants
1. **PII Isolation**: User email, phone number, and hashed device fingerprints reside strictly under `/users/{userId}/private/info` and are readable/writable only by `userId` or `isAdmin()`.
2. **Ownership Integrity**: Every `VideoItem` (`creatorUid`), `GigItem` (`sellerUid`), `ProductItem` (`sellerUid`), `OrderItem` (`buyerUid`), `BoostRecord` (`sellerUid`), and `WithdrawalRecord` (`sellerUid`) must match `request.auth.uid` on creation and remain immutable on update.
3. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on creation; `createdAt` is immutable on update and `updatedAt` must equal `request.time`.
4. **Path Variable Guard**: Single-document operations validate `isValidId(docId)` (`^[a-zA-Z0-9_-]+$`, max 128 chars).
5. **Terminal State Locking**: Once an `OrderItem` reaches `status == 'Completed'`, no state mutations are permitted except a one-time buyer 5-star rating (`existing().rating == 0`) or `isAdmin()`. Once a `WithdrawalRecord` reaches `status == 'Completed'`, it is immutable.
6. **Zero-Trust Query Enforcement**: `orders`, `boosts`, `withdrawals`, `videoLikes`, and `users/{uid}/private/info` prohibit blanket `list` queries; `allow list` validates `resource.data` against `request.auth.uid` or `isAdmin()`.
7. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Video Create**: Adding `{ isFeatured: true }` to `/videos/{videoId}` -> Rejected by `hasOnly(...)`.
2. **Creator UID Spoofing on Video Create**: Setting `creatorUid: "victim_uid"` while authenticated as attacker -> Rejected by `incoming().creatorUid == request.auth.uid`.
3. **Timestamp Forgery on Gig Create**: Backdating `createdAt` to 2020 -> Rejected by `incoming().createdAt == request.time`.
4. **Blanket PII Read**: Non-owner attempting `get(/users/victim/private/info)` -> Rejected by `isOwner(userId) || isAdmin()`.
5. **Email Spoofing Attack**: Attacker token has `email: "fitratmanzoor21@gmail.com"` with `email_verified: false` -> Rejected by `email_verified == true`.
6. **Order Status Shortcutting**: Buyer attempting to set `status: "Completed"` on order `create` -> Rejected by `incoming().status == 'In progress'`.
7. **Post-Completion Order Mutation**: Attempting to revert a `Completed` order back to `In progress` -> Rejected by terminal state lock.
8. **1MB String Exhaustion on ID**: Creating `/gigs/${'a'.repeat(500)}` -> Rejected by `isValidId(gigId)`.
9. **Value Poisoning on Video Likes**: Updating `video.views` with a string `"9999"` -> Rejected by `isValidVideo(incoming())`.
10. **Unauthorized Order List Scraping**: Authenticated user running `getDocs(collection(db, 'orders'))` without buyer/seller filter -> Rejected by `allow list` resource check.
11. **Self-Assigned Admin Escalation**: Writing `/admins/{uid}` from client SDK -> Denied by default-deny catch-all.
12. **Orphaned VideoLike Creation**: Creating `/videoLikes/x` referencing non-existent `videoId` -> Rejected by `exists(/databases/$(database)/documents/videos/$(incoming().videoId))`.
13. **SunaiShopOrder Payment Spoofing on Create**: Buyer attempting to create `/sunaiOrders/{orderId}` with `paymentVerified: true` or forged `courierName` -> Rejected by `incoming().paymentVerified == false && incoming().courierName == ''`.
14. **Unauthorized SunaiProfitVault Access**: Non-admin authenticated user reading or writing `/sunaiProfitVault/{entryId}` -> Rejected by `isAdmin()`.
15. **Unauthorized SunaiPaymentConfig Write**: Non-admin user writing or injecting shadow fields into `/sunaiPublicConfig/paymentInfo` -> Rejected by `isAdmin()` and `isValidSunaiPaymentConfig(incoming())`.
16. **Unauthorized SunaiProfitWallet Read/Write**: Non-admin user reading or forging `/sunaiProfitWallet/summary` -> Rejected by `isAdmin()` and `walletId == 'summary'`.
17. **Unauthorized SunaiDailyReports Read/Write**: Non-admin user reading or writing `/sunaiDailyReports/{reportDate}` -> Rejected by `isAdmin()` and `isValidSunaiDailyReport(incoming())`.
