# FINANCIAL RECONCILIATION AUDIT
## Akhilesh Automobiles ERP — Phase 20 Audit

**Audit Date:** 2026-11-28

---

## 1. Accounting Rules Verification

| Rule | Implementation Status | Code Reference |
| :--- | :--- | :--- |
| **Paise-Level Integer Precision** | All amounts stored and calculated in integer paise (`Math.round` at input/tax boundary). | `src/utils/format.ts`, `src/features/billing/billingService.ts` |
| **Revenue vs Collections Separation** | Finalized `invoices.grandTotalPaise` (net of `creditNotes`) represents Revenue; `payments` represent Collections; `outstandingPaise` tracked separately. | `src/features/reports/reportsService.ts` (`profitLoss`, `dailySales`) |
| **Inventory Costing (COGS & WAC)** | Weighted Average Cost (`calculateWeightedAverageCostPaise`) tested with positive & negative stock edge cases; COGS subtracted from Revenue in Profit & Loss and Daily Closing. | `src/features/inventory/inventoryCosting.ts`, `tests/domain.test.ts` |
| **Purchases Not Double-Counted** | Supplier purchases update Inventory & Supplier Payables; never written to `expenses`. | `src/features/suppliers/supplierService.ts` |
| **Idempotency & Duplicate Prevention** | Deterministic IDs used for cashbook (`cb_pay_`, `cb_ref_`, `cb_exp_`, `cb_spay_`) and Job Card stock deductions (`sm_jc_<jcId>_<prodId>`). | `paymentService.ts`, `inventoryService.ts`, `financeService.ts` |
| **Over-Refund Prevention** | Cumulative refunds per `paymentId` validated against `payment.amountPaise`. | `src/features/payments/paymentService.ts` |
| **Immutable Financial History** | Finalized invoices cannot be deleted; adjustments use Credit Notes (`AA-CN-...`), payment/expense edits preserve `correctionHistory`. | `billingService.ts`, `paymentService.ts`, `financeService.ts` |

