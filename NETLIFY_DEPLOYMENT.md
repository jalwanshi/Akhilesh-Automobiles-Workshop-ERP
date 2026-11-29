# Netlify Deployment Guide

**Target:** Single-Page Application (React + Vite) hosted on **Netlify** (`netlify.toml`, `public/_redirects`).

---

## 1. Git Repository Setup

1. Initialize Git in the project root (if not already initialized):
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Akhilesh Automobiles ERP"
   ```
2. Push to a private GitHub, GitLab, or Bitbucket repository.
   - Verify `.env` and `.env.local` are **not** committed (`.gitignore` excludes `.env*`).

---

## 2. Connect Repository to Netlify

1. Log in to Netlify and click **Add new site → Import an existing project**.
2. Connect your Git provider and select your repository.
3. Confirm the build settings (also defined in [netlify.toml](netlify.toml)):
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **SPA Redirect:** `/* -> /index.html` (status `200`, configured in `netlify.toml` and `public/_redirects`)
   - **Service Worker Header:** `/sw.js` served with `Cache-Control: no-cache, no-store, must-revalidate`

---

## 3. Configure Environment Variables

In **Netlify → Site configuration → Environment variables**, add the 7 `VITE_*` variables listed in [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md):

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_GOOGLE_CLIENT_ID`

> Never put Firebase Admin SDK credentials, service account JSON, or OAuth client secrets into Netlify `VITE_*` variables.

---

## 4. Deploy & Authorize Live Domain

1. Trigger a deploy on Netlify (`Deploy site`).
2. Copy the assigned Netlify URL (for example, `https://<your-site>.netlify.app` or your custom domain).
3. Add that exact domain to:
   - **Firebase Console → Authentication → Settings → Authorized domains**
   - **Google Cloud Console → OAuth 2.0 Client ID → Authorized JavaScript origins** (required for Google Drive backup)

---

## 5. Post-Deployment Verification

Run the 10-step live checklist in [PRODUCTION_SMOKE_TEST.md](PRODUCTION_SMOKE_TEST.md) against your live Netlify URL to confirm login, Firestore reads/writes, SPA refresh routing, offline mode, PDF/WhatsApp actions, and Google Drive backup.

