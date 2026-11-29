# UI DESIGN SYSTEM
## Akhilesh Automobiles Workshop ERP

**Aesthetic Direction:** Precision Industrial Motorcycle Workshop — high-contrast, legible in bright garage/sunlight conditions, clean, zero-clutter, no generic SaaS gradients.

---

## 1. Brand Color Tokens

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--brand-yellow` | `#F5C400` | Primary accents, active nav indicators, primary CTAs (with black text), logo highlight |
| `--brand-yellow-hover` | `#D9AD00` | Hover state for primary yellow buttons |
| `--brand-black` | `#171717` | Primary text (light mode), sidebar/header dark anchors, high-contrast badges |
| `--brand-white` | `#FFFFFF` | Card surfaces (light mode), printable invoice backgrounds |
| `--neutral-50` to `--neutral-900` | `#FAFAFA` – `#171717` | Borders, muted backgrounds, table stripes, dark-mode surfaces |
| `--status-success` | `#16A34A` | Paid, Delivered, Synced, Positive profit |
| `--status-warning` | `#D97706` | Pending, Low Stock, Partial Payment, Offline queue |
| `--status-danger` | `#DC2626` | Overdue, Cancelled, Negative Stock, Sync Conflict |
| `--status-info` | `#2563EB` | In Progress, Washing, Informational alerts |

- **Light Mode (Default):** `#F8F9FA` canvas, `#FFFFFF` cards, `#171717` text, `#F5C400` accents.
- **Dark Mode:** `#111111` canvas, `#1C1C1E` cards, `#F5F5F5` text, `#F5C400` accents.
- **Printable Invoices/Receipts:** Always forced to `#FFFFFF` background with `#171717` ink-efficient borders and `#F5C400` accent header bar.

---

## 2. Typography & Spacing

- **Primary Font:** `Inter`, system-ui, -apple-system, sans-serif (clean, fast, zero external font blocking if offline).
- **Hindi Support:** System Devanagari fallback (`Noto Sans Devanagari`, `Kohinoor Devanagari`).
- **Tabular Numbers:** `font-variant-numeric: tabular-nums` applied to all currency (`₹`), odometer (`KM`), registration numbers, and table columns.
- **Spacing Scale:** 4px base grid (`4, 8, 12, 16, 24, 32, 48px`).
- **Touch Targets:** Minimum `44px × 44px` on all mobile buttons, bottom nav items, and form controls.

---

## 3. Responsive Layout Shell

- **Desktop (`>= 1024px`):**
  - Collapsible left sidebar (`256px` expanded / `72px` collapsed) with 11 core modules.
  - Sticky top header (`64px`): Business Logo, Global Search (`Cmd/Ctrl+K`), Online/Offline + Pending Sync pill, Theme switch, EN/HI toggle, Notifications bell, Owner menu (Lock PIN / Logout).
- **Mobile (`< 1024px`):**
  - Compact top header with Logo, Search icon, Sync status, Notifications.
  - Fixed Bottom Navigation (4–5 high-frequency actions: Dashboard, Job Cards, New Job, Billing, More Drawer).
  - Slide-out Drawer for remaining modules (Inventory, Suppliers, Expenses, Reports, Backups, Settings).

---

## 4. Core Reusable Component Library (`src/components/`)

- **Primitives:** `Button` (primary-yellow, secondary-dark, outline, ghost, danger), `Input`, `Select`, `Textarea`, `Checkbox`, `Switch`, `Badge`, `Card`.
- **Feedback:** `Toast`, `ConfirmDialog` (with destructive confirmation), `Skeleton`, `EmptyState`, `ErrorBoundary`.
- **Overlays:** `Modal`, `Drawer` (mobile-friendly slide-over).
- **Data:** `ResponsiveTable` (renders table on desktop, stacked cards on mobile), `Pagination` (default 50 items), `PageHeader` (title, breadcrumbs, primary action).

