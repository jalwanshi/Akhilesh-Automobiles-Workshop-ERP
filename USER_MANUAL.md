# Akhilesh Automobiles — Owner User Manual

This guide explains how to use the **Akhilesh Automobiles Workshop Management ERP** in simple, everyday English.

---

## 1. Login & Security PIN

1. Open the ERP web address in Chrome, Safari, or Edge.
2. Enter your owner email (`akhilesnishad0080@gmail.com`) and password, then click **Sign In**.
   - Tick **Remember this device** if you are on your personal shop laptop or phone.
   - If you forget your password, click **Forgot Password** to receive a reset email.
3. **6-Digit PIN Lock:** After 15 minutes of inactivity, the screen locks automatically. Enter your 6-digit PIN to unlock.
   - If you enter the wrong PIN 5 times, the screen locks for 5 minutes for safety.
   - You can set or change your PIN and password anytime under **Settings → Security**.

---

## 2. Dashboard

- The **Dashboard** (`/`) is your daily control center.
- Use the date filter at the top (**Today**, **Yesterday**, **This Week**, **This Month**, **Last Month**, **This Year**, or **Custom Range**) to see live figures.
- You can view Today's Revenue, Collections, Expenses, Active Job Cards, Pending Deliveries, Low Stock Alerts, Overdue Payments, and Daily Targets.
- Once per day, a **Daily Summary** popup gives you a quick snapshot of yesterday/today's workshop status.

---

## 3. Create Customer & Add Bike

1. Go to **Customers** (`/customers`) and click **Add Customer**.
2. Enter the customer's **Full Name**, **10-digit Mobile Number** (duplicate mobile numbers are blocked), and optional **Address** / **Opening Balance**.
3. Click **Save**.
4. Open the customer's profile (`/customers/:id`) and click **Add Bike** to link one or more motorcycles:
   - Enter **Registration Number** (for example, `UP45AB1234`), **Brand**, **Model**, and optional **Chassis/Engine No.**.
   - Duplicate registration numbers are automatically prevented.

---

## 4. Create Job Card (7-Step Wizard)

1. Click **New Job Card** from the Dashboard or **Job Cards** (`/job-cards/new`).
2. Follow the 7 steps:
   - **Step 1 – Select Customer:** Search by name or mobile, or create a new customer inline.
   - **Step 2 – Select Bike:** Pick the bike (a bike can only have **1 active Job Card** at a time).
   - **Step 3 – Receiving Condition:** Record odometer reading, fuel level, accessories received, and customer complaints.
   - **Step 4 – Select Work:** Add predefined services, washing packages, or custom jobs.
   - **Step 5 – Labour Charges:** Enter item-wise or combined labour charges.
   - **Step 6 – Spare Parts:** Pick parts from Inventory (warns if stock is low).
   - **Step 7 – Final Review:** Check totals and click **Create Job Card**.
3. The system assigns a sequential number like `AA-2026-0001`.

---

## 5. Update Job Card Status

1. Go to **Job Cards** (`/job-cards`). You can switch between **Kanban Board** and **Table View**, or use **Advanced Filters**.
2. Open a Job Card (`/job-cards/:id`) and move it through the workflow:
   `Received` → `Pending` → `In Progress` → `Washing` → `Ready` → `Delivered` (or `Cancelled`).
3. When parts are used on a Job Card, inventory stock is deducted automatically (washing chemicals are deducted manually in Inventory when needed).

---

## 6. Generate Invoice

1. From a Job Card detail page, click **Generate Invoice** (or go to **Billing** `/billing`).
2. By default, invoices are **Non-GST**. (If you enable GST in **Settings → GST**, a valid GSTIN and legal business name are required first.)
3. Open the invoice (`/billing/invoices/:id`) to preview, **Download PDF**, or **Print**.
4. Click **Finalize Invoice** when the bill is confirmed. Once finalized, an invoice cannot be silently edited—use a **Credit Note** (`AA-CN-...`) if a correction is needed later.

---

## 7. Record Payment & Manage Outstanding Dues

1. Open an Invoice or go to **Billing → Payments**.
2. Click **Record Payment** and choose the mode:
   - `Cash`, `UPI`, `Google Pay`, `PhonePe`, `Paytm`, `Bank Transfer`, or `Udhar`.
   - Choose payment type: `Advance`, `Partial`, `Full`, or `DueCollection`.
3. A receipt (`AA-RCP-...`) is generated with PDF download, Print, and WhatsApp share.
4. If a payment entry has a mistake, click **Edit Payment** and enter a reason—original values are saved in `correctionHistory`.
5. **Outstanding Dues:** Check **Billing → Outstanding / Udhar** or the customer's profile to see unpaid balances, overdue days, and send polite WhatsApp payment reminders.

---

## 8. Deliver Bike (Including Credit / Udhar)

1. Open the Job Card when status is **Ready** and click **Deliver Bike**.
2. In the **Delivery Modal**:
   - Confirm or generate the finalized invoice.
   - Record full payment, partial payment, or **Deliver on Credit (Udhar)** if the customer will pay later.
   - Confirm owner handover and save. The Job Card moves to **Delivered**.

---

## 9. Add Inventory

1. Go to **Inventory** (`/inventory`).
2. Click **Add Product** to add spare parts, oils, tyres, batteries, accessories, or washing chemicals.
3. Fill in Product Name, Category, Unit, Purchase Price, Selling Price, Current Stock, and Minimum Stock Alert level. (SKU is auto-generated if left blank.)
4. Use **Adjust Stock** (`ManualIncrease`, `ManualDecrease`, or `DamagedExpired`) with a mandatory reason whenever you correct physical stock.
5. You can also **Import from Excel** or **Export CSV**.

---

## 10. Add Supplier & Record Purchase (Online Only)

> **Important:** Supplier creation, purchases, and supplier payments require an active **internet connection** (Online Only).

1. Go to **Suppliers** (`/suppliers`) and click **Add Supplier**. Enter Name, Mobile, optional GSTIN, and Address.
2. Open a supplier (`/suppliers/:id`) and click **Record Purchase**:
   - Enter the supplier Bill Number, Date, and products purchased with quantity and unit cost.
   - Saving increases inventory stock, updates weighted average cost, and records any immediate payment in the Cashbook.
3. Use **Pay Supplier** to settle pending supplier bills later.

---

## 11. Record Expenses, Cashbook & Daily Closing

1. Go to **Expenses & Cashbook** (`/expenses`).
2. **Add Expense:** Click **Add Expense**, select one of the 11 categories (Shop Rent, Electricity Bill, Staff Salary, Tea & Refreshments, etc.), choose `Cash`, `UPI`, or `Bank Transfer`, enter the amount and notes, and save.
3. **Cashbook:** View live **Cash**, **UPI**, and **Bank** balances separately. Every customer payment, refund, expense, and supplier payment appears automatically.
4. **Daily Closing:** At the end of the day, open the **Daily Closing** tab:
   - Review Opening Cash + Cash In − Cash Out = Expected Closing Cash.
   - Count physical cash in the drawer, enter **Actual Cash**, note any difference, and click **Confirm Daily Closing** to lock the day.

---

## 12. Reports

1. Go to **Reports** (`/reports`).
2. Choose from 15 real-data reports (Daily/Weekly/Monthly/Yearly Sales, Service Revenue, Expenses, Profit & Loss, Customer History, Inventory, Supplier Purchase, Outstanding/Udhar, Payment Mode, Rework, Returns, Refunds).
3. Filter by date range, customer, service, product, supplier, payment mode, or status.
4. Export any report as **PDF**, **Excel**, **CSV**, or **Print**.

---

## 13. WhatsApp Sharing

- Look for the **Share on WhatsApp** button on Job Cards, Invoices, Payment Receipts, Service Reminders, and Outstanding Dues.
- Clicking it opens a modal where you can review or edit the message before opening WhatsApp (`wa.me`) to send it manually.

---

## 14. Backup & Restore

- Go to **Backups** (`/backups`).
- **Manual JSON Backup:** Click **Download JSON Backup** to save a complete copy of your business data to your computer/phone.
- **Google Drive Backup:** Click **Connect Google Drive** and authorize with your Google account to upload backups to your Drive folder (keeps at least 3 backups and cleans up files older than 90 days).
- **Restore:** Upload a verified `.json` backup file and choose **Merge** (add missing records) or **Replace** (full restore). The system downloads a **safety backup** first before restoring.

---

## 15. Offline Usage & Sync Conflicts

- If the shop internet disconnects, you can still view synced Customers, Bikes, Job Cards, Inventory, and Reports, and create/update Customers, Bikes, Job Cards, Invoices, Payments, Expenses, and Inventory adjustments.
- A status pill in the top bar shows **Offline** and the number of **Pending** items.
- When internet returns, pending changes sync automatically.
- If two devices edited the same record offline, go to **Sync Center** (`/sync-conflicts`) to compare **Local** vs **Cloud** versions side by side and choose **Keep Local**, **Keep Server**, or **Merge**.

