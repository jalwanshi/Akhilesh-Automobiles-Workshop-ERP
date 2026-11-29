# PRODUCTION SMOKE TEST CHECKLIST
## Akhilesh Automobiles ERP

Run this verification checklist against the live `https://<site-name>.netlify.app` URL immediately after deploying and configuring Firebase + Google OAuth.

| # | Area | Verification Step | Status |
| :--- | :--- | :--- | :--- |
| 1 | **Login & Security** | Visit `/login`, sign in as `akhilesnishad0080@gmail.com`; verify unauthorized email is rejected. | `[ ] Pending Live Deploy` |
| 2 | **Routes & Refresh** | Navigate to `/job-cards`, `/customers`, `/billing`, `/settings` and hard-refresh (`F5`) — confirm no 404. | `[ ] Pending Live Deploy` |
| 3 | **Dashboard** | Verify 12 KPI cards load live Firestore data (zero fake values) and date filters update cleanly. | `[ ] Pending Live Deploy` |
| 4 | **Customer & Bike** | Create a test customer + bike; verify duplicate mobile/reg detection and Recycle Bin restore. | `[ ] Pending Live Deploy` |
| 5 | **Job Card Wizard** | Create Job Card (`AA-YYYY-0001`), verify 1-active-Job-Card-per-bike rule, status updates, and Delivery. | `[ ] Pending Live Deploy` |
| 6 | **Invoices & Payments** | Preview & finalize invoice (`AA-INV-YYYY-0001`), download PDF, record partial payment & receipt (`AA-RCP-YYYY-0001`). | `[ ] Pending Live Deploy` |
| 7 | **Inventory & Suppliers** | Add product, record online-only purchase, verify weighted avg cost update, confirm purchase blocked when offline. | `[ ] Pending Live Deploy` |
| 8 | **Expenses & Closing** | Add expense, verify Cashbook balance, preview Daily Closing. | `[ ] Pending Live Deploy` |
| 9 | **Reports & Exports** | Run Profit & Loss + Sales reports; export PDF, Excel, CSV and confirm totals match screen. | `[ ] Pending Live Deploy` |
| 10 | **Offline & Backup** | Toggle offline in DevTools, create customer/expense, reconnect & verify sync; download JSON backup & test Google Drive auth. | `[ ] Pending Live Deploy` |

