import { useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import Decimal from "decimal.js";
import { Download, Mail, Printer } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  CurrencyChip,
  CurrencyTabs,
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  MoneyDisplay,
  PageHeader,
  PrintSheet,
  SectionCard,
  TimeframeFilter,
  type TimeframeValue,
} from "@/components/sarafi";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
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
import { BRANCH_IDS, BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { createMoney, type Money } from "@/lib/money";
import type { MockCustomer } from "@/mock/customers";
import type { LedgerTransaction } from "@/mock/ledgers";
import { getBranchTodayIso, offsetDateIso } from "@/mock/loans";
import { findCustomerGloballyById } from "@/stores/customerAuthStore";
import { useCustomersStore } from "@/stores/customersStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useMailboxStore } from "@/stores/mailboxStore";

interface HqStatementLine {
  id: string;
  dateLabel: string;
  ref: string;
  branchLabel: string;
  narration: string;
  debit: Money | null;
  credit: Money | null;
  balance: Money;
}

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

function resolveDateIso(label: string, branchId: BranchId): string {
  const today = getBranchTodayIso(branchId);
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

function getCustomerDelta(
  txn: LedgerTransaction,
  customerId: string,
  ccy: CurrencyCode,
): { credit: Decimal; debit: Decimal } | null {
  const absAmt = new Decimal(txn.primaryAmount.amount).abs();
  if (txn.type === "Katha-to-Katha Transfer") {
    if (
      (txn.creditedCustomerId === customerId ||
        txn.receiverCustomerId === customerId) &&
      txn.primaryAmount.currency === ccy
    ) {
      return { credit: absAmt, debit: new Decimal(0) };
    }
    if (
      (txn.debitedCustomerId === customerId || txn.customerId === customerId) &&
      txn.primaryAmount.currency === ccy
    ) {
      return { credit: new Decimal(0), debit: absAmt };
    }
    return null;
  }
  if (
    txn.creditedAmount &&
    txn.creditedAmount.currency === ccy &&
    (txn.creditedCustomerId === customerId || txn.customerId === customerId)
  ) {
    return {
      credit: new Decimal(txn.creditedAmount.amount).abs(),
      debit: new Decimal(0),
    };
  }
  if (
    txn.type === "Cash Deposit" &&
    txn.customerId === customerId &&
    txn.primaryAmount.currency === ccy
  ) {
    return { credit: absAmt, debit: new Decimal(0) };
  }
  if (
    txn.type === "Cash Withdrawal" &&
    txn.customerId === customerId &&
    txn.primaryAmount.currency === ccy
  ) {
    return { credit: new Decimal(0), debit: absAmt };
  }
  if (
    txn.type === "Reversal" &&
    txn.customerId === customerId &&
    txn.primaryAmount.currency === ccy
  ) {
    if (txn.narration.toLowerCase().includes("withdrawal")) {
      return { credit: absAmt, debit: new Decimal(0) };
    }
    return { credit: new Decimal(0), debit: absAmt };
  }
  return null;
}

function csvCell(v: string): string {
  if (v.includes(",") || v.includes('"') || v.includes("\n")) {
    return `"${v.replace(/"/g, '""')}"`;
  }
  return v;
}

export function AdminStatementsPage() {
  const [searchParams] = useSearchParams();
  const isEmptyParam = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";

  const customersByBranch = useCustomersStore((s) => s.customersByBranch);
  const transactionsByBranch = useLedgerStore((s) => s.transactionsByBranch);

  const allCustomers = useMemo(() => {
    const out: MockCustomer[] = [];
    for (const b of BRANCH_IDS) out.push(...customersByBranch[b]);
    return out;
  }, [customersByBranch]);

  const [customerId, setCustomerId] = useState(
    allCustomers[0]?.id ?? "C-UAE-101",
  );
  const [currency, setCurrency] = useState<CurrencyCode>("AED");
  const [timeframe, setTimeframe] = useState<TimeframeValue>({
    preset: "All Records",
  });
  const [loading, setLoading] = useState(true);
  const [printOpen, setPrintOpen] = useState(false);

  useEffect(() => {
    if (isEmptyParam || isErrorParam) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 380);
    return () => clearTimeout(t);
  }, [isEmptyParam, isErrorParam, customerId, currency]);

  const customer = findCustomerGloballyById(customerId);

  const { openingBalance, totalCredits, totalDebits, closingBalance, lines } =
    useMemo(() => {
      if (!customer || isEmptyParam) {
        const z = createMoney("0.00", currency);
        return {
          openingBalance: z,
          totalCredits: z,
          totalDebits: z,
          closingBalance: z,
          lines: [] as HqStatementLine[],
        };
      }

      const livePocket = new Decimal(customer.pockets[currency].available.amount);
      const branchTxns = transactionsByBranch[customer.branchId] ?? [];
      const asc = branchTxns
        .map((txn) => ({
          txn,
          delta: getCustomerDelta(txn, customer.id, currency),
          dateIso: resolveDateIso(txn.createdAtLabel, customer.branchId),
        }))
        .filter(
          (
            x,
          ): x is {
            txn: LedgerTransaction;
            delta: { credit: Decimal; debit: Decimal };
            dateIso: string;
          } => x.delta !== null,
        )
        .sort((a, b) => a.txn.createdAtMs - b.txn.createdAtMs);

      const inTf = asc.filter((x) =>
        matchesTimeframe(x.dateIso, customer.branchId, timeframe),
      );
      const afterTf = asc.filter(
        (x) =>
          !matchesTimeframe(x.dateIso, customer.branchId, timeframe) &&
          inTf.length > 0 &&
          x.txn.createdAtMs > inTf[inTf.length - 1].txn.createdAtMs,
      );

      let tfClosing = livePocket;
      for (const item of afterTf) {
        tfClosing = tfClosing.sub(item.delta.credit).add(item.delta.debit);
      }

      let creditsSum = new Decimal(0);
      let debitsSum = new Decimal(0);
      for (const item of inTf) {
        creditsSum = creditsSum.add(item.delta.credit);
        debitsSum = debitsSum.add(item.delta.debit);
      }
      const tfOpening = tfClosing.sub(creditsSum).add(debitsSum);

      let running = tfOpening;
      const outLines: HqStatementLine[] = inTf.map((item) => {
        running = running.add(item.delta.credit).sub(item.delta.debit);
        const t = item.txn;
        const tp = t.thirdPartyDepositor
          ? ` · 3rd-Party: ${t.thirdPartyDepositor.fullName} (${t.thirdPartyDepositor.maskedIdNumber})`
          : "";
        return {
          id: t.id,
          dateLabel: t.createdAtLabel,
          ref: t.ref,
          branchLabel: BRANCH_REGISTRY[t.branch].label,
          narration: `${t.narration}${tp} · Handled by: ${t.createdBy}`,
          debit: item.delta.debit.gt(0)
            ? createMoney(item.delta.debit.toFixed(2), currency)
            : null,
          credit: item.delta.credit.gt(0)
            ? createMoney(item.delta.credit.toFixed(2), currency)
            : null,
          balance: createMoney(running.toFixed(2), currency),
        };
      });

      return {
        openingBalance: createMoney(tfOpening.toFixed(2), currency),
        totalCredits: createMoney(creditsSum.toFixed(2), currency),
        totalDebits: createMoney(debitsSum.toFixed(2), currency),
        closingBalance: createMoney(tfClosing.toFixed(2), currency),
        lines: outLines,
      };
    }, [customer, currency, timeframe, transactionsByBranch, isEmptyParam]);

  if (isErrorParam) {
    return (
      <ErrorState
        title="Unable to generate HQ customer statement"
        description="Simulated error state (?error=1)."
        onRetry={() => window.location.assign("/admin/ledgers/statements")}
      />
    );
  }

  const handleExportCsv = () => {
    const header = [
      "Currency",
      "Date",
      "Ref",
      "Branch",
      "Narration",
      "Debit",
      "Credit",
      "Balance",
    ]
      .map(csvCell)
      .join(",");
    const body = lines
      .map((l) =>
        [
          currency,
          l.dateLabel,
          l.ref,
          l.branchLabel,
          l.narration,
          l.debit ? l.debit.amount : "0.00",
          l.credit ? l.credit.amount : "0.00",
          l.balance.amount,
        ]
          .map(csvCell)
          .join(","),
      )
      .join("\n");
    const blob = new Blob([`${header}\n${body}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sarafi-hq-statement-${customerId}-${currency.toLowerCase()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${currency} statement CSV`);
  };

  const columns: ColumnDef<HqStatementLine, unknown>[] = [
    {
      accessorKey: "dateLabel",
      header: "Date",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {row.original.dateLabel}
        </span>
      ),
    },
    {
      accessorKey: "ref",
      header: "Ref",
      cell: ({ row }) => (
        <span className="font-mono text-xs font-medium">{row.original.ref}</span>
      ),
    },
    {
      accessorKey: "branchLabel",
      header: "Branch",
      cell: ({ row }) => (
        <span className="text-xs">{row.original.branchLabel}</span>
      ),
    },
    {
      accessorKey: "narration",
      header: "Narration",
      cell: ({ row }) => (
        <span className="text-xs block max-w-md">{row.original.narration}</span>
      ),
    },
    {
      id: "debit",
      header: () => <span className="block text-right">Debit</span>,
      cell: ({ row }) =>
        row.original.debit ? (
          <MoneyDisplay value={row.original.debit} alignRight />
        ) : (
          <span className="block text-right text-xs text-muted-foreground">—</span>
        ),
    },
    {
      id: "credit",
      header: () => <span className="block text-right">Credit</span>,
      cell: ({ row }) =>
        row.original.credit ? (
          <MoneyDisplay value={row.original.credit} alignRight />
        ) : (
          <span className="block text-right text-xs text-muted-foreground">—</span>
        ),
    },
    {
      id: "balance",
      header: () => <span className="block text-right">Balance</span>,
      cell: ({ row }) => <MoneyDisplay value={row.original.balance} alignRight />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="HQ-06 · Customer Katha Statement Generator"
        description="Generate, export CSV, and print A4 customer statements across all branches (no profit/WAC)."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5"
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
              onClick={() => {
                if (!customer) return;
                useMailboxStore.getState().enqueueEmail({
                  type: "Transaction notification",
                  to: customer.email,
                  subject: `Official ${currency} Katha Statement (${customer.id})`,
                  body: `Attached ${currency} Katha statement for ${customer.fullName}. Closing balance: ${closingBalance.currency} ${closingBalance.amount}.`,
                });
                toast.success(`Statement emailed to ${customer.email} (Dev Mailbox)`);
              }}
            >
              <Mail className="h-4 w-4" />
              Email Statement
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => setPrintOpen(true)}
            >
              <Printer className="h-4 w-4" />
              Print A4
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="space-y-4" aria-label="Loading HQ statement">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <>
          <SectionCard title="1. Customer, Currency & Summary">
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="w-72">
                  <FormField label="Customer (All Branches)">
                    <Select value={customerId} onValueChange={setCustomerId}>
                      <SelectTrigger aria-label="HQ statement customer">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {allCustomers.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.fullName} ({c.branchId})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                </div>
                <CurrencyTabs value={currency} onValueChange={setCurrency} />
                <TimeframeFilter value={timeframe} onChange={setTimeframe} />
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground">Opening</p>
                  <p className="text-base font-semibold mt-0.5" data-testid="hq06-opening">
                    <MoneyDisplay value={openingBalance} />
                  </p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground">Credits (+)</p>
                  <p className="text-base font-semibold mt-0.5 text-emerald-700" data-testid="hq06-credits">
                    <MoneyDisplay value={totalCredits} />
                  </p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground">Debits (−)</p>
                  <p className="text-base font-semibold mt-0.5 text-red-700" data-testid="hq06-debits">
                    <MoneyDisplay value={totalDebits} />
                  </p>
                </div>
                <div className="rounded-lg border border-border p-3 bg-muted/20">
                  <p className="text-xs text-muted-foreground">Closing</p>
                  <p className="text-base font-semibold mt-0.5" data-testid="hq06-closing">
                    <MoneyDisplay value={closingBalance} />
                  </p>
                </div>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="2. Running Ledger Table"
            actions={<CurrencyChip currency={currency} />}
          >
            {lines.length === 0 ? (
              <EmptyState
                title="No transactions in selected timeframe"
                description={`No ${currency} entries for ${customer?.fullName ?? customerId}.`}
              />
            ) : (
              <DataTable<HqStatementLine, unknown>
                columns={columns}
                data={lines}
                pageSize={10}
              />
            )}
          </SectionCard>
        </>
      )}

      <Dialog open={printOpen} onOpenChange={setPrintOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>HQ Statement A4 — {customer?.fullName}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto rounded border border-border bg-slate-100 p-4">
            <PrintSheet
              title={`Customer Katha Statement — ${customer?.fullName ?? customerId} (${currency})`}
              referenceCode={`HQ-STMT-${customerId}-${currency}`}
              branchLabel={
                customer ? BRANCH_REGISTRY[customer.branchId].label : "Main HQ"
              }
              timestamp={`Timeframe: ${timeframe.preset}`}
              watermark="NONE"
              printCustomerCopy={false}
              printOfficeCopy={true}
            >
              <div className="text-xs space-y-2">
                <p>
                  Opening: <strong>{currency} {openingBalance.amount}</strong> ·
                  Credits: <strong>{currency} {totalCredits.amount}</strong> ·
                  Debits: <strong>{currency} {totalDebits.amount}</strong> ·
                  Closing: <strong>{currency} {closingBalance.amount}</strong>
                </p>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-300">
                      <th className="py-1 pr-2">Date</th>
                      <th className="py-1 pr-2">Ref</th>
                      <th className="py-1 pr-2">Narration</th>
                      <th className="py-1 pr-2 text-right">Debit</th>
                      <th className="py-1 pr-2 text-right">Credit</th>
                      <th className="py-1 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((l) => (
                      <tr key={l.id} className="border-b border-slate-200">
                        <td className="py-1 pr-2">{l.dateLabel}</td>
                        <td className="py-1 pr-2 font-mono">{l.ref}</td>
                        <td className="py-1 pr-2">{l.narration}</td>
                        <td className="py-1 pr-2 text-right">
                          {l.debit ? l.debit.amount : "—"}
                        </td>
                        <td className="py-1 pr-2 text-right">
                          {l.credit ? l.credit.amount : "—"}
                        </td>
                        <td className="py-1 text-right font-medium">
                          {l.balance.amount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
            <Button type="button" onClick={() => window.print()}>
              Print
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
