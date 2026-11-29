# Offline & Multi-Device Sync Guide

**Modules:** `src/lib/dexie.ts`, `src/features/offline/syncEngine.ts`, `src/features/offline/SyncContext.tsx`, `src/features/offline/SyncCenterPage.tsx`, `public/sw.js`

---

## 1. How Offline Mode Works

- The ERP stores a working local cache in **IndexedDB** using **Dexie v7** (`AkhileshAutomobilesERP`).
- Static application assets (HTML/JS/CSS) are cached by `public/sw.js` (non-installable Service Worker, no forced PWA install prompt).
- The header displays a live **Network & Sync Pill**:
  - **Online:** Connected to Firestore; pending items sync automatically.
  - **Offline:** Changes are saved locally to IndexedDB and queued in `syncOutbox`.
  - **Pending (`N`):** Number of queued operations waiting to upload.
  - **Conflicts (`N`):** Number of multi-device conflicts awaiting your review.

---

## 2. Supported Offline Operations

When offline, you **can**:
- Create & edit **Customers** and **Bikes**
- Create & update **Job Cards** and change **Job Card Status**
- Generate **Invoices** and record **Customer Payments**
- Add **Expenses**
- Add/adjust **Inventory** stock (`products` and `stockMovements`)
- View previously synced Customers, Bikes, Job Card history, Inventory, Dashboard, and Reports

### Online-Only Operations (Blocked Offline)
- **Creating Suppliers**
- **Recording Supplier Purchases**
- **Recording Supplier Payments**

These operations are strictly **Online Only** (`assertOnline()`) to prevent inventory valuation and supplier ledger inconsistencies across devices.

---

## 3. Sync Outbox & Idempotency

- Each offline write creates an entry in `syncOutbox` with a deterministic `operationId`, `entityType`, `documentId`, `action`, `baseVersion`, `deviceId`, and `retryCount`.
- When connectivity returns, `syncEngine.ts` processes pending operations in order:
  - **Job Card Bike Uniqueness Check:** Before syncing an offline Job Card, the engine verifies no other active Job Card exists for the same bike in Firestore.
  - **Idempotent IDs:** Deterministic IDs prevent duplicate stock deductions or duplicate cashbook entries if a sync retries.

---

## 4. Multi-Device Conflict Resolution (`/sync-conflicts`)

- If Device A and Device B both modify the same document offline, the cloud `version` will be newer than the local `baseVersion`.
- The sync engine **never silently overwrites** newer cloud data. Instead, it saves the conflict in `syncConflicts` and increments the header **Conflicts** badge.
- Open **Sync Center** (`/sync-conflicts`) to:
  1. Inspect **Local Data** vs **Server (Cloud) Data** side by side.
  2. Choose **Keep Local**, **Keep Server**, or **Merge**.
  3. Re-sync or clear resolved items.
- **Cache Safety:** Clearing the local cache from Sync Center is blocked if there are unsynced `syncOutbox` items or unresolved conflicts.

