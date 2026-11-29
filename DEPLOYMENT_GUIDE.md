# DEPLOYMENT GUIDE
## Firebase Spark Plan & Netlify Free Hosting

**Hosting:** Netlify (Free Starter Tier, `*.netlify.app` subdomain initially)  
**Backend:** Firebase Spark Plan (₹0/month, no credit card required)

---

## 1. Firebase Project Setup (Spark Plan)

1. Go to [Firebase Console](https://console.firebase.google.com/) → **Add Project** → Name: `akhilesh-automobiles-erp`.
2. **Keep on Spark Plan** (do not upgrade to Blaze).
3. **Authentication:**
   - Enable **Email/Password** sign-in provider.
   - Manually create the single owner user: `akhilesnishad0080@gmail.com` with a strong password.
   - Note the generated **User UID** for tightening `firestore.rules`.
   - Under **Settings → Authorized domains**, add `localhost` and `<your-site>.netlify.app`.
4. **Cloud Firestore:**
   - Create database in **Production Mode** (select nearest region, e.g., `asia-south1` Mumbai for lowest latency in Uttar Pradesh).
   - Deploy `firestore.rules` and `firestore.indexes.json` via Firebase CLI (`firebase deploy --only firestore`) or paste in Firebase Console.
5. **Web App Config:**
   - Register a Web App in Project Settings and copy the `firebaseConfig` values into `.env.local` (never commit `.env.local`).

---

## 2. Google Cloud OAuth Setup (For Drive Backup)

1. Open [Google Cloud Console](https://console.cloud.google.com/) for the same project.
2. Enable **Google Drive API**.
3. Configure **OAuth Consent Screen**:
   - User Type: **External**, Publishing Status: **Testing**.
   - Scopes: Add `https://www.googleapis.com/auth/drive.file`.
   - Test Users: Add `akhilesnishad0080@gmail.com`.
4. Create **OAuth 2.0 Client ID** (Type: Web Application):
   - Authorized JavaScript origins: `http://localhost:5173` and `https://<your-site>.netlify.app`.
   - Copy the **Client ID** into `VITE_GOOGLE_CLIENT_ID` (no Client Secret needed for browser GIS token flow).

---

## 3. Netlify SPA Deployment

1. Connect the Git repository to Netlify.
2. **Build Settings:**
   - Build command: `npm run build`
   - Publish directory: `dist`
3. **SPA Redirects (`public/_redirects` or `netlify.toml`):**
   ```toml
   [[redirects]]
     from = "/*"
     to = "/index.html"
     status = 200
   ```
   *(Required so direct navigation or refresh on `/job-cards`, `/billing`, etc. does not return a 404.)*
4. **Environment Variables (Configured in Netlify Site Settings → Environment Variables):**
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_GOOGLE_CLIENT_ID`
5. **Post-Deploy Verification:**
   - Verify HTTPS load on `https://<site>.netlify.app`.
   - Test login, Firestore read/write, route refresh, offline asset caching, and Google Drive backup authorization.

