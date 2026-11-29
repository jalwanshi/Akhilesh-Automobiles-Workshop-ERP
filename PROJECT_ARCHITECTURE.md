# PROJECT ARCHITECTURE
## Akhilesh Automobiles — Complete Workshop Management ERP

**Version:** 1.0.0  
**Owner:** Akhilesh Nishad  
**Location:** Bhiti, Bhiti Bazar, Ambedkar Nagar, Uttar Pradesh – 224132  
**Architecture Type:** Single-Owner, Offline-First Browser ERP (SPA)  
**Budget:** ₹0 Initial / Free-Tier-First  

---

## 1. System Overview & Architectural Philosophy

Akhilesh Automobiles ERP is a production-oriented, browser-based workshop management system designed for daily motorcycle repair, washing, spare parts sales, billing, inventory, supplier purchasing, cashbook, and accounting operations.

### Core Architectural Principles
1. **Free-Tier-First (₹0 Infrastructure):** Built strictly on Firebase Spark Plan (Auth + Cloud Firestore), Netlify Free Hosting, and client-side Google Drive API (`drive.file` scope). Zero Cloud Functions, zero paid backend servers, zero Supabase, zero paid messaging APIs.
2. **Single-Owner Security Model:** Only one authenticated owner/admin account (`akhilesnishad0080@gmail.com`) has access. No staff login, no multi-role RBAC, and no activity-log module.
3. **Offline-First with Deterministic Financial Integrity:** Workshop operations (Job Cards, Customers, Bikes, Invoices, Payments, Expenses, Inventory adjustments) work offline via IndexedDB (`Dexie.js`) and an idempotent sync queue. Supplier purchases and supplier payments are **online-only** to prevent complex distributed payable conflicts.
4. **Repository & Service Layer Separation:** UI components never talk directly to Firestore or IndexedDB. All data access flows through typed `services/` and `repositories/` with Zod schema validation.
5. **Paise-Precision Financials:** All monetary calculations use integer paise internally (`₹100.00 = 10000 paise`) or safe integer rounding to eliminate IEEE-754 floating-point drift.

---

## 2. Technology Stack & Library Verification

All libraries are selected for React 18/19 + Vite + TypeScript compatibility, active maintenance, browser-bundle safety, and permissive open-source licensing (MIT / Apache 2.0 / BSD).

| Layer | Technology / Library | License | Purpose & Compatibility Notes |
| :--- | :--- | :--- | :--- |
| **UI Framework** | React 18+ & TypeScript | MIT | Strict mode, functional components, strong typing. |
| **Build Tool** | Vite | MIT | Fast ESM bundler, code splitting, env handling. |
| **Styling** | Tailwind CSS | MIT | Utility-first CSS with custom workshop design tokens. |
| **Routing** | React Router (`react-router-dom`) | MIT | Client-side SPA routing with protected route guards. |
| **Icons** | `lucide-react` | ISC | Lightweight tree-shakeable SVG icons. |
| **Charts** | `recharts` | MIT | Responsive SVG revenue/expense/analytics charts. |
| **Forms & Validation** | `react-hook-form` + `zod` + `@hookform/resolvers` | MIT | Performant form state + runtime schema validation. |
| **Backend & Auth** | `firebase` (Web Modular SDK v10/v11+) | Apache 2.0 | Firebase Auth (Email/Password) + Cloud Firestore. |
| **Offline Storage** | `dexie` + `dexie-react-hooks` | Apache 2.0 | Typed IndexedDB wrapper for local cache & sync queue. |
| **PDF Generation** | `jspdf` + `jspdf-autotable` | MIT | Pure client-side ESM PDF generation for invoices, receipts, and reports. |
| **Excel / CSV** | `exceljs` (with browser build/polyfills) or `read-excel-file` + `write-excel-file` + `papaparse` | MIT | MIT-licensed Excel/CSV import & export without paid SheetJS Pro dependencies. |
| **IDs** | `crypto.randomUUID()` (Native Web Crypto) | Standard | Stable UUIDv4 generation offline & online. |

> **Firebase Spark Plan (Free Tier) Constraints:**
> - **Firestore:** 1 GiB storage, 50,000 reads/day, 20,000 writes/day, 20,000 deletes/day, 10 GiB/month egress. No automated PITR/TTL backups on Spark.
> - **Cloud Functions:** Not available on Spark Plan (requires Blaze). All business logic, sequential numbering transactions, and aggregations run securely on the authenticated owner client via Firestore Transactions.
> - **Auth:** Email/Password free; SMS Phone Auth requires Blaze (not used).

---

## 3. High-Level Application Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        PRESENTATION LAYER (React)                       │
│  Pages / Feature Views  │  Reusable UI Components  │  Layouts & Guards  │
└────────────┬───────────────────────────────┬────────────────────────────┘
             │                               │
             ▼                               ▼
┌─────────────────────────┐     ┌─────────────────────────────────────────┐
│   STATE & HOOKS LAYER   │     │        VALIDATION & DOMAIN LOGIC        │
│ React Contexts (Auth,   │     │ Zod Schemas │ Financial Math (Paise)    │
│ Theme, i18n, Sync)      │     │ Inventory Weighted Avg Cost │ Numbering │
└────────────┬────────────┘     └────────────────────┬────────────────────┘
             │                                       │
             ▼                                       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         SERVICE & SYNC LAYER                            │
│  Domain Services (JobCardService, BillingService, InventoryService...)  │
│  SyncEngine (Online/Offline Router, Idempotent Queue, Conflict Detector)│
└────────────┬───────────────────────────────────────┬────────────────────┘
             │ (Online / Sync)                       │ (Local Cache / Offline)
             ▼                                       ▼
┌─────────────────────────┐             ┌─────────────────────────────────┐
│  FIRESTORE REPOSITORY   │             │    INDEXEDDB (DEXIE) STORE      │
│  Cloud Firestore + Auth │             │  Cached Collections + Outbox    │
└─────────────────────────┘             └─────────────────────────────────┘
```

---

## 4. Frontend Module Boundaries (`src/`)

Every feature lives in an isolated module under `src/features/` and communicates with other modules only through well-defined `services/` or `types/`.

```text
src/
├── app/                  # App bootstrap, providers (Auth, Theme, I18n, Sync, Toast), App.tsx
├── assets/               # Local SVG logo, workshop illustrations, static icons
├── components/
│   ├── common/           # Button, Input, Select, Modal, Drawer, ConfirmDialog, Toast, Skeleton, EmptyState, ErrorBoundary, Badge, Card
│   ├── layout/           # AppShell, DesktopSidebar, TopHeader, MobileBottomNav, MobileDrawer, PageHeader
│   ├── forms/            # Controlled RHF wrappers (FormField, CurrencyInput, PhoneInput, DatePicker)
│   ├── tables/           # ResponsiveTable, Pagination, TableFilters
│   └── dashboard/        # KPICard, RevenueChart, AlertList, TargetProgress
├── features/
│   ├── auth/             # Login, ForgotPassword, PinLockOverlay, PinSetup, ReauthModal
│   ├── dashboard/        # Main Dashboard, Daily Summary modal (first visit/day), KPIs
│   ├── customers/        # Customer list, profile, add/edit, opening dues
│   ├── bikes/            # Bike CRUD, registration normalization, service history
│   ├── jobCards/         # 7-step Job Card Wizard, Kanban & Table views, status timeline, delivery flow
│   ├── services/         # Service catalog & Washing package management
│   ├── billing/          # Invoice preview, GST/Non-GST toggle, finalize, PDF/Print, credit notes
│   ├── payments/         # Payment recording, receipts, overdue tracking, payment editing
│   ├── inventory/        # Products, SKU, stock adjustments, weighted avg cost, Excel import/CSV export
│   ├── suppliers/        # Supplier directory, payables (Online-only)
│   ├── purchases/        # Purchase entry, stock + cost update, supplier payments (Online-only)
│   ├── expenses/         # Operating expenses CRUD & categories
│   ├── cashbook/         # Cash/UPI/Bank ledger, Daily Closing workflow
│   ├── reports/          # 15 financial & operational reports + PDF/Excel/CSV/Print exports
│   ├── notifications/    # In-app alerts, browser notifications, WhatsApp click-to-chat builder
│   ├── backups/          # Google Drive OAuth backup, manual JSON export/import, restore (Replace/Merge)
│   ├── settings/         # Business info, logo, GST, hours, financial year, theme, EN/HI language
│   ├── offline/          # Sync status indicator, pending queue viewer, conflict resolution UI
│   ├── returns/          # Spare parts return processing & stock restoration
│   ├── refunds/          # Full/partial customer refunds linked to payments & cashbook
│   └── recycleBin/       # Soft-deleted master/operational records & restore
├── hooks/                # useAuth, useNetworkStatus, useIdleTimeout, usePagination, useDebounce
├── lib/                  # firebase.ts, dexie.ts, googleDrive.ts, pdfGenerator.ts, excelHelper.ts
├── repositories/         # BaseRepository, Firestore + Dexie dual-write/read adapters
├── schemas/              # Zod schemas for every entity & form
├── services/             # Business logic services (numbering, financial math, inventory costing, sync)
├── types/                # TypeScript interfaces, enums, DTOs
├── utils/                # Currency (paise/INR), date (DD/MM/YYYY, 12h), reg-number normalizer, WhatsApp URL builder
├── locales/              # en.json, hi.json (complete UI translation dictionaries)
├── routes/               # AppRoutes.tsx, ProtectedRoute.tsx, PinGuard.tsx
└── styles/               # index.css, tokens.css (Tailwind + CSS variables)
```

---

## 5. Routing Structure

All routes except `/login` and `/forgot-password` are wrapped in `ProtectedRoute` (requires Firebase Auth) and `PinGuard` (enforces 6-digit PIN lock if enabled and timed out).

| Route Path | Module | Notes |
| :--- | :--- | :--- |
| `/login` | Auth | Public login screen (redirect to `/` if authenticated) |
| `/forgot-password` | Auth | Firebase password reset email |
| `/` | Dashboard | Main ERP dashboard & daily targets |
| `/job-cards` | Job Cards | Kanban & Table view + filters |
| `/job-cards/new` | Job Cards | 7-step Job Card Creation Wizard |
| `/job-cards/:id` | Job Cards | Job Card details, status timeline, delivery, rework |
| `/customers` | Customers & Bikes | Customer directory + search |
| `/customers/:id` | Customers & Bikes | Customer profile, linked bikes, dues, history |
| `/inventory` | Inventory | Stock list, valuation, import/export, adjustments |
| `/suppliers` | Suppliers & Purchases | Online-only supplier & purchase management |
| `/billing` | Billing & Payments | Invoices, GST/Non-GST, receipts, overdue dues |
| `/billing/invoices/:id` | Billing & Payments | Invoice preview, finalize, PDF, credit notes |
| `/expenses` | Expenses & Cashbook | Expenses, Cash/UPI/Bank Cashbook, Daily Closing |
| `/reports` | Reports | 15 financial & operational reports |
| `/notifications` | Notifications | Alerts, service reminders, WhatsApp templates |
| `/backups` | Backup & Restore | Google Drive sync & JSON backup/restore |
| `/settings` | Settings | Business profile, services, washing packages, GST, EN/HI, Recycle Bin |
| `/sync-conflicts` | Offline & Sync | Pending queue & manual conflict resolution |

---

## 6. Component & State Boundaries

- **Global Contexts (Minimal & Focused):**
  - `AuthContext`: Firebase user, loading state, PIN lock state, inactivity timer.
  - `SettingsContext`: Business profile, theme (`light`/`dark`), language (`en`/`hi`), GST config, financial year.
  - `SyncContext`: Online/offline status, pending outbox count, active sync progress, unresolved conflict count.
  - `ToastContext`: Non-blocking success/error/warning notifications.
- **No Unreliable Financial State:** Financial totals (invoice balance, customer outstanding, cashbook closing) are always computed from persisted ledger/transaction records, never from ephemeral React component state.
- **Error Boundaries:** Root `ErrorBoundary` plus route-level error fallbacks so a single module error never crashes the entire ERP.

