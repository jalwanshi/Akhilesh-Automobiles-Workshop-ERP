# OFFLINE & SYNCHRONIZATION ARCHITECTURE
## IndexedDB (Dexie), Idempotent Outbox & Conflict Resolution

**Local Engine:** IndexedDB via `Dexie.js`  
**Service Worker:** Asset caching only (non-installable, no PWA install prompt)  
**Multi-Device Support:** Same owner account across mobile, tablet, and desktop.

---

## 1. Offline Capability Matrix

| Allowed Offline (Queued in Outbox) | Online-Only (Blocked Offline with Clear UI Message) |
| :--- | :--- |
| Customer create/edit | Supplier creation/editing |
| Bike create/edit | Supplier purchases |
| Job Card create/edit/status update | Supplier payments |
| Invoice creation (draft / local) | Google Drive cloud backup/restore |
| Customer payment recording | Password / PIN reset via Firebase |
| Operating expenses | Daily Closing final confirmation (recommended online; queued if needed with conflict check) |
| Inventory product entry & manual stock adjustments | |
| View cached customers, bikes, job cards, inventory, dashboard, reports | |

---

## 2. Local Storage & Outbox Queue Schema (Dexie)

Dexie maintains:
1. **Mirrored Entity Tables:** `customers`, `bikes`, `services`, `washingPackages`, `jobCards`, `invoices`, `payments`, `refunds`, `products`, `stockMovements`, `expenses`, `cashbookEntries`, `settings`, `syncConflicts`.
2. **`syncOutbox` Table:**
   - `operationId`: `string` (UUIDv4 — idempotency key)
   - `entityType`: `string` (e.g. `"jobCards"`, `"payments"`)
   - `documentId`: `string` (entity UUID)
   - `action`: `"create" | "update" | "statusChange" | "stockAdjust"`
   - `payload`: `object`
   - `baseVersion`: `number` (`_version` of document when edited offline)
   - `deviceId`: `string`
   - `createdAt`: `string`
   - `retryCount`: `number`
   - `status`: `"pending" | "syncing" | "failed" | "conflict"`
   - `errorMessage`: `string | null`

---

## 3. Idempotent Synchronization & Deduplication

1. **Stable UUIDs:** Every record created offline gets a permanent UUIDv4 (`crypto.randomUUID()`). Retrying a `setDoc(docRef, data)` with the same UUID never creates duplicate documents.
2. **Stock Deduction Deduplication:** Stock movements from Job Cards use deterministic IDs (`sm_jc_<jobCardId>_<productId>`). Before applying a stock delta in a Firestore transaction, the SyncEngine checks if that `stockMovement` document already exists; if it does, the stock deduction is skipped (idempotent).
3. **Cashbook Deduplication:** Cashbook entries use deterministic IDs (`cb_pay_<paymentId>`, `cb_exp_<expenseId>`, `cb_ref_<refundId>`).
4. **Sequential Numbering on Sync:** Records created offline with temporary numbers (`OFFLINE-JC-...`) are assigned their official `AA-YYYY-NNNN` number inside a Firestore transaction during sync.

---

## 4. Conflict Detection & Resolution (No Silent Overwrites)

Because the owner may use both a phone and a laptop, two devices can edit the same record while one is offline.

### Detection Rule
- During sync of an `update` operation, the SyncEngine reads the current Firestore document's `_version`.
- If `server._version !== outbox.baseVersion`:
  - **Conflict Detected!**
  - SyncEngine **does NOT overwrite** the server document.
  - Both `localData` and `serverData` are saved into `syncConflicts`.
  - The outbox item is marked `conflict`, and a high-visibility banner + badge notifies the owner.

### Financial & Stock Conflict Policy
- **Never use Last-Write-Wins (LWW)** for financial records, invoices, payments, or stock levels.
- **Owner Resolution UI (`/sync-conflicts`):** Displays side-by-side diff (Local Device vs. Cloud Version) with timestamps and device info. The owner explicitly chooses:
  1. **Keep Cloud Version** (discards conflicting local edit).
  2. **Keep Local Version** (applies local edit and increments `_version`).
  3. **Manual Merge** (for non-financial fields like notes/complaint, or creating an adjustment record for financial differences).

---

## 5. Safe Local Clearing & Service Worker Policy

- **Local Cache Clearing:** Blocked if `syncOutbox` has any `pending` or `conflict` items. Requires explicit owner confirmation + verified cloud sync before clearing cached data.
- **Service Worker:** Caches static JS/CSS/SVG/font assets (`Cache-First` for immutable Vite hashed assets, `Network-First` for `index.html`) so the app opens offline. **No** `manifest.json` installability or `beforeinstallprompt` PWA prompts will be added.

