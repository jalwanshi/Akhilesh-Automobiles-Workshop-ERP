# TESTING CHECKLIST
## Akhilesh Automobiles Workshop Management ERP

**Audit Date:** 2026-11-28  
**Legend:**
- `[x]` **Verified (Automated / Static / Build):** Verified via TypeScript (`tsc --noEmit`), ESLint, Vite production build, secret scan, or Node unit test suite (`tests/domain.test.ts`).
- `[ ]` **Pending (Live Environment / Device QA):** Requires live Firebase project (`.env.local`), Google OAuth Client ID, and physical devices (Android, iPhone, Tablet, Laptop, Desktop) during Phase 21.

---

## 1. Automated & Build Verification
- [x] `npm run typecheck` (`tsc --noEmit`) — 0 errors
- [x] `npm run lint` (`eslint .`) — 0 errors
- [x] `npm run build` (`tsc -b && vite build`) — Production bundle built cleanly
- [x] `node --experimental-strip-types --test tests/domain.test.ts` — 5/5 domain unit tests passed (`formatINR`, `normalizeRegNumber`, `formatDateIN`, `calculateWeightedAverageCostPaise`, `generateSkuCode`)
- [x] Hardcoded secret scan (`grep` for `AIza`, `client_secret`, `PRIVATE KEY`, `service_account`) — 0 matches in `src/` & `public/`

## 2. Authentication & Security (Live Firebase Required)
- [ ] Valid owner login (`akhilesnishad0080@gmail.com`)
- [ ] Invalid login error handling & non-owner rejection
- [ ] Password reset email delivery
- [ ] Logout & session persistence (`Remember session`)
- [ ] 6-digit PIN setup (PBKDF2 SHA-256 salted hash), 15-min inactivity lock, 5-attempt 5-min lockout
- [ ] Password/PIN change with Firebase reauthentication

## 3. Customer, Bike & Service Catalog
- [ ] Create/Edit Customer & duplicate mobile rejection
- [ ] Add/Edit multiple bikes & normalized registration duplicate check
- [ ] Customer profile history, live outstanding dues & Recycle Bin restore
- [ ] 12 initial services auto-seed, custom service, washing package, unused-only delete guard

## 4. Job Cards, Delivery & Cancellation
- [ ] 7-step Job Card wizard & sequential `AA-2026-0001` numbering
- [ ] 1 active Job Card per bike enforcement
- [ ] Kanban + Table views, Advanced Filters, Status Timeline
- [ ] Delivery with finalized invoice & credit delivery (outstanding balance)
- [ ] Cancellation with mandatory manual stock & payment review

## 5. Billing, GST, Payments & Credit
- [ ] Non-GST default & GSTIN validation before GST invoice
- [ ] Manual invoice finalization (immutable) & Credit Note (`AA-CN-...`)
- [ ] PDF download, Print, WhatsApp share
- [ ] Advance / Partial / Full / DueCollection payments & `AA-RCP-...` receipts
- [ ] Payment editing (`correctionHistory`) & Full/Partial refunds (over-refund guard)

## 6. Inventory, Suppliers, Finance & Reports
- [ ] Product CRUD, SKU generation, Excel import, CSV export
- [ ] Idempotent Job Card parts deduction (skipping washing chemicals) & weighted avg cost
- [ ] Online-only Supplier & Purchase creation (blocked offline)
- [ ] Expenses (11 categories), Cashbook (Cash/UPI/Bank), Daily Closing lock
- [ ] All 15 Reports + PDF/Excel/CSV/Print export parity

## 7. Offline, Sync, Backup & Devices
- [ ] Offline launch (`sw.js`), offline Job Card/Payment/Expense queue, reconnect sync
- [ ] Multi-device conflict preservation & manual resolution (`/sync-conflicts`)
- [ ] Google Drive OAuth upload/download, 90-day retention, JSON Replace/Merge restore
- [ ] Responsive verification on Android Mobile, iPhone, Tablet, Laptop, Desktop

