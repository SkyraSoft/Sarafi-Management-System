import { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { BRAND_CONFIG } from "@/config/brand";
import { LandingPage } from "@/pages/dev/LandingPage";

const AdminLayout = lazy(() =>
  import("@/layouts/AdminLayout").then((m) => ({ default: m.AdminLayout })),
);
const AdminDashboardPage = lazy(() =>
  import("@/pages/admin/AdminDashboardPage").then((m) => ({
    default: m.AdminDashboardPage,
  })),
);
const AdminCustomersPage = lazy(() =>
  import("@/pages/admin/AdminCustomersPage").then((m) => ({
    default: m.AdminCustomersPage,
  })),
);
const AdminCustomerDetailPage = lazy(() =>
  import("@/pages/admin/AdminCustomerDetailPage").then((m) => ({
    default: m.AdminCustomerDetailPage,
  })),
);
const AdminLedgersPage = lazy(() =>
  import("@/pages/admin/AdminLedgersPage").then((m) => ({
    default: m.AdminLedgersPage,
  })),
);
const AdminPeerTransferPage = lazy(() =>
  import("@/pages/admin/AdminPeerTransferPage").then((m) => ({
    default: m.AdminPeerTransferPage,
  })),
);
const AdminStatementsPage = lazy(() =>
  import("@/pages/admin/AdminStatementsPage").then((m) => ({
    default: m.AdminStatementsPage,
  })),
);
const AdminTransfersPage = lazy(() =>
  import("@/pages/admin/AdminTransfersPage").then((m) => ({
    default: m.AdminTransfersPage,
  })),
);
const AdminTransfersQueuePage = lazy(() =>
  import("@/pages/admin/AdminTransfersQueuePage").then((m) => ({
    default: m.AdminTransfersQueuePage,
  })),
);
const AdminVaultsPage = lazy(() =>
  import("@/pages/admin/AdminVaultsPage").then((m) => ({
    default: m.AdminVaultsPage,
  })),
);
const AdminInventoryPage = lazy(() =>
  import("@/pages/admin/AdminInventoryPage").then((m) => ({
    default: m.AdminInventoryPage,
  })),
);
const AdminExpensesPage = lazy(() =>
  import("@/pages/admin/AdminExpensesPage").then((m) => ({
    default: m.AdminExpensesPage,
  })),
);
const AdminPartnersPage = lazy(() =>
  import("@/pages/admin/AdminPartnersPage").then((m) => ({
    default: m.AdminPartnersPage,
  })),
);
const AdminRatesPage = lazy(() =>
  import("@/pages/admin/AdminRatesPage").then((m) => ({
    default: m.AdminRatesPage,
  })),
);
const AdminGlPage = lazy(() =>
  import("@/pages/admin/AdminGlPage").then((m) => ({ default: m.AdminGlPage })),
);
const AdminReportsPage = lazy(() =>
  import("@/pages/admin/AdminReportsPage").then((m) => ({
    default: m.AdminReportsPage,
  })),
);
const AdminSettingsPage = lazy(() =>
  import("@/pages/admin/AdminSettingsPage").then((m) => ({
    default: m.AdminSettingsPage,
  })),
);

const BranchLayout = lazy(() =>
  import("@/layouts/BranchLayout").then((m) => ({ default: m.BranchLayout })),
);
const ClosingPage = lazy(() =>
  import("@/pages/branch").then((m) => ({ default: m.ClosingPage })),
);
const CustomersPage = lazy(() =>
  import("@/pages/branch").then((m) => ({ default: m.CustomersPage })),
);
const DashboardPage = lazy(() =>
  import("@/pages/branch").then((m) => ({ default: m.DashboardPage })),
);
const ExpensesPage = lazy(() =>
  import("@/pages/branch").then((m) => ({ default: m.ExpensesPage })),
);
const FaxesPage = lazy(() =>
  import("@/pages/branch").then((m) => ({ default: m.FaxesPage })),
);
const LedgersPage = lazy(() =>
  import("@/pages/branch").then((m) => ({ default: m.LedgersPage })),
);
const RatesPage = lazy(() =>
  import("@/pages/branch").then((m) => ({ default: m.RatesPage })),
);
const ReportsPage = lazy(() =>
  import("@/pages/branch").then((m) => ({ default: m.ReportsPage })),
);
const TransfersPage = lazy(() =>
  import("@/pages/branch").then((m) => ({ default: m.TransfersPage })),
);
const VaultPage = lazy(() =>
  import("@/pages/branch").then((m) => ({ default: m.VaultPage })),
);

const CustomerLayout = lazy(() =>
  import("@/layouts/CustomerLayout").then((m) => ({ default: m.CustomerLayout })),
);
const CustomerActivatePage = lazy(() =>
  import("@/pages/my/AuthPages").then((m) => ({ default: m.CustomerActivatePage })),
);
const CustomerForgotPasswordPage = lazy(() =>
  import("@/pages/my/AuthPages").then((m) => ({
    default: m.CustomerForgotPasswordPage,
  })),
);
const CustomerLoginPage = lazy(() =>
  import("@/pages/my/AuthPages").then((m) => ({ default: m.CustomerLoginPage })),
);
const CustomerResetPasswordPage = lazy(() =>
  import("@/pages/my/AuthPages").then((m) => ({
    default: m.CustomerResetPasswordPage,
  })),
);
const CustomerDashboardPage = lazy(() =>
  import("@/pages/my/CustomerDashboardPage").then((m) => ({
    default: m.CustomerDashboardPage,
  })),
);
const CustomerStatementsPage = lazy(() =>
  import("@/pages/my/CustomerStatementsPage").then((m) => ({
    default: m.CustomerStatementsPage,
  })),
);
const CustomerTrackingPage = lazy(() =>
  import("@/pages/my/CustomerTrackingPage").then((m) => ({
    default: m.CustomerTrackingPage,
  })),
);
const CustomerBeneficiariesPage = lazy(() =>
  import("@/pages/my/CustomerBeneficiariesPage").then((m) => ({
    default: m.CustomerBeneficiariesPage,
  })),
);
const CustomerProfilePage = lazy(() =>
  import("@/pages/my/CustomerProfilePage").then((m) => ({
    default: m.CustomerProfilePage,
  })),
);

const MailboxPage = lazy(() =>
  import("@/pages/dev/MailboxPage").then((m) => ({ default: m.MailboxPage })),
);
const DesignSystemPage = lazy(() =>
  import("@/pages/dev/DesignSystem").then((m) => ({
    default: m.DesignSystemPage,
  })),
);
const DemoGuidePage = lazy(() =>
  import("@/pages/dev/DemoGuide").then((m) => ({ default: m.DemoGuidePage })),
);
const StaffSetPinPage = lazy(() =>
  import("@/pages/dev/StaffSetPinPage").then((m) => ({
    default: m.StaffSetPinPage,
  })),
);

export function App() {
  useEffect(() => {
    document.title = BRAND_CONFIG.productName;
  }, []);

  return (
    <TooltipProvider delayDuration={200}>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Suspense
          fallback={
            <div className="p-6 text-sm text-muted-foreground">Loading…</div>
          }
        >
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/branch" element={<BranchLayout />}>
              <Route
                index
                element={<Navigate to="/branch/dashboard" replace />}
              />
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
              <Route
                path="beneficiaries"
                element={<CustomerBeneficiariesPage />}
              />
              <Route path="profile" element={<CustomerProfilePage />} />
            </Route>
            <Route path="/admin" element={<AdminLayout />}>
              <Route
                index
                element={<Navigate to="/admin/dashboard" replace />}
              />
              <Route path="dashboard" element={<AdminDashboardPage />} />
              <Route path="customers" element={<AdminCustomersPage />} />
              <Route
                path="customers/:id"
                element={<AdminCustomerDetailPage />}
              />
              <Route path="ledgers" element={<AdminLedgersPage />} />
              <Route
                path="ledgers/peer-transfer"
                element={<AdminPeerTransferPage />}
              />
              <Route
                path="ledgers/statements"
                element={<AdminStatementsPage />}
              />
              <Route path="transfers" element={<AdminTransfersPage />} />
              <Route
                path="transfers/queue"
                element={<AdminTransfersQueuePage />}
              />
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
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </TooltipProvider>
  );
}

export default App;
