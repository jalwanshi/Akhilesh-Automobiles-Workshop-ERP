# DATABASE SCHEMA
## Cloud Firestore & IndexedDB (Dexie) Data Model

**Database:** Cloud Firestore (Native Mode, Spark Plan)  
**Local Mirror:** IndexedDB via `Dexie.js`  
**Owner Scope:** Single-owner ERP; all operational collections reside at top-level or under a deterministic structure secured by owner UID.

---

## 1. Design Conventions

1. **IDs:** Client-generated UUIDv4 (`id: string`) used as the Firestore document ID (`doc(collection, id)`). This enables seamless offline creation and idempotent cloud writes.
2. **Money Fields:** Stored as integer **paise** (`amountPaise: number`, e.g., `₹1,500.00` = `150000`) to prevent floating-point rounding errors.
3. **Timestamps:** Stored as ISO-8601 UTC strings (`createdAt`, `updatedAt`) for cross-compatibility between IndexedDB, JSON backups, and Firestore, plus Firestore `serverTimestamp()` (`syncedAt`) where applicable.
4. **Soft Deletes:** Eligible master/operational records use `isDeleted: boolean`, `deletedAt: string | null`. Financial records (`invoices` once finalized, `payments`, `refunds`, `cashbookEntries`, `purchases`, `dailyClosings`) are **never** hard-deleted or soft-deleted.
5. **Version & Sync Metadata:** Mutable records carry `_version: number` (incremented on edit) and `deviceId: string` for conflict detection during offline sync.

---

## 2. Firestore Collections & Document Schemas

### 2.1 `settings` (Single Document: `settings/business`)
Stores business configuration, GST settings, regional preferences, and security metadata.
- `id`: `"business"`
- `businessName`: `string` ("Akhilesh Automobiles")
- `ownerName`: `string` ("Akhilesh Nishad")
- `address`: `string`
- `landmark`: `string`
- `phone`: `string`
- `email`: `string`
- `logoDataUrl`: `string | null` (compressed SVG/base64 under 100KB)
- `invoiceAccentColor`: `string` (default `"#F5C400"`)
- `termsAndConditions`: `string`
- `thankYouMessage`: `string`
- `gstEnabled`: `boolean` (default `false`)
- `gstin`: `string | null`
- `gstLegalName`: `string | null`
- `openingTime`: `string` ("09:00")
- `closingTime`: `string` ("20:00")
- `financialYearStartMonth`: `number` (default `4` for April)
- `dailyRevenueTargetPaise`: `number`
- `dailyJobCardTarget`: `number`
- `pinEnabled`: `boolean`
- `pinHash`: `string | null` (PBKDF2/SHA-256 salted hash — never plaintext)
- `pinSalt`: `string | null`
- `theme`: `"light" | "dark"`
- `language`: `"en" | "hi"`
- `lastDailySummaryDate`: `string | null` (`YYYY-MM-DD`)

### 2.2 `counters` (Sequential Numbering)
Documents: `counters/jobCard`, `counters/invoice`, `counters/receipt`, `counters/creditNote`
- `id`: `string`
- `prefix`: `string` (e.g., `"AA"`, `"AA-INV"`)
- `lastNumber`: `number` (monotonically increasing integer across years, e.g., `1`, `2`, `3`...)
- `updatedAt`: `string`

### 2.3 `customers`
- `id`: `string` (UUID)
- `name`: `string`
- `mobile`: `string` (10-digit normalized)
- `alternateMobile`: `string | null`
- `address`: `string`
- `bikeOwnerName`: `string | null`
- `openingDuePaise`: `number` (default `0`)
- `totalSpentPaise`: `number` (denormalized summary, recomputable)
- `outstandingPaise`: `number` (denormalized summary, recomputable)
- `isDeleted`: `boolean`
- `deletedAt`: `string | null`
- `createdAt`, `updatedAt`: `string`
- `_version`: `number`

### 2.4 `bikes`
- `id`: `string` (UUID)
- `customerId`: `string` (FK -> `customers.id`)
- `brand`: `string`
- `model`: `string`
- `registrationNumber`: `string` (display)
- `normalizedRegNumber`: `string` (uppercase, no spaces/hyphens, e.g. `UP45AB1234` for duplicate check)
- `color`: `string`
- `fuelType`: `"Petrol" | "Electric" | "Other"`
- `currentOdometerKm`: `number`
- `lastServiceDate`: `string | null`
- `nextServiceDueDate`: `string | null`
- `serviceIntervalDays`: `number | null`
- `isDeleted`: `boolean`
- `deletedAt`: `string | null`
- `createdAt`, `updatedAt`: `string`
- `_version`: `number`

### 2.5 `services` & `washingPackages`
- `services`: `{ id, name, category, defaultRatePaise, isActive, isSystemDefault, isDeleted, createdAt, updatedAt }`
- `washingPackages`: `{ id, name, description, chargePaise, isActive, isDeleted, createdAt, updatedAt }`

### 2.6 `jobCards`
- `id`: `string` (UUID)
- `jobCardNumber`: `string` (e.g., `"AA-2026-0001"` or `"OFFLINE-..."` before cloud numbering assignment)
- `customerId`: `string`
- `bikeId`: `string`
- `reworkOfJobCardId`: `string | null` (if rework)
- `status`: `"Received" | "Pending" | "In Progress" | "Washing" | "Ready" | "Delivered" | "Cancelled"`
- `receivingCondition`: `{ fuelLevel, existingDamage, complaintAndWorkDescription, accessories, keyReceived, notes }`
- `selectedServices`: `Array<{ serviceId, name, ratePaise, isWashingPackage }>`
- `labourEntries`: `Array<{ id, description, amountPaise }>`
- `partsUsed`: `Array<{ productId, sku, name, quantity, unitCostPaise, sellingRatePaise, totalPaise, stockDeducted }>`
- `discountPaise`: `number`
- `totalAmountPaise`: `number`
- `expectedDeliveryDate`: `string | null`
- `deliveredAt`: `string | null`
- `deliveredBy`: `string | null` ("Akhilesh Nishad")
- `invoiceId`: `string | null`
- `statusTimeline`: `Array<{ status, timestamp, note }>`
- `isDeleted`: `boolean`
- `createdAt`, `updatedAt`: `string`
- `_version`: `number`

### 2.7 `invoices` & `creditNotes`
- `invoices`:
  - `id`: `string` (UUID)
  - `invoiceNumber`: `string` (`"AA-INV-2026-0001"`)
  - `jobCardId`: `string`
  - `customerId`: `string`
  - `bikeId`: `string`
  - `isGst`: `boolean`
  - `gstin`: `string | null`
  - `lineItems`: `Array<{ type: "service" | "labour" | "part", name, qty, ratePaise, gstRatePercent, gstAmountPaise, totalPaise }>`
  - `subtotalPaise`, `discountPaise`, `taxTotalPaise`, `grandTotalPaise`: `number`
  - `paidAmountPaise`, `outstandingPaise`: `number`
  - `paymentStatus`: `"Unpaid" | "Partial" | "Paid"`
  - `dueDate`: `string | null`
  - `isFinalized`: `boolean` (once `true`, immutable and never deletable)
  - `finalizedAt`: `string | null`
  - `createdAt`, `updatedAt`: `string`
- `creditNotes`: `{ id, creditNoteNumber, invoiceId, customerId, reason, amountPaise, createdAt }`

### 2.8 `payments` & `refunds`
- `payments`:
  - `id`: `string` (UUID)
  - `receiptNumber`: `string`
  - `invoiceId`: `string | null` (null if paying opening due)
  - `customerId`: `string`
  - `amountPaise`: `number`
  - `method`: `"Cash" | "UPI" | "Google Pay" | "PhonePe" | "Paytm" | "Bank Transfer" | "Udhar"`
  - `paymentType`: `"Advance" | "Partial" | "Full" | "DueCollection"`
  - `paidAt`: `string`
  - `notes`: `string | null`
  - `correctionHistory`: `Array<{ editedAt, previousAmountPaise, previousMethod, reason }>`
  - `createdAt`, `updatedAt`: `string`
- `refunds`:
  - `id`: `string` (UUID)
  - `paymentId`: `string`
  - `invoiceId`: `string | null`
  - `customerId`: `string`
  - `refundType`: `"Full" | "Partial"`
  - `amountPaise`: `number`
  - `method`: `"Cash" | "UPI" | "Bank Transfer"`
  - `reason`: `string`
  - `refundedAt`: `string`

### 2.9 `products` & `stockMovements`
- `products`:
  - `id`: `string` (UUID)
  - `name`: `string`
  - `sku`: `string` (unique)
  - `category`: `string`
  - `brand`: `string`
  - `purchasePricePaise`: `number` (weighted average cost)
  - `lastPurchasePricePaise`: `number`
  - `sellingPricePaise`: `number`
  - `currentStock`: `number` (can be negative with warning)
  - `minStockLevel`: `number`
  - `unit`: `string`
  - `supplierId`: `string | null`
  - `description`: `string`
  - `barcode`: `string | null`
  - `isDeleted`: `boolean`
  - `createdAt`, `updatedAt`: `string`
- `stockMovements`:
  - `id`: `string` (UUID, idempotency key for deductions)
  - `productId`: `string`
  - `type`: `"Purchase" | "JobCardDeduct" | "CustomerReturn" | "ManualIncrease" | "ManualDecrease" | "DamagedExpired"`
  - `quantityDelta`: `number` (`+` or `-`)
  - `unitCostPaise`: `number`
  - `referenceId`: `string | null` (jobCardId, purchaseId, returnId)
  - `reason`: `string`
  - `createdAt`: `string`

### 2.10 `suppliers`, `purchases`, & `supplierPayments` (Online-Only)
- `suppliers`: `{ id, name, mobile, address, gstNumber, openingBalancePaise, payableBalancePaise, isDeleted, createdAt, updatedAt }`
- `purchases`: `{ id, supplierId, invoiceNumber, purchaseDate, items: Array<{ productId, quantity, purchaseRatePaise, totalPaise }>, totalAmountPaise, paidAmountPaise, status, createdAt }`
- `supplierPayments`: `{ id, supplierId, purchaseId, amountPaise, method: "Cash" | "UPI" | "Bank Transfer", paidAt, notes }`

### 2.11 `expenses`, `cashbookEntries`, & `dailyClosings`
- `expenses`: `{ id, title, category, amountPaise, mode: "Cash" | "UPI" | "Bank", expenseDate, notes, createdAt }`
- `cashbookEntries`: `{ id, sourceType: "CustomerPayment" | "Refund" | "Expense" | "SupplierPayment" | "OpeningCarryForward", sourceId, direction: "In" | "Out", account: "Cash" | "UPI" | "Bank", amountPaise, entryDate, description, createdAt }`
  - *Idempotency:* `id` is deterministically derived (e.g., `cb_pay_<paymentId>`) to prevent duplicate cashbook entries.
- `dailyClosings`: `{ id (YYYY-MM-DD), date, openingCashPaise, cashSalesPaise, upiReceivedPaise, bankReceivedPaise, expensesPaidPaise, refundsPaidPaise, supplierPaymentsPaise, closingCashPaise, actualCashCountedPaise, cashDifferencePaise, outstandingDuesPaise, totalSalesPaise, totalProfitPaise, confirmedByOwner: boolean, confirmedAt }`

### 2.12 `partsReturns` & `syncConflicts`
- `partsReturns`: `{ id, jobCardId, invoiceId, productId, quantity, refundAmountPaise, restocked: boolean, reason, createdAt }`
- `syncConflicts`: `{ id, collection, documentId, localData, serverData, detectedAt, resolved: boolean, resolution: "keepLocal" | "keepServer" | "merged" | null }`

---

## 3. Document Relationships

```
customers (1) ──────< (N) bikes
customers (1) ──────< (N) jobCards >────── (1) bikes
jobCards  (1) ──────< (0..1) invoices
invoices  (1) ──────< (N) payments >────── (0..N) refunds
jobCards  (1) ──────< (N) stockMovements >────── (1) products
suppliers (1) ──────< (N) purchases ──────< (N) stockMovements
suppliers (1) ──────< (N) supplierPayments
[payments | refunds | expenses | supplierPayments] (1) ──── (1) cashbookEntries
```

---

## 4. Firestore Query Strategy (Spark Plan Read Optimization)

With a 50,000 reads/day free-tier cap, queries must be bounded and cached locally:
1. **IndexedDB-First Read Pattern:** On app load, sync only documents where `updatedAt > lastSyncTimestamp` (incremental delta sync) instead of re-reading entire collections on every page navigation.
2. **Pagination:** List views (Customers, Job Cards, Invoices, Inventory, Recycle Bin) default to `limit(50)` with cursor-based pagination (`startAfter`).
3. **Composite Indexes (`firestore.indexes.json`):**
   - `jobCards`: `(isDeleted ASC, status ASC, createdAt DESC)`
   - `jobCards`: `(bikeId ASC, status ASC)` — enforces 1 active Job Card per bike.
   - `invoices`: `(customerId ASC, paymentStatus ASC, createdAt DESC)`
   - `cashbookEntries`: `(entryDate DESC, account ASC)`
   - `stockMovements`: `(productId ASC, createdAt DESC)`
   - `bikes`: `(normalizedRegNumber ASC, isDeleted ASC)`
4. **No `onSnapshot` Listeners on Full Collections:** Use targeted listeners only on active operational views (e.g., today's active Job Cards) to avoid accidental read spikes.

