import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { AdminLayout } from "@/layouts/AdminLayout";
import { AdminDashboardPage } from "@/pages/admin/AdminDashboardPage";
import { AdminCustomersPage } from "@/pages/admin/AdminCustomersPage";
import { AdminCustomerDetailPage } from "@/pages/admin/AdminCustomerDetailPage";
import { AdminLedgersPage } from "@/pages/admin/AdminLedgersPage";
import { AdminPeerTransferPage } from "@/pages/admin/AdminPeerTransferPage";
import { AdminStatementsPage } from "@/pages/admin/AdminStatementsPage";
import { AdminTransfersPage } from "@/pages/admin/AdminTransfersPage";
import { AdminTransfersQueuePage } from "@/pages/admin/AdminTransfersQueuePage";
import { AdminVaultsPage } from "@/pages/admin/AdminVaultsPage";
import { AdminInventoryPage } from "@/pages/admin/AdminInventoryPage";
import { AdminExpensesPage } from "@/pages/admin/AdminExpensesPage";
import { AdminPartnersPage } from "@/pages/admin/AdminPartnersPage";
import { AdminRatesPage } from "@/pages/admin/AdminRatesPage";
import { AdminGlPage } from "@/pages/admin/AdminGlPage";
import { AdminReportsPage } from "@/pages/admin/AdminReportsPage";
import { AdminSettingsPage } from "@/pages/admin/AdminSettingsPage";
import { StaffSetPinPage } from "@/pages/dev/StaffSetPinPage";
import { BranchLayout } from "@/layouts/BranchLayout";
import { CustomerLayout } from "@/layouts/CustomerLayout";
import {
  CustomerActivatePage,
  CustomerForgotPasswordPage,
  CustomerLoginPage,
  CustomerResetPasswordPage,
} from "@/pages/my/AuthPages";
import { CustomerDashboardPage } from "@/pages/my/CustomerDashboardPage";
import { CustomerStatementsPage } from "@/pages/my/CustomerStatementsPage";
import { CustomerTrackingPage } from "@/pages/my/CustomerTrackingPage";
import { CustomerBeneficiariesPage } from "@/pages/my/CustomerBeneficiariesPage";
import { CustomerProfilePage } from "@/pages/my/CustomerProfilePage";
import { MailboxPage } from "@/pages/dev/MailboxPage";
import {
  ClosingPage,
  CustomersPage,
  DashboardPage,
  ExpensesPage,
  FaxesPage,
  LedgersPage,
  RatesPage,
  ReportsPage,
  TransfersPage,
  VaultPage,
} from "@/pages/branch";
import { DesignSystemPage } from "@/pages/dev/DesignSystem";
import { DemoGuidePage } from "@/pages/dev/DemoGuide";

export function App() {
  return (
    <TooltipProvider delayDuration={200}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/branch/dashboard" replace />} />
          <Route path="/branch" element={<BranchLayout />}>
            <Route index element={<Navigate to="/branch/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="customers" element={<CustomersPage />} />
            <Route path="ledgers" element={<LedgersPage />} />
            <Route path="transfers" element={<TransfersPage />} />
            <Route path="vault" element={<VaultPage />} />
            <Route path="closing" element={<ClosingPage />} />
            <Route path="expenses" element={<ExpensesPage />} />
            <Route path="faxes" element={<FaxesPage />} />
            <Route path="rates" element={<RatesPage />} />
            <Route path="reports" element={<ReportsPage />} />
          </Route>
          <Route path="/my/login" element={<CustomerLoginPage />} />
          <Route path="/my/activate" element={<CustomerActivatePage />} />
          <Route path="/my/forgot" element={<CustomerForgotPasswordPage />} />
          <Route path="/my/reset" element={<CustomerResetPasswordPage />} />
          <Route path="/my" element={<CustomerLayout />}>
            <Route index element={<Navigate to="/my/dashboard" replace />} />
            <Route path="dashboard" element={<CustomerDashboardPage />} />
            <Route path="statements" element={<CustomerStatementsPage />} />
            <Route path="tracking" element={<CustomerTrackingPage />} />
            <Route path="beneficiaries" element={<CustomerBeneficiariesPage />} />
            <Route path="profile" element={<CustomerProfilePage />} />
          </Route>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="customers" element={<AdminCustomersPage />} />
            <Route path="customers/:id" element={<AdminCustomerDetailPage />} />
            <Route path="ledgers" element={<AdminLedgersPage />} />
            <Route path="ledgers/peer-transfer" element={<AdminPeerTransferPage />} />
            <Route path="ledgers/statements" element={<AdminStatementsPage />} />
            <Route path="transfers" element={<AdminTransfersPage />} />
            <Route path="transfers/queue" element={<AdminTransfersQueuePage />} />
            <Route path="vaults" element={<AdminVaultsPage />} />
            <Route path="inventory" element={<AdminInventoryPage />} />
            <Route path="expenses" element={<AdminExpensesPage />} />
            <Route path="partners" element={<AdminPartnersPage />} />
            <Route path="rates" element={<AdminRatesPage />} />
            <Route path="gl" element={<AdminGlPage />} />
            <Route path="accounting" element={<AdminGlPage />} />
            <Route path="reports" element={<AdminReportsPage />} />
            <Route path="system" element={<AdminSettingsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>
          <Route path="/dev/design-system" element={<DesignSystemPage />} />
          <Route path="/dev/demo-guide" element={<DemoGuidePage />} />
          <Route path="/dev/mailbox" element={<MailboxPage />} />
          <Route path="/staff/set-pin" element={<StaffSetPinPage />} />
          <Route path="*" element={<Navigate to="/branch/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </TooltipProvider>
  );
}

export default App;
