# TESTING STRATEGY
## Akhilesh Automobiles Workshop Management ERP

**Goal:** Guarantee financial accuracy, offline resilience, security isolation, and responsive usability across desktop and mobile before production handover.

---

## 1. Per-Phase Verification Gates (Mandatory)

After every single phase (Phase 1 through Phase 22):
1. `npm run typecheck` (`tsc --noEmit`) — zero TypeScript errors.
2. `npm run lint` — zero lint errors.
3. `npm run build` (`vite build`) — clean production bundle.
4. Manual verification of all new UI flows, loading/empty/error states, and mobile responsiveness.

---

## 2. Testing Layers

### A. Unit & Domain Logic Tests (Vitest — Free/Open Source)
Target pure business logic with deterministic inputs/outputs:
- **Financial Math (`financialMath.ts`):** Paise conversions, GST/Non-GST invoice totals, partial/advance/credit balances, profit & loss formulas, daily closing reconciliation.
- **Inventory Costing (`inventoryCosting.ts`):** Weighted average cost calculation on purchase, negative stock handling, stock reset on restock.
- **Normalization & Validation:** Vehicle registration number normalization (`up 45 ab-1234` → `UP45AB1234`), 10-digit mobile validation, Zod schemas.
- **Backup Validation:** Checksum verification and corrupt JSON rejection.

### B. Security & Firestore Rules Verification
- Unauthenticated read/write attempts to every collection must fail (`PERMISSION_DENIED`).
- Non-owner authenticated email attempts must fail.
- `delete` on `invoices`, `payments`, `refunds`, `cashbookEntries`, `stockMovements` must be rejected by Firestore rules.
- PIN lockout: verify 5 wrong attempts lock the screen for 5 minutes and PIN is never stored in plaintext.

### C. Offline, Sync & Conflict Tests
- Disconnect network → create Customer, Bike, Job Card, Payment, Expense → verify `syncOutbox` count increments.
- Attempt Supplier Purchase offline → verify it is blocked with clear online-only message.
- Reconnect → verify idempotent sync assigns official `AA-YYYY-NNNN` numbers, deducts stock **once**, and creates **one** cashbook entry per payment.
- Simulate two-device edit conflict → verify both versions are preserved in `syncConflicts` and owner resolution works without silent overwrite.

### D. End-to-End 30-Step ERP Workflow & Device Matrix
Tested in Phase 20 (`TESTING_CHECKLIST.md`) across:
- **Devices:** Android phone, iPhone, Tablet, Laptop, Desktop.
- **Core 30-Step Flow:** Owner login → Customer + multi-bike → Job Card → Labour + Parts → Stock deduct → Status updates → Invoice → Advance + Partial payment → Credit delivery → Receipt → Expense → Supplier purchase + payment → Return + Refund → Rework Job Card → Daily closing → Reports & Exports → Offline/Sync/Conflict → Backup/Restore → Financial consistency audit.

