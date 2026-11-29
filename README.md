# Akhilesh Automobiles — Workshop Management ERP

Complete single-owner motorcycle workshop management ERP built for **Akhilesh Automobiles** (Bhiti, Bhiti Bazar, Ambedkar Nagar, Uttar Pradesh – 224132).

---

## Handover Classification

> **Current Status:** **NOT YET PRODUCTION READY (Pending Live Cloud Provisioning & Smoke Test)**  
> **Code, Build & Static QA:** **PASSING** (`npm run typecheck`, `npm run lint`, `npm run build`, and `tests/domain.test.ts` 5/5 passed).  
> **Why Not Yet Production Ready:** Live Firebase project provisioning (`.env.local` / `.firebaserc`), Firestore rules/indexes deployment, Google OAuth Client ID setup, Netlify deployment, and live multi-device smoke testing (`PRODUCTION_SMOKE_TEST.md`) have not yet been executed against a live cloud project.

---

## Tech Stack

- **Frontend:** React 18, TypeScript 5.7, Vite 7, Tailwind CSS 3.4, React Router 7
- **Forms & Validation:** React Hook Form, Zod, `@hookform/resolvers`
- **Backend / Cloud:** Firebase 11 (Authentication + Cloud Firestore)
- **Offline Storage:** IndexedDB via Dexie 4 (`dexie-react-hooks`) + non-installable asset cache (`public/sw.js`)
- **Charts & Icons:** Recharts, Lucide React
- **Exports & Imports:** `jspdf`, `jspdf-autotable`, `write-excel-file`, `read-excel-file`, `papaparse`
- **Cloud Backup:** Google Drive REST API (`drive.file` scope via client-side OAuth)

---

## Quick Start (Local Development)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your Firebase Web App config and Google OAuth Client ID (see [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md)).
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Verify types, lint, unit tests, and production build:
   ```bash
   npm run typecheck && npm run lint && npm run build
   node --experimental-strip-types --test tests/domain.test.ts
   ```

---

## Documentation Index

| Document | Purpose |
| --- | --- |
| [USER_MANUAL.md](USER_MANUAL.md) | Simple English step-by-step guide for the workshop owner |
| [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) | Complete project inventory, routes, dependencies, and architecture |
| [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) | Firestore collections, document shapes, and relationships |
| [FIREBASE_SETUP.md](FIREBASE_SETUP.md) | Firebase project, Auth, Firestore, rules, and index setup |
| [FIREBASE_SECURITY.md](FIREBASE_SECURITY.md) | Security rules design, owner-only access, and PIN lock model |
| [NETLIFY_DEPLOYMENT.md](NETLIFY_DEPLOYMENT.md) | Git, Netlify build settings, SPA redirects, and domain setup |
| [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md) | Required `VITE_*` variables and secret-free policy |
| [FINANCIAL_LOGIC.md](FINANCIAL_LOGIC.md) | Invoicing, payments, Udhar, COGS, cashbook, and daily closing math |
| [OFFLINE_SYNC_GUIDE.md](OFFLINE_SYNC_GUIDE.md) | Offline operations, Dexie outbox, and sync conflict resolution |
| [BACKUP_RESTORE_GUIDE.md](BACKUP_RESTORE_GUIDE.md) | Manual JSON & Google Drive backup, verification, and restore |
| [TESTING_CHECKLIST.md](TESTING_CHECKLIST.md) | Automated pass results vs pending live/device test checklist |
| [PRODUCTION_SMOKE_TEST.md](PRODUCTION_SMOKE_TEST.md) | 10-step post-deploy verification checklist |
| [TROUBLESHOOTING.md](TROUBLESHOOTING.md) | Common issues and fixes for auth, sync, backups, and exports |
| [FUTURE_UPGRADE_ROADMAP.md](FUTURE_UPGRADE_ROADMAP.md) | Optional future upgrades outside current scope |
| [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md) | Phase-by-phase build log (Phases 0–22) |

# Akhilesh-Automobiles-Workshop-ERP
