import { Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { ProtectedRoute } from './ProtectedRoute';
import { LoginPage } from '@/features/auth/LoginPage';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { CustomersPage } from '@/features/customers/CustomersPage';
import { CustomerProfilePage } from '@/features/customers/CustomerProfilePage';
import { JobCardsPage } from '@/features/jobCards/JobCardsPage';
import { JobCardWizardPage } from '@/features/jobCards/JobCardWizardPage';
import { JobCardDetailPage } from '@/features/jobCards/JobCardDetailPage';
import { BillingPage } from '@/features/billing/BillingPage';
import { InvoiceDetailPage } from '@/features/billing/InvoiceDetailPage';
import { PublicBillPage } from '@/features/billing/PublicBillPage';
import { InventoryPage } from '@/features/inventory/InventoryPage';
import { SuppliersPage } from '@/features/suppliers/SuppliersPage';
import { SupplierDetailPage } from '@/features/suppliers/SupplierDetailPage';
import { ExpensesAndCashbookPage } from '@/features/expenses/ExpensesAndCashbookPage';
import { ReportsPage } from '@/features/reports/ReportsPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';
import { ReturnsReworkPage } from '@/features/returns/ReturnsReworkPage';
import { SyncCenterPage } from '@/features/offline/SyncCenterPage';
import { BackupsPage } from '@/features/backups/BackupsPage';
import { SettingsPage } from '@/features/settings/SettingsPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/bill/:token" element={<PublicBillPage />} />

      <Route element={<ProtectedRoute />}>
        <Route
          path="/"
          element={
            <AppShell>
              <DashboardPage />
            </AppShell>
          }
        />
        <Route
          path="/job-cards"
          element={
            <AppShell>
              <JobCardsPage />
            </AppShell>
          }
        />
        <Route
          path="/job-cards/new"
          element={
            <AppShell>
              <JobCardWizardPage />
            </AppShell>
          }
        />
        <Route
          path="/job-cards/:id"
          element={
            <AppShell>
              <JobCardDetailPage />
            </AppShell>
          }
        />
        <Route
          path="/job-cards/:id/edit"
          element={
            <AppShell>
              <JobCardWizardPage />
            </AppShell>
          }
        />
        <Route
          path="/customers"
          element={
            <AppShell>
              <CustomersPage />
            </AppShell>
          }
        />
        <Route
          path="/customers/:id"
          element={
            <AppShell>
              <CustomerProfilePage />
            </AppShell>
          }
        />
        <Route
          path="/inventory"
          element={
            <AppShell>
              <InventoryPage />
            </AppShell>
          }
        />
        <Route
          path="/suppliers"
          element={
            <AppShell>
              <SuppliersPage />
            </AppShell>
          }
        />
        <Route
          path="/suppliers/:id"
          element={
            <AppShell>
              <SupplierDetailPage />
            </AppShell>
          }
        />
        <Route
          path="/billing"
          element={
            <AppShell>
              <BillingPage />
            </AppShell>
          }
        />
        <Route
          path="/billing/invoices/:id"
          element={
            <AppShell>
              <InvoiceDetailPage />
            </AppShell>
          }
        />
        <Route
          path="/expenses"
          element={
            <AppShell>
              <ExpensesAndCashbookPage />
            </AppShell>
          }
        />
        <Route
          path="/reports"
          element={
            <AppShell>
              <ReportsPage />
            </AppShell>
          }
        />
        <Route
          path="/notifications"
          element={
            <AppShell>
              <NotificationsPage />
            </AppShell>
          }
        />
        <Route
          path="/returns"
          element={
            <AppShell>
              <ReturnsReworkPage />
            </AppShell>
          }
        />
        <Route
          path="/sync-conflicts"
          element={
            <AppShell>
              <SyncCenterPage />
            </AppShell>
          }
        />
        <Route
          path="/backups"
          element={
            <AppShell>
              <BackupsPage />
            </AppShell>
          }
        />
        <Route
          path="/settings"
          element={
            <AppShell>
              <SettingsPage />
            </AppShell>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
