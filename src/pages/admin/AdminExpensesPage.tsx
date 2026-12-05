import { useEffect, useMemo, useState } from "react";
import Decimal from "decimal.js";
import { CheckCircle2, FileText, Plus } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  ConfirmDialog,
  CurrencyChip,
  EmptyState,
  ErrorState,
  MoneyDisplay,
  PageHeader,
  PinPrompt,
  RecordExpenseModal,
  SectionCard,
  StatusPill,
  TimeframeFilter,
  type TimeframeValue,
} from "@/components/sarafi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { createMoney } from "@/lib/money";
import {
  EXPENSE_CATEGORY_LIST,
  type ExpenseRecord,
} from "@/mock/expenses";
import { useExpensesStore } from "@/stores/expensesStore";
import { useHqRoleStore } from "@/stores/hqRoleStore";

export function AdminExpensesPage() {
  const [searchParams] = useSearchParams();
  const isEmptyMode = searchParams.get("empty") === "1";
  const isErrorMode = searchParams.get("error") === "1";

  const [loading, setLoading] = useState(!(isEmptyMode || isErrorMode));
  useEffect(() => {
    if (isEmptyMode || isErrorMode) {
      setLoading(false);
      return;
    }
    const t = setTimeout(() => setLoading(false), 380);
    return () => clearTimeout(t);
  }, [isEmptyMode, isErrorMode]);

  const locationFilter = useHqRoleStore((s) => s.locationFilter);
  const hqRole = useHqRoleStore((s) => s.role);
  const hqActor = `${hqRole} (HQ)`;

  const expenses = useExpensesStore((s) => s.expenses);
  const resolveExpenseHq = useExpensesStore((s) => s.resolveExpenseHq);

  const [timeframe, setTimeframe] = useState<TimeframeValue>({ preset: "All Records" });
  const [activeTab, setActiveTab] = useState<"operating" | "bank_fees">(
    "operating",
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [recordOpen, setRecordOpen] = useState(false);
  const [approveTarget, setApproveTarget] = useState<ExpenseRecord | null>(
    null,
  );
  const [approveConfirmOpen, setApproveConfirmOpen] = useState(false);
  const [approvePinOpen, setApprovePinOpen] = useState(false);
  const [docViewerTarget, setDocViewerTarget] = useState<ExpenseRecord | null>(
    null,
  );

  const scopedExpenses = useMemo(() => {
    if (isEmptyMode) return [];
    return expenses.filter((e) => {
      if (
        locationFilter !== "All Locations" &&
        e.branchId !== locationFilter
      ) {
        return false;
      }
      const isBankFee = e.category === "Bank Fee";
      if (activeTab === "operating" && isBankFee) return false;
      if (activeTab === "bank_fees" && !isBankFee) return false;
      if (categoryFilter !== "all" && e.category !== categoryFilter) {
        return false;
      }
      if (sourceFilter !== "all" && e.sourceType !== sourceFilter) {
        return false;
      }
      if (statusFilter !== "all" && e.status !== statusFilter) return false;
      return true;
    });
  }, [
    isEmptyMode,
    expenses,
    locationFilter,
    activeTab,
    categoryFilter,
    sourceFilter,
    statusFilter,
  ]);

  const totalsByCurrency = useMemo(() => {
    const sums: Record<CurrencyCode, Decimal> = {
      AED: new Decimal(0),
      PKR: new Decimal(0),
      SAR: new Decimal(0),
    };
    for (const e of scopedExpenses) {
      if (e.status === "HQ Rejected" || e.status === "Reversed") continue;
      sums[e.amount.currency] = sums[e.amount.currency].add(e.amount.amount);
    }
    return CURRENCY_CODES.map((c) => ({
      currency: c,
      total: createMoney(sums[c].toFixed(2), c),
    }));
  }, [scopedExpenses]);

  if (isErrorMode) {
    return (
      <div className="space-y-6" data-testid="hq-expenses-page">
        <PageHeader
          title="HQ-11 · Business Expenses & Bank Charges"
          description="All-branch operating expenses, bank fees, and major-expense HQ approvals."
        />
        <ErrorState
          title="Unable to load HQ Expenses & Bank Charges"
          description="Simulated network error (?error=1)."
          onRetry={() => window.location.assign("/admin/expenses")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="hq-expenses-page">
      <PageHeader
        title="HQ-11 · Business Expenses & Bank Charges"
        description="Consolidated cost records across all branches (AED, PKR, and SAR kept strictly separate). Approving major expenses syncs with the HQ Approvals Inbox and BR-07."
        actions={
          <div className="flex items-center gap-2">
            <TimeframeFilter value={timeframe} onChange={setTimeframe} />
            <Button
              type="button"
              size="sm"
              className="gap-1.5"
              onClick={() => setRecordOpen(true)}
              data-testid="hq-record-expense-btn"
            >
              <Plus className="h-4 w-4" />
              Record Expense / Bank Charge
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <Tabs
          value={activeTab}
          onValueChange={(v) =>
            setActiveTab(v as "operating" | "bank_fees")
          }
        >
          <TabsList>
            <TabsTrigger value="operating">
              Branch Operating Expenses
            </TabsTrigger>
            <TabsTrigger value="bank_fees">
              Bank &amp; Transaction Charges
            </TabsTrigger>
          </TabsList>

          <TabsContent value={activeTab} className="space-y-4 pt-3">
            {/* Section 1: Totals per currency separate */}
            <SectionCard
              title="1. Total Expenses Summary (Per Currency — Never Combined)"
              description="Cost records only (no profit figures)."
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {totalsByCurrency.map((row) => (
                  <Card
                    key={row.currency}
                    data-testid={`hq11-total-${row.currency}`}
                  >
                    <CardContent className="p-4 flex items-center justify-between">
                      <CurrencyChip currency={row.currency} />
                      <MoneyDisplay value={row.total} className="text-base font-bold" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            </SectionCard>

            {/* Section 2: Filters */}
            <SectionCard title="2. Filters">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Select
                  value={categoryFilter}
                  onValueChange={setCategoryFilter}
                >
                  <SelectTrigger aria-label="Category filter">
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {EXPENSE_CATEGORY_LIST.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={sourceFilter} onValueChange={setSourceFilter}>
                  <SelectTrigger aria-label="Payment Source filter">
                    <SelectValue placeholder="All Payment Sources" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Payment Sources</SelectItem>
                    <SelectItem value="drawer">Counter Drawer</SelectItem>
                    <SelectItem value="main_safe">Main Vault Safe</SelectItem>
                    <SelectItem value="bank">Branch Bank Account</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger aria-label="Approval Status filter">
                    <SelectValue placeholder="All Statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="Posted">Posted</SelectItem>
                    <SelectItem value="Pending HQ approval">
                      Pending HQ approval
                    </SelectItem>
                    <SelectItem value="HQ Approved">HQ Approved</SelectItem>
                    <SelectItem value="HQ Rejected">HQ Rejected</SelectItem>
                    <SelectItem value="Reversed">Reversed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </SectionCard>

            {/* Section 3: Expenses Table */}
            <SectionCard
              title="3. All-Branch Cost Records"
              description="Includes branch operating expenses and wire bank fees from BR-07."
            >
              {scopedExpenses.length === 0 ? (
                <EmptyState
                  title="No matching expenses or charges"
                  description="Adjust filters or record a new expense."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {scopedExpenses.map((e) => (
                    <div
                      key={e.id}
                      data-testid={`hq11-row-${e.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2.5"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-medium">{e.id}</span>
                          <Badge variant="outline">{e.branchId}</Badge>
                          <Badge variant="secondary">{e.category}</Badge>
                          <span className="font-medium">{e.description}</span>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {e.dateIso} {e.timeLabel} · Source: {e.sourceLabel} ·
                          Recorded by {e.recordedBy}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <MoneyDisplay value={e.amount} />
                        <StatusPill preset={e.status} />
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs gap-1"
                          onClick={() => setDocViewerTarget(e)}
                        >
                          <FileText className="h-3 w-3" />
                          Doc
                        </Button>
                        {e.status === "Pending HQ approval" ? (
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 px-2 text-xs gap-1"
                            onClick={() => {
                              setApproveTarget(e);
                              setApproveConfirmOpen(true);
                            }}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Approve Major
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </TabsContent>
        </Tabs>
      )}

      <RecordExpenseModal
        open={recordOpen}
        onOpenChange={setRecordOpen}
        allowBranchSelection
        actorTag={hqActor}
      />

      <ConfirmDialog
        open={approveConfirmOpen}
        onOpenChange={setApproveConfirmOpen}
        title="Approve Major Expense"
        description={
          approveTarget
            ? `Approve ${approveTarget.id} (${approveTarget.amount.currency} ${approveTarget.amount.amount}) for ${approveTarget.branchId}? This deducts ${approveTarget.sourceLabel} and removes it from the HQ Approvals Inbox.`
            : ""
        }
        confirmLabel="Proceed to HQ PIN"
        onConfirm={() => {
          setApproveConfirmOpen(false);
          setApprovePinOpen(true);
        }}
      />

      <PinPrompt
        open={approvePinOpen}
        onOpenChange={setApprovePinOpen}
        variant="HQ PIN"
        title="HQ PIN — Approve Major Expense"
        reason={
          approveTarget
            ? `Approve ${approveTarget.id} (${approveTarget.amount.currency} ${approveTarget.amount.amount}).`
            : ""
        }
        onVerified={() => {
          if (!approveTarget) return;
          const res = resolveExpenseHq(
            approveTarget.id,
            "approve",
            `Approved by ${hqActor} on HQ-11`,
          );
          if (res.ok) {
            toast.success(`${approveTarget.id} approved by HQ`);
          } else {
            toast.error(res.error);
          }
          setApproveTarget(null);
        }}
      />

      <Dialog
        open={Boolean(docViewerTarget)}
        onOpenChange={(o) => !o && setDocViewerTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Document Viewer — {docViewerTarget?.id}
            </DialogTitle>
            <DialogDescription>
              Attachment placeholder for branch expense / bank charge voucher.
            </DialogDescription>
          </DialogHeader>
          {docViewerTarget ? (
            <div className="rounded border border-dashed border-border bg-muted/30 p-6 text-center text-xs space-y-1">
              <FileText className="h-8 w-8 mx-auto text-muted-foreground" />
              <p className="font-medium">
                {docViewerTarget.receiptFileName ??
                  `${docViewerTarget.id}-voucher.pdf`}
              </p>
              <p className="text-muted-foreground">
                {docViewerTarget.branchId} · {docViewerTarget.amount.currency}{" "}
                {docViewerTarget.amount.amount} · {docViewerTarget.description}
              </p>
            </div>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDocViewerTarget(null)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
