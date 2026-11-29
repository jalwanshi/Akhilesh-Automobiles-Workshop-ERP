# FIREBASE PRODUCTION SETUP GUIDE
## Akhilesh Automobiles Workshop Management ERP

**Plan:** Firebase Spark Plan (₹0/month, no credit card required)  
**Owner Account:** `akhilesnishad0080@gmail.com`

---

## 1. Create Firebase Project
1. Open [Firebase Console](https://console.firebase.google.com/) and click **Add project**.
2. Name it `akhilesh-automobiles-erp` and keep it on the **Spark Plan** (free tier).
3. Disable Google Analytics if not needed.

## 2. Configure Authentication (Owner-Only)
1. Go to **Build → Authentication → Get started**.
2. Under **Sign-in method**, enable **Email/Password** (leave Email link / Passwordless disabled unless needed; do NOT enable anonymous or public sign-ups).
3. Go to **Users → Add user**:
   - Email: `akhilesnishad0080@gmail.com`
   - Password: Set a strong owner password.
   - Copy the generated **User UID** (you can optionally add `&& request.auth.uid == "<OWNER_UID>"` into `firestore.rules` for extra defense-in-depth).
4. Go to **Authentication → Settings → Authorized domains**:
   - Ensure `localhost` is present for local testing.
   - Add your Netlify subdomain (e.g., `akhilesh-automobiles-erp.netlify.app`) once deployed.

## 3. Enable Cloud Firestore
1. Go to **Build → Firestore Database → Create database**.
2. Choose **Start in production mode**.
3. Select region **`asia-south1` (Mumbai)** for lowest latency in Uttar Pradesh.

## 4. Deploy Security Rules & Indexes via Firebase CLI
This repository includes `firebase.json`, `firestore.rules`, and `firestore.indexes.json`.
```bash
firebase login
firebase use --add   # Select akhilesh-automobiles-erp
firebase deploy --only firestore:rules,firestore:indexes
```
> **Security Note:** Never deploy open rules (`allow read, write: if true`). `firestore.rules` enforces default-deny, owner-email verification, and `allow delete: if false` on all financial/audit collections.

## 5. Register Web App & Copy Public Config
1. Go to **Project Settings → Your apps → Add app → Web (`</>`)**.
2. Copy the `firebaseConfig` values into `.env.local` (for local dev) and Netlify Environment Variables (for production).
3. **Never** generate or download a Firebase Admin SDK Service Account JSON into the frontend repository.

