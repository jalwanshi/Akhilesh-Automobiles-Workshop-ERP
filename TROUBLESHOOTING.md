# Troubleshooting Guide

Use this guide to diagnose and resolve common issues in **Akhilesh Automobiles Workshop Management ERP**.

---

## 1. Login & PIN Lock Issues

- **"Access restricted to workshop owner" on Login:**
  - Only `akhilesnishad0080@gmail.com` is permitted by `AuthContext` and `firestore.rules`. Sign in with the exact owner account.
- **"Firebase: Error (auth/unauthorized-domain)":**
  - Add your live Netlify domain (for example, `your-site.netlify.app`) under **Firebase Console → Authentication → Settings → Authorized domains**.
- **Forgot 6-digit PIN or Locked Out for 5 Minutes:**
  - Wait 5 minutes after 5 failed attempts, or sign out and sign back in with your Firebase Email & Password, then reset your PIN under **Settings → Security**.

---

## 2. Offline & Sync Issues

- **Supplier / Purchase Buttons Disabled:**
  - Suppliers, Purchases, and Supplier Payments are **Online Only**. Reconnect to the internet and refresh network status.
- **Pending Count Not Dropping After Reconnect:**
  - Click the **Sync Pill** in the top header or open **Sync Center** (`/sync-conflicts`) and click **Sync Now**.
  - Check if any item is marked `conflict` or `failed` with an error message (for example, a duplicate active Job Card for the same bike).
- **Cannot Clear Local Cache:**
  - Clearing local cache is blocked while `syncOutbox` has pending items or `syncConflicts` has unresolved conflicts. Sync or resolve conflicts first.

---

## 3. Google Drive Backup & Restore Issues

- **Google Drive Popup Blocked or Fails:**
  - Ensure `VITE_GOOGLE_CLIENT_ID` is set in Netlify / `.env.local`.
  - Verify your live Netlify origin is listed under **Authorized JavaScript origins** in Google Cloud Console.
  - Allow browser popups for the ERP site.
- **Restore Rejects Backup File:**
  - `validateBackupJson()` checks the embedded **SHA-256 checksum**. If the `.json` file was manually edited or truncated, it is rejected to protect data integrity. Use an unmodified backup file.

---

## 4. PDF, Print & WhatsApp Sharing Issues

- **WhatsApp Web/App Does Not Open:**
  - Check that the customer has a valid 10-digit Indian mobile number (`+91` is prepended automatically).
  - Allow popups for `wa.me` links if your browser blocks new tabs.
- **Printable Invoice Colours Look Faded:**
  - Enable **Background graphics** in your browser's Print dialog if you want header highlights, or use **Download PDF** for consistent `jsPDF` output.

---

## 5. Firestore Query / Index Errors

- **"The query requires an index" in Browser Console:**
  - Deploy `firestore.indexes.json` using:
    ```bash
    firebase deploy --only firestore:indexes
    ```
  - Wait 2–5 minutes for Firestore to finish building composite indexes.

