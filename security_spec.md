# Security Specification — FinPay Pro Firestore Real-Time Sync

## 1. Data Invariants
1. Every document in `finpay_periods`, `finpay_notifications`, and `finpay_meta` MUST belong strictly to the verified owner email (`itptgaramofficial@gmail.com`) with `request.auth.token.email_verified == true`.
2. Unauthenticated users and any non-owner Google accounts receive `PERMISSION_DENIED` on all `get`, `list`, `create`, `update`, and `delete` operations.
3. All document IDs (`periodId`, `notifId`, `metaId`) must pass `isValidId()` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars) on single-document operations (`get`, `create`, `update`, `delete`).
4. All `create` and `update` operations must pass their standalone validation helper (`isValidPeriod`, `isValidNotification`, `isValidMeta`) enforcing exact allowed keys (`hasAll` + `hasOnly`), types, string/list size bounds, and `serverUpdatedAt == request.time`.
5. Immutable fields (`ownerUid`, `ownerEmail`, `periodId`, `createdAt`, `id`) cannot be modified during `update`.
6. All `allow list` rules explicitly evaluate `resource.data.ownerEmail == 'itptgaramofficial@gmail.com'` so query security is enforced server-side.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated Read** on `/finpay_periods/2026-10` (no `request.auth`).
2. **Non-Owner Authenticated Read** (`other@gmail.com`, `email_verified: true`) on `/finpay_periods/2026-10`.
3. **Spoofed Unverified Owner Email** (`itptgaramofficial@gmail.com`, `email_verified: false`) writing `/finpay_periods/2026-12`.
4. **Shadow Field Injection** adding `isAdmin: true` to `/finpay_periods/2026-12`.
5. **Identity Spoofing** setting `ownerUid: "attacker-uid"` instead of `request.auth.uid`.
6. **ID Poisoning** creating `/finpay_periods/bad$id%20...` or 500-char ID.
7. **Period ID Mismatch** creating `/finpay_periods/2026-12` with payload `periodId: "2026-10"`.
8. **Client-Forged Timestamp** setting `serverUpdatedAt` to a past timestamp instead of `request.time`.
9. **Immutable Field Tampering** updating `createdAt` or `ownerEmail` on `/finpay_periods/2026-10`.
10. **Oversized Array Exhaustion** sending `dailyExpenses` with `> 1000` elements.
11. **Value Poisoning** updating `activePeriodId` in `/finpay_meta/global` with invalid type `12345` or string `"invalid-period"`.
12. **Blanket List Query** from non-owner account running `list` on `/finpay_notifications`.
