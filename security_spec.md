# Security Specification & Payload-First TDD (`Kas Keluarga`)

## 1. Data Invariants
1. **Owner Isolation (PII & Financial Records)**: Every document in `users`, `fundingSources`, `transactions`, `categoryBudgets`, and `billReminders` belongs strictly to a single authenticated, email-verified user (`request.auth.uid`). No cross-user reads or writes are permitted.
2. **Verified Email Gate**: All mutations (`create`, `update`, `delete`) require `request.auth != null && request.auth.token.email_verified == true`.
3. **Referential Integrity on Funding Sources**: When a `Transaction` or `BillReminder` specifies a non-empty `fundingSourceId`, that `fundingSources/{fundingSourceId}` document MUST exist and its `ownerId` MUST match `request.auth.uid`.
4. **Strict Key & Type Enforcement**: No shadow/ghost fields allowed on `create` (`hasAll` + `hasOnly`) or `update` (`affectedKeys().hasOnly(...)`). All strings enforce strict min/max lengths matching `firebase-blueprint.json`.
5. **Immutable Ownership & Creation Time**: `ownerId` (or `uid`) and `createdAt` can never be altered after creation. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
6. **Valid Financial & Schedule Bounds**: `amount` in `transactions` and `billReminders` must be strictly `> 0` and `<= 100000000000`. `dueDay` must be integer `1..31`, `remindDaysBefore` integer `0..14`, and `lastPaidMonth` either `""` or `YYYY-MM`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Transaction Create**: Create in `/transactions/tx1` with `request.auth == null`.
2. **Unverified Email Write**: Create in `/transactions/tx2` where `request.auth.token.email_verified == false`.
3. **Cross-Owner Spoofing on Create**: User A creates `/transactions/tx3` with `ownerId: "userB"`.
4. **Shadow/Ghost Field Injection**: Create `/transactions/tx4` containing all valid fields plus `isAdmin: true`.
5. **Negative or Zero Amount**: Create `/transactions/tx5` with `amount: -50000` or `amount: 0`.
6. **Denial-of-Wallet Oversized String**: Create `/transactions/tx6` with a 5,000-character `description` (> 160 maxLength).
7. **Invalid Date Format**: Create `/transactions/tx7` with `transactionDate: "2026/12/08"` instead of `YYYY-MM-DD`.
8. **Orphaned / Cross-User Funding Source Link**: User A creates `/transactions/tx8` or `/billReminders/rem1` with `fundingSourceId: "userB_bank_id"`.
9. **Path ID Poisoning**: Create `/fundingSources/invalid$id!with*badchars` (fails `isValidId`).
10. **Immutable Field Tampering on Update**: Update `/billReminders/rem1` attempting to modify `createdAt` or `ownerId`.
11. **Out-of-Bounds Reminder Schedule**: Create `/billReminders/rem2` with `dueDay: 45` or `remindDaysBefore: 99`.
12. **Blanket List Scraping**: User A queries `collection(db, 'billReminders')` without `where('ownerId', '==', userA.uid)`.
