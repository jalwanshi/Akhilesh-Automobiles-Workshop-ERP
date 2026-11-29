# ENVIRONMENT VARIABLES
## Akhilesh Automobiles Workshop Management ERP

Copy `.env.example` to `.env.local` for local development, and configure the same keys in **Netlify → Site configuration → Environment variables** for production.

| Variable | Required | Purpose | Secret? |
| :--- | :--- | :--- | :--- |
| `VITE_FIREBASE_API_KEY` | Yes | Firebase Web App API key | Public client identifier (protected by Firestore Rules & Authorized Domains) |
| `VITE_FIREBASE_AUTH_DOMAIN` | Yes | `<project-id>.firebaseapp.com` | Public |
| `VITE_FIREBASE_PROJECT_ID` | Yes | Firebase project ID | Public |
| `VITE_FIREBASE_STORAGE_BUCKET` | Yes | `<project-id>.appspot.com` | Public |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Yes | Firebase sender ID | Public |
| `VITE_FIREBASE_APP_ID` | Yes | Firebase Web App ID | Public |
| `VITE_GOOGLE_CLIENT_ID` | Optional (Required for Google Drive Backup) | Google Cloud OAuth 2.0 Web Client ID (`drive.file` scope) | Public (NEVER add `client_secret`) |

> **Strict Security Policy:** Never put Firebase Admin SDK credentials, Google OAuth `client_secret`, or private tokens in any `VITE_*` variable, and never commit `.env` or `.env.local` to Git.

