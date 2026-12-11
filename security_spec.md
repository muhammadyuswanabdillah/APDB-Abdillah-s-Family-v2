# Security Specification & Payload-First TDD (`Kas Keluarga`)

## 1. Data Invariants
1. **Owner Isolation (PII & Financial Records)**: Every document in `users`, `userPreferences`, `fundingSources`, `transactions`, `categoryBudgets`, `billReminders`, `familyGoals`, `familyDebts`, `familyShopping`, `familyAssets`, `familyTransfers`, `familyEventBudgets`, `familyWarranties`, `familySinkingFunds`, `familyAllowances`, and `familyStaplePrices` belongs strictly to a single authenticated, email-verified user (`request.auth.uid`). No cross-user reads or writes are permitted.
2. **Verified Email Gate**: All mutations (`create`, `update`, `delete`) require `request.auth != null && request.auth.token.email_verified == true`.
3. **Referential Integrity on Funding Sources**: When a `Transaction` or `BillReminder` specifies a non-empty `fundingSourceId`, that `fundingSources/{fundingSourceId}` document MUST exist and its `ownerId` MUST match `request.auth.uid`.
4. **Strict Key & Type Enforcement**: No shadow/ghost fields allowed on `create` (`hasAll` + `hasOnly`) or `update` (`affectedKeys().hasOnly(...)`). All strings enforce strict min/max lengths matching `firebase-blueprint.json`. Bounded arrays (`payments`, `items`, `collabMembers`) strictly enforce max item count and element map validation.
5. **Immutable Ownership & Creation Time**: `ownerId` (or `uid`) and `createdAt` can never be altered after creation. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
6. **Valid Financial & Schedule Bounds**: Amounts are bounded `[0..100000000000]` (or strictly `> 0` for transactions, reminders, transfers, goals, debts, staple prices). `dueDay` integer `1..31`, `remindDaysBefore` integer `0..14`, `quantity` integer `1..999`, dates match `YYYY-MM-DD`, months match `YYYY-MM` or `""`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Transaction Create**: Create in `/transactions/tx1` with `request.auth == null`.
2. **Unverified Email Write**: Create in `/familyGoals/goal1` where `request.auth.token.email_verified == false`.
3. **Cross-Owner Spoofing on Create**: User A creates `/familySinkingFunds/sf1` with `ownerId: "userB"`.
4. **Shadow/Ghost Field Injection**: Create `/familyAllowances/al1` containing all valid fields plus `isAdmin: true`.
5. **Negative or Zero Amount**: Create `/transactions/tx5` with `amount: -50000` or `/familyStaplePrices/sp1` with `price: 0`.
6. **Denial-of-Wallet Oversized String**: Create `/transactions/tx6` with a 5,000-character `description` (> 160 maxLength).
7. **Invalid Date Format**: Create `/familyWarranties/war1` with `expiryDate: "2026/12/08"` instead of `YYYY-MM-DD`.
8. **Orphaned / Cross-User Funding Source Link**: User A creates `/transactions/tx8` or `/billReminders/rem1` with `fundingSourceId: "userB_bank_id"`.
9. **Path ID Poisoning**: Create `/familyShopping/invalid$id!with*badchars` (fails `isValidId`).
10. **Immutable Field Tampering on Update**: Update `/familyDebts/debt1` attempting to modify `createdAt` or `ownerId`.
11. **Unbounded Array Bomb**: Create `/familyEventBudgets/evt1` with 100 items (> 50 max) or `/userPreferences/uid` with > 20 `collabMembers`.
12. **Blanket List Scraping**: User A queries `collection(db, 'familySinkingFunds')` or `collection(db, 'userPreferences')` without owner filter (or at all for `userPreferences`).
