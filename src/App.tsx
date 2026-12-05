import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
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
import {
  CustomerBeneficiariesPlaceholderPage,
  CustomerProfilePlaceholderPage,
  CustomerTrackingPlaceholderPage,
} from "@/pages/my/CustomerPlaceholderPages";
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
            <Route path="tracking" element={<CustomerTrackingPlaceholderPage />} />
            <Route path="beneficiaries" element={<CustomerBeneficiariesPlaceholderPage />} />
            <Route path="profile" element={<CustomerProfilePlaceholderPage />} />
          </Route>
          <Route path="/dev/design-system" element={<DesignSystemPage />} />
          <Route path="/dev/demo-guide" element={<DemoGuidePage />} />
          <Route path="/dev/mailbox" element={<MailboxPage />} />
          <Route path="*" element={<Navigate to="/branch/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </TooltipProvider>
  );
}

export default App;
