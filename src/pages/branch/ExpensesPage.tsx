import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import Decimal from "decimal.js";
import { Plus, RotateCcw } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  CurrencyChip,
  DataTable,
  MoneyDisplay,
  PageHeader,
  PinPrompt,
  SectionCard,
  StatusPill,
  type TimeframeValue,
} from "@/components/sarafi";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import { CURRENCY_CODES } from "@/config/currencies";
import { createMoney, type Money } from "@/lib/money";
import {
  EXPENSE_CATEGORY_LIST,
  type ExpenseCategory,
  type ExpenseRecord,
  type ExpenseSourceType,
  type ExpenseStatus,
} from "@/mock/expenses";
import { getBranchTodayIso, offsetDateIso } from "@/mock/loans";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useExpensesStore } from "@/stores/expensesStore";
import { useModalStore } from "@/stores/modalStore";
import { useRoleStore } from "@/stores/roleStore";
import { useTimeframeStore } from "@/stores/timeframeStore";
import { useWireStore } from "@/stores/wireStore";

type CombinedExpenseRow =
  | {
      kind: "expense";
      id: string;
      dateIso: string;
      timeLabel: string;
      category: ExpenseCategory;
      description: string;
      sourceType: ExpenseSourceType;
      sourceLabel: string;
      amount: Money;
      receiptLabel: string;
      status: ExpenseStatus;
      raw: ExpenseRecord;
    }
  | {
      kind: "wire_fee";
      id: string;
      dateIso: string;
      timeLabel: string;
      category: "Bank Fee";
      description: string;
      sourceType: "bank";
      sourceLabel: string;
      amount: Money;
      receiptLabel: string;
      status: "Posted";
      wireId: string;
    };

function resolveWireDateIso(
  dispatchedAt: string | undefined,
  branchId: BranchId,
): string {
  const today = getBranchTodayIso(branchId);
  if (!dispatchedAt) return today;
  if (dispatchedAt.startsWith("Yesterday")) {
    return offsetDateIso(branchId, -1);
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(dispatchedAt)) {
    return dispatchedAt.slice(0, 10);
  }
  return today;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function matchesTimeframe(
  dateIso: string,
  branchId: BranchId,
  tf: TimeframeValue,
): boolean {
  const today = getBranchTodayIso(branchId);
  switch (tf.preset) {
    case "All Records":
      return true;
    case "Today":
      return dateIso === today;
    case "Yesterday":
      return dateIso === offsetDateIso(branchId, -1);
    case "This Week": {
      const start = offsetDateIso(branchId, -6);
      return dateIso >= start && dateIso <= today;
    }
    case "This Month":
      return dateIso.slice(0, 7) === today.slice(0, 7);
    case "This Quarter": {
      const month = Number(today.slice(5, 7));
      const qStartMonth = Math.floor((month - 1) / 3) * 3 + 1;
      const qStart = `${today.slice(0, 4)}-${String(qStartMonth).padStart(2, "0")}-01`;
      return dateIso >= qStart && dateIso <= today;
    }
    case "This Year":
      return dateIso.slice(0, 4) === today.slice(0, 4);
    case "Custom Date":
      return tf.customDate ? dateIso === toIsoDate(tf.customDate) : true;
    case "Custom Duration": {
      const from = tf.customRange?.from
        ? toIsoDate(tf.customRange.from)
        : undefined;
      const to = tf.customRange?.to ? toIsoDate(tf.customRange.to) : undefined;
      if (from && dateIso < from) return false;
      if (to && dateIso > to) return false;
      return true;
    }
  }
}

export function ExpensesPage() {
  const [searchParams] = useSearchParams();
  const isDevQuery = searchParams.get("dev") === "1";

  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const branch = BRANCH_REGISTRY[activeBranchId];
  const role = useRoleStore((s) => s.role);
  const timeframe = useTimeframeStore((s) => s.timeframe);
  const openCounterModal = useModalStore((s) => s.openCounterModal);

  const expenses = useExpensesStore((s) => s.expenses);
  const reverseExpense = useExpensesStore((s) => s.reverseExpense);
  const resolveExpenseHq = useExpensesStore((s) => s.resolveExpenseHq);
  const wireItems = useWireStore((s) => s.items);

  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [currencyFilter, setCurrencyFilter] = useState<string>("All");
  const [sourceFilter, setSourceFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Reversal modal state
  const [reverseTarget, setReverseTarget] = useState<ExpenseRecord | null>(null);
  const [reverseReason, setReverseReason] = useState("");
  const [reversePinOpen, setReversePinOpen] = useState(false);

  const todayIso = getBranchTodayIso(activeBranchId);

  const combinedRows = useMemo<CombinedExpenseRow[]>(() => {
    const branchExpenses: CombinedExpenseRow[] = expenses
      .filter((e) => e.branchId === activeBranchId)
      .map((e) => ({
        kind: "expense",
        id: e.id,
        dateIso: e.dateIso,
        timeLabel: e.timeLabel,
        category: e.category,
        description: e.description,
        sourceType: e.sourceType,
        sourceLabel: e.sourceLabel,
        amount: e.amount,
        receiptLabel: e.receiptUploaded
          ? e.receiptFileName ?? "Attached"
          : "None",
        status: e.status,
        raw: e,
      }));

    const derivedWireFees: CombinedExpenseRow[] = wireItems
      .filter(
        (w) =>
          w.branch === activeBranchId &&
          w.bankFee &&
          new Decimal(w.bankFee.amount).gt(0),
      )
      .map((w) => {
        const feeDateIso = resolveWireDateIso(w.dispatchedAt, activeBranchId);
        return {
          kind: "wire_fee",
          id: `FEE-${w.id}`,
          dateIso: feeDateIso,
          timeLabel: w.dispatchedAt ?? feeDateIso,
          category: "Bank Fee",
          description: `Bank Fee (wire ${w.id}) — ${w.beneficiary}`,
          sourceType: "bank",
          sourceLabel: w.bankName ?? "Branch Bank Account",
          amount: w.bankFee!,
          receiptLabel: "Wire advice",
          status: "Posted",
          wireId: w.id,
        };
      });

    return [...branchExpenses, ...derivedWireFees].sort((a, b) =>
      b.timeLabel.localeCompare(a.timeLabel),
    );
  }, [expenses, wireItems, activeBranchId]);

  const timeframeRows = useMemo(
    () =>
      combinedRows.filter((row) =>
        matchesTimeframe(row.dateIso, activeBranchId, timeframe),
      ),
    [combinedRows, activeBranchId, timeframe],
  );

  // S1: Per-currency totals (strictly separate currencies, never combined)
  const currencySummaries = useMemo(() => {
    return CURRENCY_CODES.map((cur) => {
      let postedSum = new Decimal(0);
      let postedCount = 0;
      let pendingHqCount = 0;
      let bankFeeSum = new Decimal(0);

      for (const row of timeframeRows) {
        if (row.amount.currency !== cur) continue;
        if (row.status === "Pending HQ approval") {
          pendingHqCount += 1;
          continue;
        }
        if (row.status === "Posted" || row.status === "HQ Approved") {
          postedSum = postedSum.add(new Decimal(row.amount.amount));
          postedCount += 1;
          if (row.category === "Bank Fee") {
            bankFeeSum = bankFeeSum.add(new Decimal(row.amount.amount));
          }
        }
      }

      return {
        currency: cur,
        postedTotal: createMoney(postedSum.toFixed(2), cur),
        bankFeeTotal: createMoney(bankFeeSum.toFixed(2), cur),
        postedCount,
        pendingHqCount,
      };
    });
  }, [timeframeRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return timeframeRows.filter((row) => {
      if (categoryFilter !== "All" && row.category !== categoryFilter) {
        return false;
      }
      if (currencyFilter !== "All" && row.amount.currency !== currencyFilter) {
        return false;
      }
      if (sourceFilter !== "All" && row.sourceType !== sourceFilter) {
        return false;
      }
      if (statusFilter !== "All" && row.status !== statusFilter) {
        return false;
      }
      if (q) {
        const hay = `${row.id} ${row.description} ${row.sourceLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    timeframeRows,
    categoryFilter,
    currencyFilter,
    sourceFilter,
    statusFilter,
    searchQuery,
  ]);

  const handleConfirmReverse = () => {
    if (!reverseTarget) return;
    const res = reverseExpense(reverseTarget.id, reverseReason, role);
    if (!res.ok) {
      toast.error("Reversal failed", { description: res.error });
    } else {
      toast.success("Expense reversed", {
        description: `${res.record.id} reversed and funds returned to ${res.record.sourceLabel}.`,
      });
    }
    setReverseTarget(null);
    setReverseReason("");
  };

  const handleHqDecision = (id: string, decision: "approve" | "reject") => {
    const res = resolveExpenseHq(id, decision);
    if (!res.ok) {
      toast.error("HQ simulation failed", { description: res.error });
      return;
    }
    toast.success(
      decision === "approve"
        ? "HQ Approved (simulated)"
        : "HQ Rejected (simulated)",
      {
        description:
          decision === "approve"
            ? `${res.record.id} approved and deducted from ${res.record.sourceLabel}.`
            : `${res.record.id} rejected with no cash or bank movement.`,
      },
    );
  };

  const columns: ColumnDef<CombinedExpenseRow, unknown>[] = [
    {
      id: "timeLabel",
      header: "Date / Time",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {row.original.timeLabel}
        </span>
      ),
    },
    {
      id: "id",
      header: "Ref",
      cell: ({ row }) => (
        <span className="font-mono text-xs font-medium">{row.original.id}</span>
      ),
    },
    {
      id: "category",
      header: "Category",
      cell: ({ row }) => (
        <span className="text-xs">{row.original.category}</span>
      ),
    },
    {
      id: "description",
      header: "Description",
      cell: ({ row }) => {
        const r = row.original;
        return (
          <div className="max-w-xs">
            <p className="text-sm text-foreground">{r.description}</p>
            {r.kind === "expense" && r.raw.reversalReason ? (
              <p className="text-xs text-muted-foreground mt-0.5">
                Reversed: {r.raw.reversalReason}
              </p>
            ) : null}
            {r.kind === "expense" && r.raw.hqDecisionNote ? (
              <p className="text-xs text-muted-foreground mt-0.5">
                HQ Note: {r.raw.hqDecisionNote}
              </p>
            ) : null}
          </div>
        );
      },
    },
    {
      id: "sourceLabel",
      header: "Source",
      cell: ({ row }) => (
        <span className="text-xs">{row.original.sourceLabel}</span>
      ),
    },
    {
      id: "amount",
      header: () => <span className="block text-right">Amount</span>,
      cell: ({ row }) => <MoneyDisplay value={row.original.amount} alignRight />,
    },
    {
      id: "receipt",
      header: "Bill / Advice",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.receiptLabel}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <StatusPill preset={row.original.status} />,
    },
    {
      id: "actions",
      header: () => <span className="block text-right">Actions</span>,
      cell: ({ row }) => {
        const r = row.original;
        if (r.kind === "wire_fee") {
          return (
            <div className="text-right">
              <span className="text-xs text-muted-foreground">
                Read-only (wire)
              </span>
            </div>
          );
        }

        const exp = r.raw;
        const canReverse =
          exp.dateIso === todayIso &&
          (exp.status === "Posted" || exp.status === "HQ Approved");

        return (
          <div className="flex items-center justify-end gap-1.5">
            {canReverse ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs gap-1"
                onClick={() => {
                  setReverseTarget(exp);
                  setReverseReason("");
                }}
              >
                <RotateCcw className="h-3 w-3" />
                Reverse
              </Button>
            ) : null}

            {isDevQuery && exp.status === "Pending HQ approval" ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-xs text-emerald-700 border-emerald-300"
                  onClick={() => handleHqDecision(exp.id, "approve")}
                >
                  Simulate HQ Approve
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-xs text-red-700 border-red-300"
                  onClick={() => handleHqDecision(exp.id, "reject")}
                >
                  Simulate HQ Reject
                </Button>
              </>
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="BR-07 · Branch Expenses & Bank Fees"
        description={`${branch.label} (${branch.utcOffsetLabel}) · Operating expenses, bank fees, and same-day reversals`}
        breadcrumbs={[
          { label: "Branch", to: "/branch/dashboard" },
          { label: "Expenses & Bank Fees" },
        ]}
        actions={
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => openCounterModal("expense")}
          >
            <Plus className="h-4 w-4" />
            Record Expense / Bank Fee
          </Button>
        }
      />

      {/* S1: Per-Currency Expense Summary */}
      <SectionCard
        title="1. Expense & Bank Fee Summary (Per Currency)"
        description="Totals are separated strictly by currency for the active header timeframe. Reversed and unapproved HQ escalations are excluded."
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {currencySummaries.map((s) => (
            <div
              key={s.currency}
              className="rounded-lg border border-border bg-card p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <CurrencyChip currency={s.currency} />
                <span className="text-xs text-muted-foreground">
                  {s.postedCount} posted
                </span>
              </div>
              <div className="pt-1">
                <p className="text-xs text-muted-foreground">
                  Posted Expenses & Bank Fees
                </p>
                <p className="text-xl font-semibold tabular-nums text-foreground mt-0.5">
                  <MoneyDisplay value={s.postedTotal} />
                </p>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-border">
                <span>
                  Bank Fees: <MoneyDisplay value={s.bankFeeTotal} />
                </span>
                {s.pendingHqCount > 0 ? (
                  <span className="text-amber-700 font-medium">
                    {s.pendingHqCount} Pending HQ
                  </span>
                ) : (
                  <span>0 Pending HQ</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* S2: Filters */}
      <SectionCard
        title="2. Filter Expenses & Bank Fees"
        description="Filter by category, currency, funding source, status, or reference."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <Label className="text-xs text-muted-foreground">Search</Label>
            <Input
              placeholder="Ref, description, source..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="mt-1"
              aria-label="Search expenses"
            />
          </div>

          <div>
            <Label className="text-xs text-muted-foreground">Category</Label>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="mt-1" aria-label="Filter category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Categories</SelectItem>
                {EXPENSE_CATEGORY_LIST.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-xs text-muted-foreground">Currency</Label>
            <Select value={currencyFilter} onValueChange={setCurrencyFilter}>
              <SelectTrigger className="mt-1" aria-label="Filter currency">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Currencies</SelectItem>
                {CURRENCY_CODES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-xs text-muted-foreground">Source</Label>
            <Select value={sourceFilter} onValueChange={setSourceFilter}>
              <SelectTrigger className="mt-1" aria-label="Filter source">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Sources</SelectItem>
                <SelectItem value="drawer">Cash Drawer</SelectItem>
                <SelectItem value="main_safe">Main Vault Safe</SelectItem>
                <SelectItem value="bank">Bank Account</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-xs text-muted-foreground">Status</Label>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="mt-1" aria-label="Filter status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Statuses</SelectItem>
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
        </div>
      </SectionCard>

      {/* S3: Register */}
      <SectionCard
        title="3. Branch Expenses & Bank Fees Register"
        description="Includes manual branch expenses and read-only bank fees derived from dispatched wires."
      >
        <DataTable<CombinedExpenseRow, unknown>
          columns={columns}
          data={filteredRows}
          emptyTitle="No matching expenses"
          emptyDescription="Adjust filters or record a new branch expense."
        />
      </SectionCard>

      {/* Same-Day Reversal Dialog */}
      <Dialog
        open={reverseTarget !== null}
        onOpenChange={(open) => {
          if (!open) setReverseTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reverse Same-Day Expense</DialogTitle>
            <DialogDescription>
              {reverseTarget
                ? `Reversing ${reverseTarget.id} (${reverseTarget.amount.currency} ${reverseTarget.amount.amount}) will restore funds to ${reverseTarget.sourceLabel}.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div>
              <Label htmlFor="reverse-reason" className="text-xs font-medium">
                Reversal Reason *
              </Label>
              <Input
                id="reverse-reason"
                placeholder="e.g., Duplicate entry or wrong source drawer"
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setReverseTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!reverseReason.trim()}
              onClick={() => setReversePinOpen(true)}
            >
              Proceed to Manager PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={reversePinOpen}
        onOpenChange={setReversePinOpen}
        variant="Manager PIN"
        title="Manager PIN — Reverse Expense"
        reason={
          reverseTarget
            ? `Reverse ${reverseTarget.id} (${reverseTarget.amount.currency} ${reverseTarget.amount.amount})`
            : ""
        }
        onVerified={handleConfirmReverse}
      />
    </div>
  );
}
