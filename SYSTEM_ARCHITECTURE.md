# System Architecture & Final Project Inventory

**Application:** Akhilesh Automobiles Workshop Management ERP  
**Architecture Style:** Single-Page Application (React + TypeScript + Vite) with Offline-First IndexedDB (Dexie v7) and Cloud Firestore Backend (Spark-tier compatible, single-owner).

---

## 1. High-Level Architecture

```text
[ React 18 UI + Tailwind + Recharts ]
        │
        ├── AuthContext + 6-digit PIN Lock (PBKDF2 SHA-256)
        ├── PreferencesContext (EN/HI i18n, Light/Dark Theme)
        ├── SyncContext + Network Status Hook
        │
        ├── Feature Services (src/features/*/*Service.ts)
        │       ├── Online-First / Offline-Fallback via Dexie (src/lib/dexie.ts)
        │       ├── Sync Outbox & Conflict Engine (src/features/offline/syncEngine.ts)
        │       ├── Sequential Numbering Transactions (src/services/numberingService.ts)
        │       └── Exports: jsPDF (PDF), write-excel-file (XLSX), papaparse (CSV)
        │
        └── Cloud & Browser Integrations
                ├── Firebase Auth & Cloud Firestore (src/lib/firebase.ts)
                ├── Google Drive REST API (src/lib/googleDrive.ts)
                └── Service Worker Asset Cache (public/sw.js)
```

---

## 2. Folder Structure

- `src/app/` — Root application shell & preferences context (`PreferencesContext.tsx`)
- `src/assets/` — Local SVG branding (`workshop-logo.svg`)
- `src/components/` — Reusable UI primitives (`common/`, `dashboard/`, `forms/`, `layout/`, `tables/`)
- `src/constants/` — Official business constants (`business.ts`)
- `src/features/` — 19 domain modules:
  - `auth/`, `backups/`, `bikes/`, `billing/`, `cashbook/`, `customers/`, `dashboard/`, `expenses/`, `inventory/`, `jobCards/`, `notifications/`, `offline/`, `payments/`, `purchases/`, `recycleBin/`, `refunds/`, `reports/`, `returns/`, `search/`, `services/`, `settings/`, `suppliers/`
- `src/hooks/` — `useIdleTimeout.ts`, `useNetworkStatus.ts`
- `src/lib/` — `dexie.ts`, `excel.ts`, `firebase.ts`, `googleDrive.ts`, `pdf.ts`
- `src/locales/` — `en.json`, `hi.json`
- `src/routes/` — `AppRoutes.tsx`, `ProtectedRoute.tsx`
- `src/schemas/` — Zod validation schemas (`customerSchema.ts`, `serviceSchema.ts`)
- `src/services/` — `numberingService.ts`
- `src/styles/` — `index.css`, `tokens.css`
- `src/types/` — TypeScript domain interfaces (`billing.ts`, `common.ts`, `customer.ts`, `finance.ts`, `inventory.ts`, `jobCard.ts`, `notification.ts`, `payment.ts`, `service.ts`, `supplier.ts`)
- `src/utils/` — `cn.ts`, `format.ts`
- `public/` — `_redirects`, `sw.js`
- `tests/` — `domain.test.ts`

---

## 3. Installed Dependencies (`package.json`)

### Production Dependencies
- `react` (`^18.3.1`), `react-dom` (`^18.3.1`), `react-router-dom` (`^7.1.5`)
- `firebase` (`^11.3.0`)
- `dexie` (`^4.0.11`), `dexie-react-hooks` (`^1.1.7`)
- `react-hook-form` (`^7.54.2`), `@hookform/resolvers` (`^3.9.1`), `zod` (`^3.24.2`)
- `lucide-react` (`^0.475.0`), `recharts` (`^2.15.1`)
- `jspdf` (`^2.5.2`), `jspdf-autotable` (`^3.8.4`)
- `papaparse` (`^5.5.2`), `read-excel-file` (`^5.8.7`), `write-excel-file` (`^2.1.6`)

### Dev Dependencies
- `typescript` (`~5.7.2`), `vite` (`^4.3.4` via `@vitejs/plugin-react`), `tailwindcss` (`^3.4.17`), `postcss` (`^8.5.1`), `autoprefixer` (`^10.4.20`)
- `eslint` (`^9.20.0`), `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals`
- `@types/react`, `@types/react-dom`, `@types/papaparse`

---

## 4. Important Configuration Files

- `firebase.json` — Firestore rules and indexes mapping
- `firestore.rules` — Single-owner Firestore security rules
- `firestore.indexes.json` — Composite Firestore indexes (6 indexes)
- `netlify.toml` — Build command, `dist` publish directory, `/sw.js` cache headers, SPA redirect
- `public/_redirects` — Netlify SPA fallback (`/* /index.html 200`)
- `.env.example` — Template for `VITE_*` environment variables
- `tailwind.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `vite.config.ts`, `eslint.config.js`

---

## 5. Firebase Collections, Security Rules & Indexes

### Firestore Collections (20 collections in `firestore.rules`)
`settings`, `counters`, `customers`, `bikes`, `services`, `washingPackages`, `jobCards`, `products`, `stockMovements`, `invoices`, `creditNotes`, `payments`, `refunds`, `suppliers`, `purchases`, `supplierPayments`, `expenses`, `cashbookEntries`, `dailyClosings`, `partsReturns`

### Security Rules Highlights (`firestore.rules`)
- Default deny on all unmatched paths (`allow read, write: if false`).
- `isAuthenticatedOwner()` enforces `request.auth != null && request.auth.token.email == "akhilesnishad0080@gmail.com"`.
- Immutable append-only collections (`update, delete: if false`): `stockMovements`, `creditNotes`, `refunds`, `supplierPayments`, `partsReturns`.
- No-delete protection (`delete: if false`) on `invoices`, `payments`, `purchases`, `expenses`, `cashbookEntries`, `dailyClosings`.
- Finalized invoices cannot be un-finalized (`!resource.data.isFinalized || request.resource.data.isFinalized == true`).

### Composite Indexes (`firestore.indexes.json`)
1. `jobCards`: `isDeleted ASC, status ASC, createdAt DESC`
2. `jobCards`: `bikeId ASC, status ASC`
3. `invoices`: `customerId ASC, paymentStatus ASC, createdAt DESC`
4. `cashbookEntries`: `entryDate DESC, account ASC`
5. `stockMovements`: `productId ASC, createdAt DESC`
6. `bikes`: `normalizedRegNumber ASC, isDeleted ASC`

---

## 6. Application Routes (`src/routes/AppRoutes.tsx`)

| Route | Page / Component | Access |
| --- | --- | --- |
| `/login` | `LoginPage` | Public |
| `/forgot-password` | `ForgotPasswordPage` | Public |
| `/` | `DashboardPage` | Protected |
| `/job-cards` | `JobCardsPage` | Protected |
| `/job-cards/new` | `JobCardWizardPage` | Protected |
| `/job-cards/:id` | `JobCardDetailPage` | Protected |
| `/job-cards/:id/edit` | `JobCardWizardPage` | Protected |
| `/customers` | `CustomersPage` | Protected |
| `/customers/:id` | `CustomerProfilePage` | Protected |
| `/inventory` | `InventoryPage` | Protected |
| `/suppliers` | `SuppliersPage` | Protected |
| `/suppliers/:id` | `SupplierDetailPage` | Protected |
| `/billing` | `BillingPage` | Protected |
| `/billing/invoices/:id` | `InvoiceDetailPage` | Protected |
| `/expenses` | `ExpensesAndCashbookPage` | Protected |
| `/reports` | `ReportsPage` | Protected |
| `/notifications` | `NotificationsPage` | Protected |
| `/returns` | `ReturnsReworkPage` | Protected |
| `/sync-conflicts` | `SyncCenterPage` | Protected |
| `/backups` | `BackupsPage` | Protected |
| `/settings` | `SettingsPage` | Protected |
| `*` | Redirect to `/` | Fallback |

---

## 7. Known Limitations

- **Live Cloud Provisioning Pending:** Workspace does not yet include `.env.local`, `.firebaserc`, or a live Netlify URL.
- **Single-Owner Model:** Access is restricted to a single owner email (`akhilesnishad0080@gmail.com`).
- **Manual Backups:** Google Drive backup requires owner-initiated OAuth in the browser; no server-side cron runs on Spark/Netlify free tiers.
- **Main JS Chunk Size:** `dist/assets/index-CL7bMBEK.js` is `773.67 kB` minified (`213.68 kB` gzip), above Vite's default 500 kB warning threshold.

