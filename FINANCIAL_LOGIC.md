# FINANCIAL LOGIC & ACCOUNTING ARCHITECTURE
## Akhilesh Automobiles Workshop Management ERP

**Currency:** Indian Rupee (`INR` / `₹`)  
**Internal Precision:** Integer **Paise** (`1 INR = 100 Paise`)  
**Accounting Basis:** Accrual-aware Revenue + Cash-basis Cashbook tracking

---

## 1. Core Financial Separation Rules

The ERP strictly separates **Sales/Revenue**, **Collections**, **Outstanding Dues**, **Inventory Cost (COGS)**, **Operating Expenses**, and **Supplier Payables**.

### Mandatory Example Rule
If an Invoice is `₹1,000` (`100000` paise) and Customer pays `₹600` (`60000` paise):
- **Revenue (Sales)** = `₹1,000`
- **Received Payment (Collection)** = `₹600`
- **Outstanding (Udhar)** = `₹400`

Revenue is **never** equated to cash collected.

---

## 2. Sequential Numbering Strategy

Format:
- **Job Cards:** `AA-2026-0001` (prefix `AA`, current calendar/financial year, 4+ digit zero-padded counter).
- **Invoices:** `AA-INV-2026-0001`.
- **Receipts:** `AA-RCP-2026-0001`.
- **Credit Notes:** `AA-CN-2026-0001`.

**Continuity:** The sequence counter continues sequentially across years (e.g., if 2026 ends at `0412`, the first 2027 Job Card is `AA-2027-0413`).

**Concurrency-Safe Mechanism:**
- **Online:** Uses Firestore `runTransaction` to atomically read and increment `counters/<type>.lastNumber`.
- **Offline:** Records created offline receive a temporary local identifier (`OFFLINE-JC-<short-uuid>`). Upon sync, the SyncEngine executes a Firestore transaction to assign the official sequential `AA-YYYY-NNNN` number while preserving the immutable UUID `id`.

---

## 3. Invoice & GST Calculation Formulas

All calculations are performed in integer paise using `Math.round()` only at the final paise boundary.

### Line Item Calculation
- `lineSubtotalPaise = qty * ratePaise`
- **Non-GST Mode (Default):**
  - `taxAmountPaise = 0`
  - `lineTotalPaise = lineSubtotalPaise`
- **GST Mode (Owner-enabled with valid GSTIN):**
  - `taxAmountPaise = Math.round((lineSubtotalPaise * gstRatePercent) / 100)`
  - `lineTotalPaise = lineSubtotalPaise + taxAmountPaise`
  - *(Note: GST rates are configured by the owner per service/product; the system never hardcodes or invents legal tax slabs.)*

### Invoice Totals
- `subtotalPaise = sum(lineSubtotalPaise)`
- `taxTotalPaise = sum(taxAmountPaise)`
- `grandTotalPaise = Math.max(0, subtotalPaise + taxTotalPaise - discountPaise)`
- `outstandingPaise = Math.max(0, grandTotalPaise - paidAmountPaise + refundedAmountPaise)`

### Corrections & Immutability
- Finalized invoices (`isFinalized = true`) **cannot be deleted or silently overwritten**.
- Post-finalization adjustments create a **Credit Note** (`creditNotes` collection) linked to the original invoice, reducing the customer's net payable balance while preserving the original invoice intact.

---

## 4. Inventory Costing (Weighted Average Cost)

1. **On Supplier Purchase (Online-Only):**
   - Let `Q_old` = current stock (if `Q_old < 0`, treat base positive stock as `0` for cost averaging, or settle negative deficit at new purchase rate).
   - Let `C_old` = current weighted average cost (`purchasePricePaise`).
   - Let `Q_new` = purchased quantity, `C_new` = new purchase unit rate.
   - If `Q_old <= 0`:
     - `newWeightedAvgCostPaise = C_new`
   - Else:
     - `newWeightedAvgCostPaise = Math.round(((Q_old * C_old) + (Q_new * C_new)) / (Q_old + Q_new))`
   - `currentStock = Q_old + Q_new`
   - `lastPurchasePricePaise = C_new`

2. **On Spare Part Usage in Job Card:**
   - Deducted **once** when committed (guarded by deterministic `stockMovement` ID `sm_jc_<jobCardId>_<productId>`).
   - **Negative Stock:** Allowed with a UI warning. Uses `lastPurchasePricePaise` (or `purchasePricePaise`) as the COGS cost for that movement. When the next purchase arrives, `Q_old <= 0` resets the weighted average cost cleanly to the new purchase rate.
   - **Washing Chemicals:** Never auto-deducted from Job Cards; deducted only via manual stock adjustment.

3. **No Double-Counting Rule:**
   - Supplier purchases increase **Inventory Asset** and **Supplier Payable**. They are **never** recorded as operating expenses in `expenses`.
   - Cost of goods is recognized in Profit & Loss when spare parts are consumed/sold on Job Cards/Invoices (`COGS = sum(quantity * unitCostPaise)`).

---

## 5. Payments, Refunds & Cashbook Ledger

### Cashbook Accounts
Three real-world buckets: `Cash`, `UPI` (includes Google Pay, PhonePe, Paytm), and `Bank`.
(`Udhar / Credit` is **not** a cashbook inflow; it remains in `outstandingPaise` until collected.)

### Automatic Cashbook Entries (Deterministic IDs)
- Customer Payment (`method != "Udhar"`) → Cashbook `In` (`cb_pay_<paymentId>`)
- Customer Refund → Cashbook `Out` (`cb_ref_<refundId>`)
- Operating Expense → Cashbook `Out` (`cb_exp_<expenseId>`)
- Supplier Payment → Cashbook `Out` (`cb_spay_<supplierPaymentId>`)

### Payment Editing
- Owner can edit a payment's amount/method; old values are appended to `payment.correctionHistory`, the linked `cashbookEntry` is updated atomically, and `invoice.paidAmountPaise` + `customer.outstandingPaise` are recalculated from the sum of valid payments.

---

## 6. Profit & Loss and Daily Closing Formulas

### Profit & Loss (Period)
- `Gross Sales (Revenue)` = Sum of finalized `invoices.grandTotalPaise` (net of `creditNotes`)
- `COGS` = Sum of `partsUsed` cost (`quantity * unitCostPaise`) for invoiced/delivered jobs (net of `partsReturns` restocked cost)
- `Gross Profit` = `Gross Sales - COGS`
- `Operating Expenses` = Sum of `expenses.amountPaise`
- `Net Profit` = `Gross Profit - Operating Expenses`

### Daily Closing (Cashbook Reconciliation)
- `Expected Closing Cash` = `Opening Cash + Cash Sales Received - Cash Expenses Paid - Cash Refunds Paid - Cash Supplier Payments`
- `Cash Difference` = `Actual Cash Counted - Expected Closing Cash`
- Confirmed manually by the owner; `Expected/Actual Closing Cash` carries forward as the next day's `Opening Cash`.

