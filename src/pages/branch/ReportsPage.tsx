import { useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import Decimal from "decimal.js";
import { Download, Printer } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  CurrencyChip,
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  PageHeader,
  PrintSheet,
  SectionCard,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { getBranchNowLabel, getBranchTodayIso, offsetDateIso } from "@/mock/loans";
import { useBusinessDayStore } from "@/stores/businessDayStore";
import { computeUsablePhysicalCash, useCashStore } from "@/stores/cashStore";
import { useCommitmentsStore } from "@/stores/commitmentsStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useExpensesStore } from "@/stores/expensesStore";
import { useHawalaStore } from "@/stores/hawalaStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useLoansStore } from "@/stores/loansStore";
import { useRecallStore } from "@/stores/recallStore";
import { useTimeframeStore } from "@/stores/timeframeStore";
import { useWireStore } from "@/stores/wireStore";

export type ReportId =
  | "cash_bank_flows"
  | "balances"
  | "teller_activity"
  | "queue_summary"
  | "active_loans"
  | "branch_expenses"
  | "day_logs";

const REPORT_CATALOG: Array<{ id: ReportId; label: string; description: string }> = [
  {
    id: "cash_bank_flows",
    label: "1. Operational Cash & Bank Inflows and Outflows",
    description:
      "Inflows and outflows by transaction type for the selected currency, keeping physical cash and bank strictly separate.",
  },
  {
    id: "balances",
    label: "2. Vault, Drawer & Bank Balances",
    description:
      "Current teller drawers, main safe, Usable Physical Cash, and Usable Bank Balance for the selected currency.",
  },
  {
    id: "teller_activity",
    label: "3. Teller Activity",
    description:
      "Transaction counts and amounts per staff member and transaction type for the selected currency.",
  },
  {
    id: "queue_summary",
    label: "4. Payout & Commitment Queue Summary",
    description:
      "Operational queue counts by status across Hawalas, Future Commitments, Manual Wires, and Recalls.",
  },
  {
    id: "active_loans",
    label: "5. Active Branch Loans & Due Dates",
    description:
      "Branch loans in the selected currency with remaining principal, due/revised due dates, and status.",
  },
  {
    id: "branch_expenses",
    label: "6. Branch Expenses",
    description:
      "Branch operating expenses and derived wire bank fees by category and status for the selected currency.",
  },
  {
    id: "day_logs",
    label: "7. Opening, Closing & Faraq Logs",
    description:
      "Business day opening variances, closing Faraq counts, bank mismatches, and A4 Closing Pack print status.",
  },
];

interface ReportRow {
  id: string;
  currency: string;
  col1: string;
  col2: string;
  col3: string;
  col4: string;
  col5: string;
}

interface ReportColumnsMeta {
  h1: string;
  h2: string;
  h3: string;
  h4: string;
  h5: string;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function resolveDateIso(label: string | undefined, branchId: BranchId): string {
  const today = getBranchTodayIso(branchId);
  if (!label) return today;
  if (label.startsWith("Yesterday")) return offsetDateIso(branchId, -1);
  if (/^\d{4}-\d{2}-\d{2}/.test(label)) return label.slice(0, 10);
  return today;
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
    case "This Week":
      return dateIso >= offsetDateIso(branchId, -6) && dateIso <= today;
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
      const from = tf.customRange?.from ? toIsoDate(tf.customRange.from) : undefined;
      const to = tf.customRange?.to ? toIsoDate(tf.customRange.to) : undefined;
      if (from && dateIso < from) return false;
      if (to && dateIso > to) return false;
      return true;
    }
  }
}

function escapeCsvCell(val: string): string {
  if (val.includes(",") || val.includes('"') || val.includes("\n")) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function ReportsPage() {
  const [searchParams] = useSearchParams();
  const isEmptyParam = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";

  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const branch = BRANCH_REGISTRY[activeBranchId];
  const timeframe = useTimeframeStore((s) => s.timeframe);

  const [selectedReport, setSelectedReport] =
    useState<ReportId>("cash_bank_flows");
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>(
    branch.primaryCurrency,
  );
  const [loading, setLoading] = useState(true);
  const [printOpen, setPrintOpen] = useState(false);

  // Stores
  const cashPos = useCashStore(
    (s) => s.positions[activeBranchId][selectedCurrency],
  );
  const ledgerTxns = useLedgerStore(
    (s) => s.transactionsByBranch[activeBranchId] ?? [],
  );
  const hawalas = useHawalaStore((s) => s.hawalas);
  const commitments = useCommitmentsStore((s) => s.commitments);
  const wires = useWireStore((s) => s.items);
  const recalls = useRecallStore((s) => s.recalls);
  const loans = useLoansStore((s) => s.loansByBranch[activeBranchId] ?? []);
  const expenses = useExpensesStore((s) => s.expenses);
  const currentDay = useBusinessDayStore(
    (s) => s.currentDayByBranch[activeBranchId],
  );
  const historyDays = useBusinessDayStore(
    (s) => s.historyByBranch[activeBranchId] ?? [],
  );

  useEffect(() => {
    setSelectedCurrency(branch.primaryCurrency);
  }, [branch.primaryCurrency]);

  useEffect(() => {
    if (isEmptyParam || isErrorParam) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(() => setLoading(false), 380);
    return () => clearTimeout(timer);
  }, [selectedReport, selectedCurrency, activeBranchId, isEmptyParam, isErrorParam]);

  const reportMeta = REPORT_CATALOG.find((r) => r.id === selectedReport)!;
  const generatedAt = getBranchNowLabel(activeBranchId);

  const { headers, rows } = useMemo<{
    headers: ReportColumnsMeta;
    rows: ReportRow[];
  }>(() => {
    if (isEmptyParam) {
      return {
        headers: { h1: "Item", h2: "Detail", h3: "Count", h4: "Amount", h5: "Status" },
        rows: [],
      };
    }

    switch (selectedReport) {
      case "cash_bank_flows": {
        const byType = new Map<
          string,
          { count: number; cashIn: Decimal; cashOut: Decimal; bankIn: Decimal; bankOut: Decimal }
        >();
        const ensure = (t: string) => {
          let entry = byType.get(t);
          if (!entry) {
            entry = {
              count: 0,
              cashIn: new Decimal(0),
              cashOut: new Decimal(0),
              bankIn: new Decimal(0),
              bankOut: new Decimal(0),
            };
            byType.set(t, entry);
          }
          return entry;
        };

        for (const txn of ledgerTxns) {
          const dIso = resolveDateIso(txn.createdAtLabel, activeBranchId);
          if (!matchesTimeframe(dIso, activeBranchId, timeframe)) continue;
          if (txn.status === "Reversed") continue;
          if (txn.primaryAmount.currency !== selectedCurrency) continue;

          const entry = ensure(txn.type);
          entry.count += 1;
          const amt = new Decimal(txn.primaryAmount.amount);
          const isBank =
            txn.type.toLowerCase().includes("wire") ||
            txn.type.toLowerCase().includes("bank");
          const isIn =
            txn.type.includes("Deposit") ||
            txn.type.includes("Repayment") ||
            txn.type.includes("Inbound");
          if (isIn) {
            if (isBank) entry.bankIn = entry.bankIn.add(amt);
            else entry.cashIn = entry.cashIn.add(amt);
          } else {
            if (isBank) entry.bankOut = entry.bankOut.add(amt);
            else entry.cashOut = entry.cashOut.add(amt);
          }
        }

        const outRows: ReportRow[] = Array.from(byType.entries()).map(
          ([type, v], idx) => ({
            id: `flow-${idx}`,
            currency: selectedCurrency,
            col1: type,
            col2: String(v.count),
            col3: `${selectedCurrency} ${v.cashIn.toFixed(2)}`,
            col4: `${selectedCurrency} ${v.cashOut.toFixed(2)}`,
            col5: `In: ${v.bankIn.toFixed(2)} / Out: ${v.bankOut.toFixed(2)}`,
          }),
        );

        return {
          headers: {
            h1: "Transaction Type",
            h2: "Count",
            h3: "Physical Cash In",
            h4: "Physical Cash Out",
            h5: `Bank In / Out (${selectedCurrency})`,
          },
          rows: outRows,
        };
      }

      case "balances": {
        const usableCash = computeUsablePhysicalCash(cashPos);
        const outRows: ReportRow[] = [];

        for (const d of cashPos.drawers) {
          outRows.push({
            id: `bal-d-${d.id}`,
            currency: selectedCurrency,
            col1: "Teller Drawer",
            col2: d.tellerName,
            col3: "Physical Cash",
            col4: `${selectedCurrency} ${d.amount.amount}`,
            col5: "Active",
          });
        }
        outRows.push({
          id: "bal-safe",
          currency: selectedCurrency,
          col1: "Main Vault Safe",
          col2: "Branch Main Safe",
          col3: "Physical Cash",
          col4: `${selectedCurrency} ${cashPos.mainSafe.amount}`,
          col5: "Active",
        });
        outRows.push({
          id: "bal-usable-cash",
          currency: selectedCurrency,
          col1: "Summary",
          col2: "Usable Physical Cash (Drawers + Safe)",
          col3: "Physical Cash",
          col4: `${selectedCurrency} ${usableCash.amount}`,
          col5: "Separate from Bank",
        });

        for (const b of cashPos.bankAccounts) {
          outRows.push({
            id: `bal-b-${b.id}`,
            currency: selectedCurrency,
            col1: "Local Bank Account",
            col2: b.accountName,
            col3: "Usable Bank Balance",
            col4: `${selectedCurrency} ${b.usableBankBalance.amount}`,
            col5: "Separate from Cash",
          });
        }

        return {
          headers: {
            h1: "Location Kind",
            h2: "Location Name",
            h3: "Pool",
            h4: "Balance",
            h5: "Scope",
          },
          rows: outRows,
        };
      }

      case "teller_activity": {
        const grouped = new Map<
          string,
          { staff: string; type: string; count: number; total: Decimal }
        >();

        for (const txn of ledgerTxns) {
          const dIso = resolveDateIso(txn.createdAtLabel, activeBranchId);
          if (!matchesTimeframe(dIso, activeBranchId, timeframe)) continue;
          if (txn.primaryAmount.currency !== selectedCurrency) continue;
          const staff = txn.createdBy || "Counter Teller";
          const key = `${staff}::${txn.type}`;
          const existing = grouped.get(key) ?? {
            staff,
            type: txn.type,
            count: 0,
            total: new Decimal(0),
          };
          existing.count += 1;
          existing.total = existing.total.add(new Decimal(txn.primaryAmount.amount));
          grouped.set(key, existing);
        }

        const outRows: ReportRow[] = Array.from(grouped.entries()).map(
          ([key, v]) => ({
            id: `ta-${key}`,
            currency: selectedCurrency,
            col1: v.staff,
            col2: v.type,
            col3: String(v.count),
            col4: `${selectedCurrency} ${v.total.toFixed(2)}`,
            col5: selectedCurrency,
          }),
        );

        return {
          headers: {
            h1: "Staff Member",
            h2: "Transaction Type",
            h3: "Count",
            h4: "Volume",
            h5: "Currency",
          },
          rows: outRows,
        };
      }

      case "queue_summary": {
        const counts = new Map<string, { queue: string; status: string; count: number }>();
        const inc = (queue: string, status: string) => {
          const key = `${queue}::${status}`;
          const cur = counts.get(key) ?? { queue, status, count: 0 };
          cur.count += 1;
          counts.set(key, cur);
        };

        for (const h of hawalas) {
          if (
            (h.originBranch === activeBranchId ||
              h.receivingBranch === activeBranchId) &&
            h.payoutAmount.currency === selectedCurrency
          ) {
            inc("Hawala Transfers", h.status);
          }
        }
        for (const c of commitments) {
          if (
            c.branch === activeBranchId &&
            c.requestedAmount.currency === selectedCurrency
          ) {
            inc("Future Commitments", c.status);
          }
        }
        for (const w of wires) {
          if (
            w.branch === activeBranchId &&
            w.amount.currency === selectedCurrency
          ) {
            inc("Manual Bank Wires", w.status);
          }
        }
        for (const r of recalls) {
          if (
            (r.originBranch === activeBranchId ||
              r.receivingBranch === activeBranchId) &&
            r.amountAtStake.currency === selectedCurrency
          ) {
            inc("Recalls & Recoveries", r.status);
          }
        }

        const outRows: ReportRow[] = Array.from(counts.entries()).map(
          ([key, v]) => ({
            id: `qs-${key}`,
            currency: selectedCurrency,
            col1: v.queue,
            col2: v.status,
            col3: selectedCurrency,
            col4: String(v.count),
            col5: branch.label,
          }),
        );

        return {
          headers: {
            h1: "Operational Queue",
            h2: "Status",
            h3: "Currency",
            h4: "Item Count",
            h5: "Branch",
          },
          rows: outRows,
        };
      }

      case "active_loans": {
        const outRows: ReportRow[] = loans
          .filter((l) => l.currency === selectedCurrency)
          .map((l) => {
            const rem = new Decimal(l.remainingPrincipal.amount);
            const loanStatus = rem.lte(0)
              ? "Repaid"
              : l.statusOverride ?? "Active";
            return {
              id: l.id,
              currency: selectedCurrency,
              col1: l.ref,
              col2: l.customerName,
              col3: `${l.remainingPrincipal.currency} ${l.remainingPrincipal.amount}`,
              col4: l.revisedDueDate
                ? `${l.revisedDueDate} (orig: ${l.originalDueDate})`
                : l.originalDueDate,
              col5: loanStatus,
            };
          });

        return {
          headers: {
            h1: "Loan Ref",
            h2: "Customer",
            h3: "Remaining Principal",
            h4: "Due / Revised Due Date",
            h5: "Status",
          },
          rows: outRows,
        };
      }

      case "branch_expenses": {
        const grouped = new Map<
          string,
          { category: string; status: string; count: number; total: Decimal }
        >();

        for (const e of expenses) {
          if (e.branchId !== activeBranchId) continue;
          if (e.amount.currency !== selectedCurrency) continue;
          if (!matchesTimeframe(e.dateIso, activeBranchId, timeframe)) continue;
          const key = `${e.category}::${e.status}`;
          const cur = grouped.get(key) ?? {
            category: e.category,
            status: e.status,
            count: 0,
            total: new Decimal(0),
          };
          cur.count += 1;
          cur.total = cur.total.add(new Decimal(e.amount.amount));
          grouped.set(key, cur);
        }

        for (const w of wires) {
          if (w.branch !== activeBranchId) continue;
          if (!w.bankFee || w.bankFee.currency !== selectedCurrency) continue;
          if (new Decimal(w.bankFee.amount).lte(0)) continue;
          const dIso = resolveDateIso(w.dispatchedAt, activeBranchId);
          if (!matchesTimeframe(dIso, activeBranchId, timeframe)) continue;
          const key = `Bank Fee (Wire)::Posted`;
          const cur = grouped.get(key) ?? {
            category: "Bank Fee (Wire)",
            status: "Posted",
            count: 0,
            total: new Decimal(0),
          };
          cur.count += 1;
          cur.total = cur.total.add(new Decimal(w.bankFee.amount));
          grouped.set(key, cur);
        }

        const outRows: ReportRow[] = Array.from(grouped.entries()).map(
          ([key, v]) => ({
            id: `exp-${key}`,
            currency: selectedCurrency,
            col1: v.category,
            col2: v.status,
            col3: String(v.count),
            col4: `${selectedCurrency} ${v.total.toFixed(2)}`,
            col5: selectedCurrency,
          }),
        );

        return {
          headers: {
            h1: "Category",
            h2: "Status",
            h3: "Count",
            h4: "Total Amount",
            h5: "Currency",
          },
          rows: outRows,
        };
      }

      case "day_logs": {
        const allDays = currentDay ? [currentDay, ...historyDays] : historyDays;
        const outRows: ReportRow[] = allDays
          .filter((d) => matchesTimeframe(d.openingDate, activeBranchId, timeframe))
          .map((d) => {
            const faraqForCcy = d.faraqEntries.filter(
              (f) => f.currency === selectedCurrency,
            );
            const bankMismatchCount = d.bankMismatches.filter(
              (m) => m.currency === selectedCurrency,
            ).length;
            const faraqSummary =
              faraqForCcy.length === 0
                ? "0 entries"
                : faraqForCcy
                    .map((f) => `${f.direction} ${f.currency} ${f.diff.amount}`)
                    .join("; ");
            return {
              id: d.id,
              currency: selectedCurrency,
              col1: d.openingDate,
              col2: `${d.openingVariances.length} opening variance(s)`,
              col3: faraqSummary,
              col4: `${bankMismatchCount} bank mismatch(es)`,
              col5: `${d.status} · Pack: ${d.packOriginalPrinted ? "Printed" : "Not printed"}`,
            };
          });

        return {
          headers: {
            h1: "Business Date",
            h2: "Opening Variances",
            h3: `Faraq (${selectedCurrency})`,
            h4: `Bank Mismatches (${selectedCurrency})`,
            h5: "Status & Pack Print",
          },
          rows: outRows,
        };
      }
    }
  }, [
    isEmptyParam,
    selectedReport,
    selectedCurrency,
    activeBranchId,
    timeframe,
    ledgerTxns,
    cashPos,
    hawalas,
    commitments,
    wires,
    recalls,
    loans,
    expenses,
    currentDay,
    historyDays,
    branch.label,
  ]);

  const columns: ColumnDef<ReportRow, unknown>[] = useMemo(
    () => [
      {
        accessorKey: "col1",
        header: headers.h1,
        cell: ({ row }) => (
          <span className="font-medium text-sm">{row.original.col1}</span>
        ),
      },
      {
        accessorKey: "col2",
        header: headers.h2,
        cell: ({ row }) => <span className="text-sm">{row.original.col2}</span>,
      },
      {
        accessorKey: "col3",
        header: headers.h3,
        cell: ({ row }) => (
          <span className="text-sm tabular-nums">{row.original.col3}</span>
        ),
      },
      {
        accessorKey: "col4",
        header: headers.h4,
        cell: ({ row }) => (
          <span className="text-sm tabular-nums">{row.original.col4}</span>
        ),
      },
      {
        accessorKey: "col5",
        header: headers.h5,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.col5}
          </span>
        ),
      },
    ],
    [headers],
  );

  const handleExportCsv = () => {
    const csvHeader = [
      "Currency",
      headers.h1,
      headers.h2,
      headers.h3,
      headers.h4,
      headers.h5,
    ]
      .map(escapeCsvCell)
      .join(",");
    const csvBody = rows
      .map((r) =>
        [r.currency, r.col1, r.col2, r.col3, r.col4, r.col5]
          .map(escapeCsvCell)
          .join(","),
      )
      .join("\n");
    const csvContent = `${csvHeader}\n${csvBody}`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sarafi-${activeBranchId.toLowerCase()}-${selectedReport}-${selectedCurrency.toLowerCase()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("CSV exported", {
      description: `${rows.length} row(s) exported for ${selectedCurrency}.`,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="BR-10 · Branch Operational Reports"
        description={`${branch.label} (${branch.utcOffsetLabel}) · Operational reports per currency (no cross-currency totals)`}
        breadcrumbs={[
          { label: "Branch", to: "/branch/dashboard" },
          { label: "Operational Reports" },
        ]}
      />

      {/* S1: Report Catalog & Filters */}
      <SectionCard
        title="1. Report Catalog & Filters"
        description="Select one of the seven operational reports and a single currency. Uses the active header timeframe."
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="md:col-span-2">
            <FormField label="Operational Report">
              <Select
                value={selectedReport}
                onValueChange={(v) => setSelectedReport(v as ReportId)}
              >
                <SelectTrigger aria-label="Select report">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REPORT_CATALOG.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <FormField label="Currency (Strictly Separate)">
            <Select
              value={selectedCurrency}
              onValueChange={(v) => setSelectedCurrency(v as CurrencyCode)}
            >
              <SelectTrigger aria-label="Report currency">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCY_CODES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {reportMeta.description}
        </p>
      </SectionCard>

      {/* S2: Report View */}
      <SectionCard
        title={`2. ${reportMeta.label}`}
        description={`${branch.label} · Timeframe: ${timeframe.preset} · Generated: ${generatedAt} (${branch.utcOffsetLabel})`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CurrencyChip currency={selectedCurrency} />
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5"
              disabled={loading || isErrorParam}
              onClick={handleExportCsv}
            >
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5"
              disabled={loading || isErrorParam}
              onClick={() => setPrintOpen(true)}
            >
              <Printer className="h-4 w-4" />
              Print A4
            </Button>
          </div>
        }
      >
        {isErrorParam ? (
          <ErrorState
            title="Unable to generate report"
            description="Simulated report generation error (?error=1)."
            onRetry={() => window.location.assign("/branch/reports")}
          />
        ) : loading ? (
          <div className="space-y-3" aria-label="Loading report">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-3/4" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="No operational records"
            description={`No ${selectedCurrency} records found for ${reportMeta.label} in the selected timeframe.`}
          />
        ) : (
          <DataTable<ReportRow, unknown>
            columns={columns}
            data={rows}
            searchPlaceholder="Filter report rows..."
          />
        )}
      </SectionCard>

      {/* Optional Print A4 Dialog (No watermark on reports) */}
      <Dialog open={printOpen} onOpenChange={setPrintOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Print A4 — {reportMeta.label}</DialogTitle>
            <DialogDescription>
              {branch.label} · Timeframe: {timeframe.preset} · Currency:{" "}
              {selectedCurrency} · Generated: {generatedAt}
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto rounded-md border border-border bg-slate-100 p-4">
            <PrintSheet
              title={`${reportMeta.label} (${selectedCurrency})`}
              referenceCode={`RPT-${activeBranchId.toUpperCase()}-${selectedCurrency}`}
              branchLabel={`${branch.label} (${branch.utcOffsetLabel})`}
              timestamp={`${generatedAt} · Timeframe: ${timeframe.preset}`}
              watermark="NONE"
              printCustomerCopy={false}
              printOfficeCopy={true}
            >
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-300">
                    <th className="py-1.5 pr-2 font-semibold">{headers.h1}</th>
                    <th className="py-1.5 pr-2 font-semibold">{headers.h2}</th>
                    <th className="py-1.5 pr-2 font-semibold">{headers.h3}</th>
                    <th className="py-1.5 pr-2 font-semibold">{headers.h4}</th>
                    <th className="py-1.5 font-semibold">{headers.h5}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b border-slate-200">
                      <td className="py-1.5 pr-2">{r.col1}</td>
                      <td className="py-1.5 pr-2">{r.col2}</td>
                      <td className="py-1.5 pr-2 tabular-nums">{r.col3}</td>
                      <td className="py-1.5 pr-2 tabular-nums">{r.col4}</td>
                      <td className="py-1.5">{r.col5}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </PrintSheet>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPrintOpen(false)}
            >
              Close
            </Button>
            <Button
              type="button"
              className="gap-1.5"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" />
              Print
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
