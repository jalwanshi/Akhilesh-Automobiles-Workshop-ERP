# DEVELOPMENT ROADMAP
## Akhilesh Automobiles ERP — 23-Phase Execution Plan

Each phase is implemented sequentially, verified with `tsc --noEmit` and `vite build`, and tracked in `DEVELOPMENT_PROGRESS.md`.

| Phase | Title | Key Deliverables |
| :--- | :--- | :--- |
| **Phase 0** | Architecture & Planning | 11 blueprint & strategy documents (Current Phase) |
| **Phase 1** | Project Init & Design System | Vite + React + TS + Tailwind + Router + Zod + Dexie + Firebase SDK + UI primitives |
| **Phase 2** | Branding, Auth & Security | Official SVG logo, Login, Forgot Password, 6-digit PIN lock (PBKDF2), Firestore rules |
| **Phase 3** | App Layout & Dashboard | Desktop/Mobile shell, 11 nav modules, live KPI cards, charts, daily targets, first-visit summary |
| **Phase 4** | Customer & Bike Management | Customer/Bike CRUD, reg-number normalization, duplicate check, profile, Recycle Bin |
| **Phase 5** | Services & Washing Packages | 12 default services, custom services, washing packages (linked to Job Card status) |
| **Phase 6** | Job Card Creation Wizard | 7-step wizard, concurrency-safe `AA-YYYY-NNNN` numbering, 1 active Job Card/bike rule |
| **Phase 7** | Job Card Ops & Delivery | Kanban + Table view, status timeline, credit delivery, cancellation review |
| **Phase 8** | Billing, GST & PDF Invoices | `AA-INV-YYYY-NNNN`, optional GST, finalize/lock, Credit Notes, PDF/Print/WhatsApp |
| **Phase 9** | Payments, Receipts & Credit | Multi-mode payments, Advance/Partial/Full/Udhar, receipts, overdue alerts, payment edit history |
| **Phase 10** | Inventory & Stock | 13 categories, SKU, weighted avg cost, negative stock warning, Excel import/CSV export |
| **Phase 11** | Suppliers & Purchases | **Online-only** suppliers, purchases, weighted avg cost update, payables |
| **Phase 12** | Expenses, Cashbook & Closing | 11 expense categories, Cash/UPI/Bank ledger, daily closing reconciliation |
| **Phase 13** | Reports & Analytics | 15 accounting-accurate reports with filters & PDF/Excel/CSV/Print export |
| **Phase 14** | Notifications & WhatsApp | In-app & browser notifications, prefilled WhatsApp click-to-chat, service reminders |
| **Phase 15** | Returns, Refunds & Rework | Rework Job Cards, parts returns, payment-linked refunds, separate reports |
| **Phase 16** | Offline Storage & Sync | Dexie outbox queue, idempotent sync, conflict resolution UI, asset Service Worker |
| **Phase 17** | Google Drive Backup & Restore | GIS OAuth (`drive.file`), 90-day retention, manual JSON, Replace/Merge restore |
| **Phase 18** | Settings & EN/HI Language | Business settings, regional formats (INR, DD/MM/YYYY, 12h), full EN/HI dictionaries |
| **Phase 19** | Global Search & Recycle Bin | Cross-module `Cmd+K` search, advanced Job Card filters, soft-delete Recycle Bin |
| **Phase 20** | Complete QA & Integration | End-to-end 30-step workflow verification across devices, `TESTING_CHECKLIST.md` |
| **Phase 21** | Firebase & Netlify Deployment | Production Firebase setup, Netlify SPA deploy, live verification |
| **Phase 22** | Final Docs & Handover | `README.md`, `USER_MANUAL.md`, `BACKUP_RESTORE_GUIDE.md`, handover checklist |

