# BUG REPORT & DEFECT LOG
## Akhilesh Automobiles ERP — Phase 20 Audit

**Audit Date:** 2026-11-28

---

## Resolved Critical & High Defects

| ID | Severity | Area | Description | Resolution | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **BUG-01** | **High** | Customers & Reports | `CustomersPage` and `reportsService.ts` (`customerHistory`) read denormalized `customer.outstandingPaise` / `totalSpentPaise`, which could drift from finalized `invoices` after payments, credit notes, or refunds. | Updated `CustomersPage.tsx` and `reportsService.ts` to compute `totalSpentPaise` and `outstandingPaise` live from finalized `invoices` + `customer.openingDuePaise`. | **Fixed & Verified** |
| **BUG-02** | **High** | Daily Closing | `computeDailyClosingPreview` in `financeService.ts` computed `totalProfitPaise` as `totalSalesPaise - expensesPaidPaise` without subtracting Parts COGS for that day's invoiced Job Cards. | Updated `computeDailyClosingPreview` to subtract `dayCogsPaise` from `totalSalesPaise - expensesPaidPaise`, aligning with `Profit & Loss` in `ReportsPage`. | **Fixed & Verified** |
| **BUG-03** | **Medium** | Route Cleanup | Unused `ModulePlaceholder` helper remained in `AppRoutes.tsx` after all sidebar modules were implemented (caught by ESLint). | Removed unused helper and import in Phase 17/18. | **Fixed & Verified** |

---

## Open Medium / Low Observations (Non-Blocking)

| ID | Severity | Area | Description | Recommendation |
| :--- | :--- | :--- | :--- | :--- |
| **OBS-01** | **Low** | Bundle Size | Main Vite chunk (`index-*.js`) is ~773 kB (213 kB gzipped) due to eager route imports. | Optional future optimization: `React.lazy()` route-level code splitting in Phase 22/future upgrade. |
| **OBS-02** | **Medium** | Live E2E | Live Firestore Rules & Google Drive OAuth flows have not yet been executed against a provisioned Firebase project. | Execute full live checklist in Phase 21 after `.env.local` & Firebase Console provisioning. |

