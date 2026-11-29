# BACKUP & RESTORE ARCHITECTURE
## Google Drive Integration & JSON Disaster Recovery

**Budget Constraint:** ₹0 (No Cloud Functions, no Cloud Storage paid buckets, no Firestore managed export/import which requires Blaze plan).  
**Primary Cloud Backup:** Owner-authorized Google Drive (`drive.file` scope).  
**Local Fallback:** Manual JSON file download & upload.

---

## 1. Honest Assessment of Free-Tier Backup Limitations

> **Critical Free-Tier Reality:**
> On a ₹0 architecture (no backend cron server, no Firebase Blaze Cloud Functions), **guaranteed unattended 24/7 background backups when the browser is closed are NOT technically possible.**
> - Standard Web Push / Periodic Background Sync APIs are restricted to Chromium, unreliable on iOS Safari, and throttled by OS battery savers.
> - **Practical Free-First Solution:**
>   1. **Manual 1-Click Backup** (Google Drive + Local JSON download) always available.
>   2. **Opportunistic Daily Backup Attempt:** When the owner opens the ERP while online and Google Drive is authorized, the app checks `lastSuccessfulBackupDate`. If >24 hours have elapsed, it prompts/attempts an automatic client-side backup and reports the exact result (`Backup Completed` or `Backup Failed`).
>   3. **Honest Status:** Never claim a backup succeeded unless the Google Drive API returns `200 OK` with a verified file ID and byte size.

---

## 2. Google Drive API Requirements & Security

- **API:** Google Drive REST API v3 + Google Identity Services (GIS) Token Client in the browser.
- **OAuth Scope:** `https://www.googleapis.com/auth/drive.file` (non-sensitive scope; accesses **only** files/folders created by Akhilesh Automobiles ERP, avoiding expensive CASA security audits).
- **OAuth Consent Screen Mode:** Keep in **Testing Mode** with `akhilesnishad0080@gmail.com` added as a Test User (supports up to 100 test users for free with zero verification fees).
- **Token Handling:** OAuth access tokens are kept **only in memory** (never persisted to `localStorage` or Firestore). Re-requested silently or via consent popup when expired.
- **Folder Structure in Drive:** `/Akhilesh-Automobiles-Backups/aa-erp-backup-YYYY-MM-DD-HHmmss.json`.
- **90-Day Retention:** After each successful Drive upload, the app lists files in the backup folder and deletes backups older than 90 days (keeping at least the latest 3 backups regardless of age for safety).

---

## 3. Versioned Backup JSON Schema (`schemaVersion: "1.0"`)

```json
{
  "schemaVersion": "1.0",
  "app": "akhilesh-automobiles-erp",
  "exportedAt": "2026-11-28T16:20:00.000Z",
  "ownerEmail": "akhilesnishad0080@gmail.com",
  "checksum": "<SHA-256 hex of collections payload>",
  "collections": {
    "settings": [],
    "counters": [],
    "customers": [],
    "bikes": [],
    "services": [],
    "washingPackages": [],
    "jobCards": [],
    "invoices": [],
    "creditNotes": [],
    "payments": [],
    "refunds": [],
    "products": [],
    "stockMovements": [],
    "suppliers": [],
    "purchases": [],
    "supplierPayments": [],
    "expenses": [],
    "cashbookEntries": [],
    "dailyClosings": [],
    "partsReturns": []
  }
}
```

---

## 4. Restore Architecture (Replace & Merge)

1. **Pre-Restore Validation:**
   - Parse JSON, verify `app === "akhilesh-automobiles-erp"`, check `schemaVersion`, validate every collection against Zod schemas, and verify SHA-256 checksum. Corrupt or tampered files are rejected immediately.
2. **Mandatory Safety Backup:**
   - Before executing any restore, the app automatically exports a **pre-restore safety snapshot** JSON to the user's device (and Drive if connected).
3. **Explicit Confirmation:**
   - Owner must type `"RESTORE"` (for Replace) or confirm summary counts (record count per collection) before execution.
4. **Two Restore Modes:**
   - **Restore Replace:** Clears current operational data in Firestore (in batched chunks of 400 writes to respect Firestore 500-op batch limit) and writes the backup dataset. Financial immutability rules are respected by restoring into clean state or administrative restore flow.
   - **Restore Merge:** Upserts records by UUID `id` — adds missing records and updates older records only if `backup.updatedAt > current.updatedAt` (never silently overwrites newer financial transactions).
5. **Large Dataset Safety:**
   - Chunked Firestore `writeBatch` (max 400 ops/batch) with progress indicator and resumable error reporting so Spark plan write quotas are respected.

