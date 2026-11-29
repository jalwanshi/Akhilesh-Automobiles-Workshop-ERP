# Future Upgrade Roadmap

> **Scope Notice:** All items listed below are **optional future enhancements** outside the current Phase 0–22 scope. None of these features are currently implemented or promised in the delivered v1.0 release.

---

## 1. Hardware Barcode / QR Scanner Integration
- USB/Bluetooth handheld barcode scanner support in **Inventory** and **Job Card Spare Parts** selection for faster SKU lookup.

## 2. Customer-Facing Service Portal
- Read-only customer portal where vehicle owners can check live Job Card status (`In Progress`, `Washing`, `Ready`), download past invoices, and view next service due dates.

## 3. Automated SMS / WhatsApp Business API Integration
- Server-side Cloud Functions (requires Firebase Blaze plan + Meta WhatsApp Business API / DLT-registered SMS gateway) for automated job-ready and service-due alerts without manual click-to-chat.

## 4. Advanced Analytics & Forecasting
- Seasonal demand forecasting for fast-moving spare parts, mechanic productivity metrics, and service-bay utilization charts.

## 5. Multi-Branch Support
- Branch-scoped Firestore data isolation (`branchId`), inter-branch stock transfers, and consolidated multi-workshop P&L reporting.

## 6. Multi-User / Role-Based Staff Access
- Custom Firebase Auth claims (`owner`, `manager`, `mechanic`, `cashier`) with granular UI and Firestore security rules per role.

## 7. Dedicated Mobile Application
- Native or cross-platform mobile companion app (Android / iOS) with push notifications and camera-based bike inspection photos.

