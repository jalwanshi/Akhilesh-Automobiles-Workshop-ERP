# SECURITY REVIEW
## Akhilesh Automobiles ERP — Phase 20 Audit

**Audit Date:** 2026-11-28  
**Reviewer:** Automated Code & Rules Audit

---

## 1. Findings Summary

| Control | Implementation | Verification |
| :--- | :--- | :--- |
| **Credential Hygiene** | `grep` scan confirmed zero hardcoded Firebase keys, OAuth `client_secret`, or Admin SDK private keys in `src/` or `public/`. `.env*` ignored in `.gitignore`. | **Verified** |
| **Single-Owner Auth** | `AuthContext.tsx` enforces `AUTHORIZED_OWNER_EMAIL` (`akhilesnishad0080@gmail.com`) and immediately signs out any other account. No public registration UI. | **Code Verified** (Live test pending Phase 21) |
| **Firestore Security Rules** | `firestore.rules` denies all by default, restricts access to `request.auth.token.email == "akhilesnishad0080@gmail.com"`, and sets `allow delete: if false` on `invoices`, `creditNotes`, `payments`, `refunds`, `cashbookEntries`, `stockMovements`, `purchases`, `supplierPayments`, `expenses`, `dailyClosings`, `partsReturns`. | **Rules Reviewed** (Tighten with exact `request.auth.uid` in Phase 21) |
| **PIN Lock Security** | 6-digit PIN hashed via Web Crypto `PBKDF2` (SHA-256, 100k iterations, 16-byte random salt) with constant-time hex comparison and 5-attempt / 5-min lockout. Plaintext PIN is never stored or exported in backups. | **Code Verified** |
| **Google Drive OAuth** | Uses non-sensitive `drive.file` scope via browser GIS; access token held strictly in memory (not persisted to `localStorage` or Firestore). | **Code Verified** (Live test pending Phase 21) |
| **Input Validation** | Zod schemas validate customer/bike/service forms; GSTIN regex & Indian 10-digit mobile regex enforced before writes. | **Code Verified** |

