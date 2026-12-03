import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { BranchLayout } from "@/layouts/BranchLayout";
import {
  CashVaultPage,
  CustomersPage,
  DailyClosePage,
  DashboardPage,
  ExpensesPage,
  HawalaPage,
  LoansPage,
  ReportsPage,
  SwapsPage,
  TransactionsPage,
} from "@/pages/branch";
import { DesignSystemPage } from "@/pages/dev/DesignSystem";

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
            <Route path="transactions" element={<TransactionsPage />} />
            <Route path="hawala" element={<HawalaPage />} />
            <Route path="swaps" element={<SwapsPage />} />
            <Route path="loans" element={<LoansPage />} />
            <Route path="cash-vault" element={<CashVaultPage />} />
            <Route path="expenses" element={<ExpensesPage />} />
            <Route path="daily-close" element={<DailyClosePage />} />
            <Route path="reports" element={<ReportsPage />} />
          </Route>
          <Route path="/dev/design-system" element={<DesignSystemPage />} />
          <Route path="*" element={<Navigate to="/branch/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </TooltipProvider>
  );
}

export default App;
