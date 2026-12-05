import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import Decimal from "decimal.js";
import { Download, FileText, Flag, Printer, QrCode } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import {
  CurrencyChip,
  CurrencyTabs,
  DataTable,
  EmptyState,
  MoneyDisplay,
  PageHeader,
  PrintSheet,
  SectionCard,
  TimeframeFilter,
  type TimeframeValue,
} from "@/components/sarafi";
import { ReportFlagModal } from "@/components/sarafi/ReportFlagModal";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { createMoney, type Money } from "@/lib/money";
import type { LedgerTransaction } from "@/mock/ledgers";
import { getBranchTodayIso, offsetDateIso } from "@/mock/loans";
import {
  findCustomerGloballyById,
  useCustomerAuthStore,
} from "@/stores/customerAuthStore";
import { useCustomersStore } from "@/stores/customersStore";
import { useLedgerStore } from "@/stores/ledgerStore";

interface StatementLine {
  id: string;
  ref: string;
  dateLabel: string;
  dateIso: string;
  branchLabel: string;
  narration: string;
  debit: Money | null;
  credit: Money | null;
  balance: Money;
  isK2K: boolean;
  rawTxn: LedgerTransaction;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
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

function getCustomerDeltaForCurrency(
  txn: LedgerTransaction,
  customerId: string,
  ccy: CurrencyCode,
): { credit: Decimal; debit: Decimal } | null {
  // Katha-to-Katha Transfer
  if (txn.type === "Katha-to-Katha Transfer") {
    if (txn.creditedCustomerId === customerId && txn.primaryAmount.currency === ccy) {
      return { credit: new Decimal(txn.primaryAmount.amount), debit: new Decimal(0) };
    }
    if (txn.debitedCustomerId === customerId && txn.primaryAmount.currency === ccy) {
      return { credit: new Decimal(0), debit: new Decimal(txn.primaryAmount.amount) };
    }
    if (txn.receiverCustomerId === customerId && txn.primaryAmount.currency === ccy) {
      return { credit: new Decimal(txn.primaryAmount.amount), debit: new Decimal(0) };
    }
    if (txn.customerId === customerId && txn.primaryAmount.currency === ccy) {
      return { credit: new Decimal(0), debit: new Decimal(txn.primaryAmount.amount) };
    }
    return null;
  }

  // Immediate Conversion Deposit or Damaged Bundle
  if (
    txn.creditedAmount &&
    txn.creditedAmount.currency === ccy &&
    (txn.creditedCustomerId === customerId || txn.customerId === customerId)
  ) {
    return { credit: new Decimal(txn.creditedAmount.amount), debit: new Decimal(0) };
  }

  // Standard Deposit (includes 3rd-Party)
  if (
    txn.type === "Cash Deposit" &&
    txn.customerId === customerId &&
    txn.primaryAmount.currency === ccy
  ) {
    return { credit: new Decimal(txn.primaryAmount.amount), debit: new Decimal(0) };
  }

  // Withdrawal
  if (
    txn.type === "Cash Withdrawal" &&
    txn.customerId === customerId &&
    txn.primaryAmount.currency === ccy
  ) {
    return { credit: new Decimal(0), debit: new Decimal(txn.primaryAmount.amount) };
  }

  // Reversal: appears as its own line
  if (
    txn.type === "Reversal" &&
    txn.customerId === customerId &&
    txn.primaryAmount.currency === ccy
  ) {
    const absAmt = new Decimal(txn.primaryAmount.amount).abs();
    if (txn.narration.toLowerCase().includes("withdrawal")) {
      return { credit: absAmt, debit: new Decimal(0) };
    }
    return { credit: new Decimal(0), debit: absAmt };
  }

  // Quota Draw / VIP Overdraft
  if (
    txn.customerId === customerId &&
    txn.primaryAmount.currency === ccy &&
    txn.type === "Quota Draw"
  ) {
    return { credit: new Decimal(txn.primaryAmount.amount), debit: new Decimal(0) };
  }

  // Loan disbursement / repayment
  if (
    txn.customerId === customerId &&
    txn.primaryAmount.currency === ccy &&
    txn.type.includes("Loan")
  ) {
    if (txn.type.includes("Repayment")) {
      return { credit: new Decimal(0), debit: new Decimal(txn.primaryAmount.amount) };
    }
    return { credit: new Decimal(txn.primaryAmount.amount), debit: new Decimal(0) };
  }

  return null;
}

function buildStatementNarration(txn: LedgerTransaction): string {
  const parts: string[] = [txn.narration];
  if (txn.thirdPartyDepositor) {
    parts.push(
      `Deposited by: Third-Party ${txn.thirdPartyDepositor.fullName} (${txn.thirdPartyDepositor.idType}: ${txn.thirdPartyDepositor.maskedIdNumber})`,
    );
  } else if (txn.type === "Cash Deposit") {
    parts.push("Deposited by: Self");
  }
  if (txn.pair && txn.rateUsed) {
    parts.push(`Rate (${txn.pair}): ${txn.rateUsed}`);
  }
  parts.push(`Handled by: ${txn.createdBy}`);
  return parts.join(" · ");
}

export function CustomerStatementsPage() {
  const [searchParams] = useSearchParams();
  const isEmptyParam = searchParams.get("empty") === "1";

  const currentCustomerId = useCustomerAuthStore((s) => s.currentCustomerId);
  useCustomersStore((s) => s.customersByBranch);
  const customer = findCustomerGloballyById(currentCustomerId);

  const transactionsByBranch = useLedgerStore((s) => s.transactionsByBranch);

  const [currency, setCurrency] = useState<CurrencyCode>("AED");
  const [timeframe, setTimeframe] = useState<TimeframeValue>({
    preset: "All Records",
  });
  const [pdfOpen, setPdfOpen] = useState(false);
  const [voucherTxn, setVoucherTxn] = useState<LedgerTransaction | null>(null);
  const [flagRef, setFlagRef] = useState<string | null>(null);

  const { openingBalance, totalCredits, totalDebits, closingBalance, lines } =
    useMemo(() => {
      if (!customer || isEmptyParam) {
        const zero = createMoney("0.00", currency);
        return {
          openingBalance: zero,
          totalCredits: zero,
          totalDebits: zero,
          closingBalance: zero,
          lines: [] as StatementLine[],
        };
      }

      const livePocketBal = new Decimal(customer.pockets[currency].available.amount);
      const branchTxns = transactionsByBranch[customer.branchId] ?? [];

      const customerTxnsAsc = branchTxns
        .map((txn) => ({
          txn,
          delta: getCustomerDeltaForCurrency(txn, customer.id, currency),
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

      const inTf = customerTxnsAsc.filter((x) =>
        matchesTimeframe(x.dateIso, customer.branchId, timeframe),
      );
      const afterTf = customerTxnsAsc.filter(
        (x) =>
          !matchesTimeframe(x.dateIso, customer.branchId, timeframe) &&
          inTf.length > 0 &&
          x.txn.createdAtMs > inTf[inTf.length - 1].txn.createdAtMs,
      );

      let tfClosing = livePocketBal;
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
      const computedLines: StatementLine[] = inTf.map((item) => {
        running = running.add(item.delta.credit).sub(item.delta.debit);
        return {
          id: item.txn.id,
          ref: item.txn.ref,
          dateLabel: item.txn.createdAtLabel,
          dateIso: item.dateIso,
          branchLabel: BRANCH_REGISTRY[item.txn.branch].label,
          narration: buildStatementNarration(item.txn),
          debit: item.delta.debit.gt(0)
            ? createMoney(item.delta.debit.toFixed(2), currency)
            : null,
          credit: item.delta.credit.gt(0)
            ? createMoney(item.delta.credit.toFixed(2), currency)
            : null,
          balance: createMoney(running.toFixed(2), currency),
          isK2K: item.txn.type === "Katha-to-Katha Transfer",
          rawTxn: item.txn,
        };
      });

      return {
        openingBalance: createMoney(tfOpening.toFixed(2), currency),
        totalCredits: createMoney(creditsSum.toFixed(2), currency),
        totalDebits: createMoney(debitsSum.toFixed(2), currency),
        closingBalance: createMoney(tfClosing.toFixed(2), currency),
        lines: computedLines,
      };
    }, [customer, currency, timeframe, transactionsByBranch, isEmptyParam]);

  if (!customer) return null;

  const columns: ColumnDef<StatementLine, unknown>[] = [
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
        <span className="text-xs text-foreground block max-w-md">
          {row.original.narration}
        </span>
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
    {
      id: "actions",
      header: () => <span className="block text-right">Actions</span>,
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-1">
          {row.original.isK2K ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs gap-1"
              onClick={() => setVoucherTxn(row.original.rawTxn)}
            >
              <FileText className="h-3 w-3" />
              Download Digital Voucher
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs gap-1"
            onClick={() => setFlagRef(row.original.ref)}
          >
            <Flag className="h-3 w-3" />
            Report / Flag Issue
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="CP-02 · My Katha & Loan Statements"
        description={`${customer.fullName} · Transparent per-currency ledger & loan repayment history`}
        actions={
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => setPdfOpen(true)}
          >
            <Download className="h-4 w-4" />
            Download Official PDF Statement
          </Button>
        }
      />

      {/* Section 1: Currency Tabs & Timeframe Filter */}
      <SectionCard
        title="1. Select Currency & Timeframe"
        description="Statements are generated per currency (AED, PKR, or SAR). Currencies are never combined."
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CurrencyTabs value={currency} onValueChange={setCurrency} />
          <TimeframeFilter value={timeframe} onChange={setTimeframe} />
        </div>
      </SectionCard>

      {/* Section 2: Opening & Closing Summary Cards */}
      <SectionCard
        title="2. Statement Summary"
        description="Opening + Credits − Debits = Closing."
        actions={<CurrencyChip currency={currency} />}
      >
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Opening Balance</p>
            <p className="text-lg font-semibold mt-1" data-testid="stmt-opening">
              <MoneyDisplay value={openingBalance} />
            </p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Total Credits (+)</p>
            <p className="text-lg font-semibold mt-1 text-emerald-700" data-testid="stmt-credits">
              <MoneyDisplay value={totalCredits} />
            </p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Total Debits (−)</p>
            <p className="text-lg font-semibold mt-1 text-red-700" data-testid="stmt-debits">
              <MoneyDisplay value={totalDebits} />
            </p>
          </div>
          <div className="rounded-lg border border-border p-3 bg-muted/20">
            <p className="text-xs text-muted-foreground">Closing Balance</p>
            <p className="text-lg font-semibold mt-1" data-testid="stmt-closing">
              <MoneyDisplay value={closingBalance} />
            </p>
          </div>
        </div>
      </SectionCard>

      {/* Section 3: Running Katha & Loan Repayment History */}
      <SectionCard
        title="3. Running Katha & Loan Repayment History"
        description="Contra-reversals appear as their own lines with zero silent deletions."
      >
        {lines.length === 0 ? (
          <EmptyState
            title="No transactions in selected timeframe"
            description={`No ${currency} entries found for ${timeframe.preset}.`}
          />
        ) : (
          <DataTable<StatementLine, unknown>
            columns={columns}
            data={lines}
            searchPlaceholder="Search statement..."
          />
        )}
      </SectionCard>

      {/* Official PDF Statement Print Preview */}
      <Dialog open={pdfOpen} onOpenChange={setPdfOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Official Customer Statement ({currency})</DialogTitle>
            <DialogDescription>
              Customer-facing statement — printable at will.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto rounded-md border border-border bg-slate-100 p-4">
            <PrintSheet
              title={`Official Katha Statement — ${customer.fullName} (${currency})`}
              referenceCode={`STMT-${customer.id}-${currency}`}
              branchLabel={BRANCH_REGISTRY[customer.branchId].label}
              timestamp={`Timeframe: ${timeframe.preset}`}
              watermark="NONE"
              printCustomerCopy={true}
              printOfficeCopy={false}
            >
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                  <div>
                    <p>
                      Opening: <strong>{currency} {openingBalance.amount}</strong> ·
                      Credits: <strong>{currency} {totalCredits.amount}</strong> ·
                      Debits: <strong>{currency} {totalDebits.amount}</strong> ·
                      Closing: <strong>{currency} {closingBalance.amount}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 rounded border border-dashed border-slate-400 px-2.5 py-1.5 bg-slate-50">
                    <QrCode className="h-4 w-4 text-slate-700" />
                    <span className="font-mono text-[11px]">
                      Verification QR (Placeholder)
                    </span>
                  </div>
                </div>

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
              onClick={() => setPdfOpen(false)}
            >
              Close
            </Button>
            <Button
              type="button"
              className="gap-1.5"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Digital Voucher Print Preview */}
      <Dialog
        open={voucherTxn !== null}
        onOpenChange={(open) => {
          if (!open) setVoucherTxn(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Digital Transfer Voucher</DialogTitle>
            <DialogDescription>
              Customer-facing Katha-to-Katha voucher.
            </DialogDescription>
          </DialogHeader>
          {voucherTxn ? (
            <PrintSheet
              title="Digital Katha Transfer Voucher"
              referenceCode={voucherTxn.ref}
              branchLabel={BRANCH_REGISTRY[voucherTxn.branch].label}
              timestamp={voucherTxn.createdAtLabel}
              watermark="NONE"
              printCustomerCopy={true}
              printOfficeCopy={false}
            >
              <div className="space-y-1.5 text-xs">
                <p>
                  <strong>Type:</strong> {voucherTxn.type}
                </p>
                <p>
                  <strong>Amount:</strong> {voucherTxn.primaryAmount.currency}{" "}
                  {voucherTxn.primaryAmount.amount}
                </p>
                <p>
                  <strong>Details:</strong> {voucherTxn.narration}
                </p>
              </div>
            </PrintSheet>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setVoucherTxn(null)}
            >
              Close
            </Button>
            <Button type="button" onClick={() => window.print()}>
              Print Voucher
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ReportFlagModal
        open={flagRef !== null}
        onOpenChange={(open) => {
          if (!open) setFlagRef(null);
        }}
        customerId={customer.id}
        customerName={customer.fullName}
        branchId={customer.branchId}
        recordRef={flagRef ?? ""}
      />
    </div>
  );
}
