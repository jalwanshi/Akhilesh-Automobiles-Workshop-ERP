# Backup & Restore Guide

**Module:** `/backups` (`src/features/backups/BackupsPage.tsx`, `src/features/backups/backupService.ts`, `src/lib/googleDrive.ts`)

---

## 1. Manual JSON Backup

1. Go to **Backups** (`/backups`).
2. Click **Download JSON Backup**.
3. The ERP exports a versioned JSON file containing:
   - Customers, Bikes, Services, Washing Packages
   - Job Cards, Invoices, Credit Notes, Payments, Refunds
   - Inventory Products, Stock Movements, Suppliers, Purchases, Supplier Payments
   - Expenses, Cashbook Entries, Daily Closings, Parts Returns, Business Settings, and Notifications
4. **Security Hygiene:** Local PIN hashes (`pinHash`, `pinSalt`) and OAuth credentials are **stripped** from backups so no sensitive credentials are stored in JSON files.
5. A **SHA-256 checksum** is computed and embedded in the backup payload to detect file corruption.

---

## 2. Google Drive Authorization & Cloud Backup

1. Ensure `VITE_GOOGLE_CLIENT_ID` is configured in your environment variables.
2. On the **Backups** page, click **Connect Google Drive**.
3. Sign in with your Google account and grant access (`https://www.googleapis.com/auth/drive.file` scope — access is restricted only to files created by this app).
4. The OAuth access token is kept **in memory only** (never persisted to `localStorage`).
5. Click **Upload Backup to Google Drive** to store the JSON backup inside the app's dedicated Google Drive folder.

---

## 3. Backup Verification

- Before any restore runs, `validateBackupJson()` checks:
  - Valid JSON structure and expected schema version.
  - Presence of required business collections.
  - **SHA-256 checksum integrity** — corrupted or tampered files are rejected immediately with an error message.

---

## 4. Restore Modes: Replace vs Merge

Before applying **either** restore mode, the system **automatically downloads a pre-restore safety backup** of your current data.

- **Merge Restore:**
  - Adds records from the backup that do not currently exist, or updates non-finalized records safely.
  - Preserves existing finalized invoices, cashbook entries, and immutable financial history.
- **Replace Restore:**
  - Restores the workspace state from the selected backup snapshot after explicit owner confirmation.
  - Immutable financial records (`invoices` finalized, `stockMovements`, `creditNotes`, `refunds`) remain protected by Firestore security rules.

---

## 5. Retention Policy

- Google Drive backups follow a **90-day retention policy**.
- Automated cleanup removes backups older than 90 days **while always keeping a minimum of 3 most recent backups** so you never lose your latest recovery points.

---

## 6. Backup Limitations

- **No silent background cron on Spark/static hosting:** Backups are triggered manually by the owner from `/backups` (daily reminder notifications prompt the owner if a backup is overdue).
- **Client-side OAuth expiry:** Google Drive tokens expire after ~1 hour in the browser; click **Connect Google Drive** again if prompted.
- **File size:** Large multi-year datasets may take several seconds to serialize and upload over slow mobile connections.

