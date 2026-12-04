import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import Decimal from "decimal.js";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Clock,
  FileText,
  History,
  Lock,
  Pencil,
  Printer,
  Repeat,
  Search,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { BRANCH_IDS, BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { createMoney, type Money } from "@/lib/money";
import type {
  LedgerTransaction,
  LedgerTxnType,
  NoteCondition,
  PrintRetryItem,
} from "@/mock/ledgers";
import { getBranchTodayIso } from "@/mock/loans";
import { useCustomersStore } from "@/stores/customersStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useModalStore } from "@/stores/modalStore";
import { useTimeframeStore } from "@/stores/timeframeStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ActiveLoansSection } from "./ActiveLoansSection";
import { LocalReversalModal } from "./LoansModals";
import {
  CurrencyChip,
  CurrencyTabs,
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  MoneyDisplay,
  PageHeader,
  PinPrompt,
  PrintDialog,
  PrintSheet,
  SectionCard,
  StatCard,
  StatusPill,
  TimelineDrawer,
} from "@/components/sarafi";

function formatCountdown(remainingSeconds: number): string {
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

interface StatementRow {
  id: string;
  date: string;
  ref: string;
  narration: string;
  debit: Money;
  credit: Money;
  runningBalance: Money;
}

export function LedgersPage() {
  const [searchParams] = useSearchParams();
  const isEmptyMode = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";
  const branchParam = searchParams.get("branch") as BranchId | null;

  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const setActiveBranchId = useDevBranchStore((s) => s.setActiveBranchId);
  const timeframe = useTimeframeStore((s) => s.timeframe);
  const openCounterModal = useModalStore((s) => s.openCounterModal);

  const customers = useCustomersStore(
    (s) => s.customersByBranch[activeBranchId],
  );
  const transactions = useLedgerStore(
    (s) => s.transactionsByBranch[activeBranchId],
  );
  const printRetryQueue = useLedgerStore((s) => s.printRetryQueue);
  const editNote = useLedgerStore((s) => s.editNote);
  const hasOriginalPrinted = useLedgerStore((s) => s.hasOriginalPrinted);
  const recordPrintAttempt = useLedgerStore((s) => s.recordPrintAttempt);
  const reissueFromQueue = useLedgerStore((s) => s.reissueFromQueue);
  const escalateQueueToHq = useLedgerStore((s) => s.escalateQueueToHq);

  useEffect(() => {
    if (
      branchParam &&
      BRANCH_IDS.includes(branchParam) &&
      branchParam !== activeBranchId
    ) {
      setActiveBranchId(branchParam);
    }
  }, [branchParam, activeBranchId, setActiveBranchId]);

  const branch = BRANCH_REGISTRY[activeBranchId];

  // ~400ms loading skeleton
  const [loadedBranch, setLoadedBranch] = useState<BranchId | null>(null);
  const loading = loadedBranch !== activeBranchId;
  useEffect(() => {
    const timer = window.setTimeout(() => setLoadedBranch(activeBranchId), 400);
    return () => window.clearTimeout(timer);
  }, [activeBranchId]);

  const [errorDismissed, setErrorDismissed] = useState(false);
  const showError = isErrorParam && !errorDismissed;

  // 1s tick for 5-minute edit window countdowns
  const [nowMs, setNowMs] = useState(() => Date.now());
  const branchTodayIso = getBranchTodayIso(activeBranchId);
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // S1 Register filters
  const [typeFilter, setTypeFilter] = useState<LedgerTxnType | "ALL">("ALL");
  const [currencyFilter, setCurrencyFilter] = useState<CurrencyCode | "ALL">(
    "ALL",
  );
  const [noteFilter, setNoteFilter] = useState<NoteCondition | "ALL">("ALL");
  const [searchText, setSearchText] = useState("");

  // S1 Overlays
  const [timelineTxn, setTimelineTxn] = useState<LedgerTransaction | null>(
    null,
  );
  const [reprintTxn, setReprintTxn] = useState<LedgerTransaction | null>(null);
  const [editNoteTxn, setEditNoteTxn] = useState<LedgerTransaction | null>(
    null,
  );
  const [editNoteValue, setEditNoteValue] = useState("");
  const [reversalTxn, setReversalTxn] = useState<LedgerTransaction | null>(
    null,
  );

  // S3 Katha Statement state
  const [stmtCustomerSearch, setStmtCustomerSearch] = useState("");
  const [stmtCustomerId, setStmtCustomerId] = useState(
    customers[0]?.id ?? "",
  );
  const [stmtCurrency, setStmtCurrency] = useState<CurrencyCode>(
    branch.primaryCurrency,
  );
  const [exportStatementOpen, setExportStatementOpen] = useState(false);

  // S3 Print Retry Queue state
  const [managerUnavailable, setManagerUnavailable] = useState(false);
  const [reissueTarget, setReissueTarget] = useState<PrintRetryItem | null>(
    null,
  );
  const [reissueReason, setReissueReason] = useState("");
  const [reissuePinOpen, setReissuePinOpen] = useState(false);

  const effectiveStmtCustomerId = useMemo(() => {
    if (customers.some((c) => c.id === stmtCustomerId)) return stmtCustomerId;
    return customers[0]?.id ?? "";
  }, [customers, stmtCustomerId]);

  const filteredStatementCustomers = useMemo(() => {
    const q = stmtCustomerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q),
    );
  }, [customers, stmtCustomerSearch]);

  const filteredTransactions = useMemo(() => {
    if (isEmptyMode) return [];
    const q = searchText.trim().toLowerCase();

    return transactions.filter((t) => {
      if (
        timeframe.preset === "Today" &&
        t.createdAtLabel.slice(0, 10) !== branchTodayIso
      ) {
        return false;
      }
      if (typeFilter !== "ALL" && t.type !== typeFilter) return false;
      if (
        currencyFilter !== "ALL" &&
        t.primaryAmount.currency !== currencyFilter &&
        t.secondaryAmount?.currency !== currencyFilter
      ) {
        return false;
      }
      if (noteFilter !== "ALL" && t.noteCondition !== noteFilter) return false;
      if (q) {
        const party = (
          t.customerName ??
          t.walkInParty?.fullName ??
          ""
        ).toLowerCase();
        const recv = (t.receiverCustomerName ?? "").toLowerCase();
        if (
          !t.ref.toLowerCase().includes(q) &&
          !party.includes(q) &&
          !recv.includes(q) &&
          !t.narration.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [
    transactions,
    isEmptyMode,
    timeframe.preset,
    branchTodayIso,
    typeFilter,
    currencyFilter,
    noteFilter,
    searchText,
  ]);

  const stmtCustomer = customers.find((c) => c.id === effectiveStmtCustomerId);

  const statementData = useMemo(() => {
    if (!stmtCustomer || isEmptyMode) {
      return {
        rows: [] as StatementRow[],
        opening: createMoney("0.00", stmtCurrency),
        closing: createMoney("0.00", stmtCurrency),
      };
    }

    const relevant = transactions
      .filter(
        (t) =>
          (t.creditedCustomerId === stmtCustomer.id &&
            t.creditedAmount?.currency === stmtCurrency) ||
          (t.debitedCustomerId === stmtCustomer.id &&
            t.debitedAmount?.currency === stmtCurrency),
      )
      .slice()
      .sort((a, b) => a.createdAtMs - b.createdAtMs);

    // Derive opening balance so closing matches current pocket Available
    let netDelta = new Decimal(0);
    for (const t of relevant) {
      if (
        t.creditedCustomerId === stmtCustomer.id &&
        t.creditedAmount?.currency === stmtCurrency
      ) {
        netDelta = netDelta.add(new Decimal(t.creditedAmount.amount));
      }
      if (
        t.debitedCustomerId === stmtCustomer.id &&
        t.debitedAmount?.currency === stmtCurrency
      ) {
        netDelta = netDelta.sub(new Decimal(t.debitedAmount.amount));
      }
    }

    const closingDec = new Decimal(
      stmtCustomer.pockets[stmtCurrency].available.amount,
    );
    const openingDec = closingDec.sub(netDelta);

    const { rows } = relevant.reduce<{
      running: Decimal;
      rows: StatementRow[];
    }>(
      (acc, t) => {
        const creditAmt =
          t.creditedCustomerId === stmtCustomer.id &&
          t.creditedAmount?.currency === stmtCurrency
            ? t.creditedAmount.amount
            : "0.00";
        const debitAmt =
          t.debitedCustomerId === stmtCustomer.id &&
          t.debitedAmount?.currency === stmtCurrency
            ? t.debitedAmount.amount
            : "0.00";

        const nextRunning = acc.running
          .add(new Decimal(creditAmt))
          .sub(new Decimal(debitAmt));

        const depositorNote =
          t.type === "Cash Deposit"
            ? t.depositorMode === "Third-Party" && t.thirdPartyDepositor
              ? ` · Deposited by: Third-Party ${t.thirdPartyDepositor.fullName}`
              : " · Deposited by: Self"
            : "";

        return {
          running: nextRunning,
          rows: [
            ...acc.rows,
            {
              id: t.id,
              date: t.createdAtLabel,
              ref: t.ref,
              narration: `${t.narration}${depositorNote} · Handled by ${t.createdBy}`,
              debit: createMoney(debitAmt, stmtCurrency),
              credit: createMoney(creditAmt, stmtCurrency),
              runningBalance: createMoney(nextRunning.toFixed(2), stmtCurrency),
            },
          ],
        };
      },
      { running: openingDec, rows: [] },
    );

    return {
      rows,
      opening: createMoney(openingDec.toFixed(2), stmtCurrency),
      closing: createMoney(closingDec.toFixed(2), stmtCurrency),
    };
  }, [stmtCustomer, transactions, stmtCurrency, isEmptyMode]);

  const branchQueue = useMemo(
    () =>
      isEmptyMode
        ? []
        : printRetryQueue.filter((q) => q.branchId === activeBranchId),
    [printRetryQueue, activeBranchId, isEmptyMode],
  );

  const registerColumns: ColumnDef<LedgerTransaction>[] = useMemo(
    () => [
      {
        accessorKey: "ref",
        header: "Reference",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-primary">
            {row.original.ref}
          </span>
        ),
      },
      {
        accessorKey: "createdAtLabel",
        header: "Date / Time",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground whitespace-nowrap">
            {row.original.createdAtLabel}
          </span>
        ),
      },
      {
        accessorKey: "type",
        header: "Type",
        cell: ({ row }) => (
          <span className="text-xs font-medium">{row.original.type}</span>
        ),
      },
      {
        id: "party",
        header: "Customer / Walk-In",
        cell: ({ row }) => {
          const t = row.original;
          if (t.type === "Katha-to-Katha Transfer") {
            return (
              <span className="text-xs">
                {t.customerName} → {t.receiverCustomerName}
              </span>
            );
          }
          if (t.walkInParty) {
            return (
              <span className="text-xs">
                {t.walkInParty.fullName}{" "}
                <span className="text-muted-foreground">(Walk-In)</span>
              </span>
            );
          }
          return <span className="text-xs">{t.customerName ?? "—"}</span>;
        },
      },
      {
        id: "amount",
        header: () => <div className="text-right">Amount</div>,
        cell: ({ row }) => {
          const t = row.original;
          return (
            <div className="space-y-0.5 text-right">
              <div>
                <MoneyDisplay value={t.primaryAmount} alignRight />
              </div>
              {t.secondaryAmount ? (
                <div>
                  <MoneyDisplay
                    value={t.secondaryAmount}
                    alignRight
                    className="text-xs text-muted-foreground"
                  />
                </div>
              ) : null}
            </div>
          );
        },
      },
      {
        id: "rate",
        header: "Rate",
        cell: ({ row }) =>
          row.original.pair && row.original.rateUsed ? (
            <span className="font-mono text-xs">
              {row.original.pair} @ {row.original.rateUsed}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          ),
      },
      {
        accessorKey: "noteCondition",
        header: "Note Condition",
        cell: ({ row }) => (
          <StatusPill
            label={row.original.noteCondition}
            variant={
              row.original.noteCondition === "Normal" ? "success" : "warning"
            }
          />
        ),
      },
      {
        id: "editState",
        header: "Status / Edit Window",
        cell: ({ row }) => {
          const t = row.original;
          if (t.status === "Reversed") {
            return <StatusPill preset="Reversed" />;
          }
          if (t.reversalPendingHq) {
            return <StatusPill preset="Pending HQ approval" />;
          }
          const remainingSec = Math.max(
            0,
            Math.floor((300_000 - (nowMs - t.createdAtMs)) / 1000),
          );
          if (remainingSec > 0) {
            return (
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-mono font-medium text-amber-800 tabular-nums">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {formatCountdown(remainingSec)}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-6 px-2 text-[11px] gap-1"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditNoteTxn(t);
                    setEditNoteValue(t.narration);
                  }}
                >
                  <Pencil className="h-3 w-3" aria-hidden="true" />
                  Edit note
                </Button>
                {t.type !== "Reversal" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-6 px-2 text-[11px]"
                    onClick={(e) => {
                      e.stopPropagation();
                      setReversalTxn(t);
                    }}
                  >
                    Request Reversal
                  </Button>
                ) : null}
              </div>
            );
          }
          return (
            <div className="flex items-center gap-1.5">
              <StatusPill label="Locked" variant="neutral" icon={Lock} />
              {t.type !== "Reversal" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => setReversalTxn(t)}
                >
                  Request Reversal
                </Button>
              ) : null}
            </div>
          );
        },
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs gap-1"
              onClick={() => setTimelineTxn(row.original)}
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              Timeline
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs gap-1"
              onClick={() => setReprintTxn(row.original)}
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Copy / Reprint
            </Button>
          </div>
        ),
      },
    ],
    [nowMs],
  );

  const statementColumns: ColumnDef<StatementRow>[] = useMemo(
    () => [
      {
        accessorKey: "date",
        header: "Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.date}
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
        accessorKey: "narration",
        header: "Narration",
        cell: ({ row }) => (
          <span className="text-xs">{row.original.narration}</span>
        ),
      },
      {
        accessorKey: "debit",
        header: () => <div className="text-right">Debit</div>,
        cell: ({ row }) => <MoneyDisplay value={row.original.debit} alignRight />,
      },
      {
        accessorKey: "credit",
        header: () => <div className="text-right">Credit</div>,
        cell: ({ row }) => <MoneyDisplay value={row.original.credit} alignRight />,
      },
      {
        accessorKey: "runningBalance",
        header: () => <div className="text-right">Running Balance</div>,
        cell: ({ row }) => (
          <MoneyDisplay
            value={row.original.runningBalance}
            alignRight
            className="font-semibold"
          />
        ),
      },
    ],
    [],
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="BR-03 — Counter Transactions, Katha & Due Management"
          description="Loading local transaction register..."
        />
        <Skeleton className="h-20 w-full rounded-lg" />
        <Skeleton className="h-80 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="BR-03 — Counter Transactions, Katha & Due Management"
        description={`${branch.label} · Counter register, deposits, withdrawals, walk-in swaps, K2K, statements, and print retry`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              className="gap-1.5"
              onClick={() => openCounterModal("deposit")}
            >
              <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
              New Cash Deposit
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => openCounterModal("withdrawal")}
            >
              <ArrowUpFromLine className="h-3.5 w-3.5" aria-hidden="true" />
              New Cash Withdrawal
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => openCounterModal("swap")}
            >
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
              Walk-In Swap
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => openCounterModal("k2k")}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Katha-to-Katha
            </Button>
          </div>
        }
      />

      <Tabs defaultValue="register" className="space-y-4">
        <TabsList>
          <TabsTrigger value="register">1. Local Transaction Register</TabsTrigger>
          <TabsTrigger value="loans">2. Active Loans &amp; Dues</TabsTrigger>
          <TabsTrigger value="statements">
            3. Katha Statements &amp; Print Retry Queue
          </TabsTrigger>
        </TabsList>

        {/* S1: Local Transaction Register */}
        <TabsContent value="register">
          <SectionCard
            title="Local Transaction Register"
            description={`Showing ${timeframe.preset} transactions · Currencies displayed separately per row`}
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Search ref, customer, note..."
                    aria-label="Search register"
                    className="pl-8"
                  />
                </div>

                <Select
                  value={typeFilter}
                  onValueChange={(v) =>
                    setTypeFilter(v as LedgerTxnType | "ALL")
                  }
                >
                  <SelectTrigger aria-label="Filter by transaction type">
                    <SelectValue placeholder="All Types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Types</SelectItem>
                    <SelectItem value="Cash Deposit">Cash Deposit</SelectItem>
                    <SelectItem value="Cash Withdrawal">
                      Cash Withdrawal
                    </SelectItem>
                    <SelectItem value="Walk-In Swap">Walk-In Swap</SelectItem>
                    <SelectItem value="Katha-to-Katha Transfer">
                      Katha-to-Katha Transfer
                    </SelectItem>
                    <SelectItem value="Loan Disbursement">
                      Loan Disbursement
                    </SelectItem>
                    <SelectItem value="Loan Repayment">
                      Loan Repayment
                    </SelectItem>
                    <SelectItem value="FX Conversion">FX Conversion</SelectItem>
                    <SelectItem value="Quota Draw">Quota Draw</SelectItem>
                    <SelectItem value="Reversal">Reversal</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={currencyFilter}
                  onValueChange={(v) =>
                    setCurrencyFilter(v as CurrencyCode | "ALL")
                  }
                >
                  <SelectTrigger aria-label="Filter by currency">
                    <SelectValue placeholder="All Currencies" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Currencies</SelectItem>
                    {CURRENCY_CODES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={noteFilter}
                  onValueChange={(v) =>
                    setNoteFilter(v as NoteCondition | "ALL")
                  }
                >
                  <SelectTrigger aria-label="Filter by note condition">
                    <SelectValue placeholder="All Note Conditions" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Note Conditions</SelectItem>
                    <SelectItem value="Normal">Normal</SelectItem>
                    <SelectItem value="Damaged">Damaged</SelectItem>
                    <SelectItem value="Mixed Bundle">Mixed Bundle</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {showError ? (
                <ErrorState
                  title="Transaction Register Unavailable"
                  description="Simulated error triggered via ?error=1."
                  onRetry={() => setErrorDismissed(true)}
                />
              ) : (
                <DataTable
                  columns={registerColumns}
                  data={filteredTransactions}
                  searchPlaceholder="Quick filter visible rows..."
                  pageSize={10}
                  emptyTitle="No transactions found"
                  emptyDescription="Try clearing filters or changing the header TimeframeFilter."
                />
              )}
            </div>
          </SectionCard>
        </TabsContent>

        {/* S2: Active Loans & Dues Tab */}
        <TabsContent value="loans">
          <ActiveLoansSection
            isEmptyMode={isEmptyMode}
            showError={showError}
            onRetryError={() => setErrorDismissed(true)}
          />
        </TabsContent>

        {/* S3: Katha Statements & Print Retry Queue */}
        <TabsContent value="statements" className="space-y-6">
          <SectionCard
            title="Katha Statement"
            description="Single-currency running balance statement computed from customer pocket and register transactions."
            actions={
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="gap-1.5"
                disabled={!stmtCustomer}
                onClick={() => setExportStatementOpen(true)}
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Export Statement
              </Button>
            }
          >
            <div className="space-y-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-xl">
                  <FormField label="Search Customer" htmlFor="stmt-cust-search">
                    <Input
                      id="stmt-cust-search"
                      value={stmtCustomerSearch}
                      onChange={(e) => setStmtCustomerSearch(e.target.value)}
                      placeholder="Filter customer name or ID..."
                    />
                  </FormField>
                  <FormField label="Customer" htmlFor="stmt-cust-select">
                    <Select
                      value={effectiveStmtCustomerId}
                      onValueChange={setStmtCustomerId}
                    >
                      <SelectTrigger id="stmt-cust-select">
                        <SelectValue placeholder="Select customer..." />
                      </SelectTrigger>
                      <SelectContent>
                        {filteredStatementCustomers.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.fullName} ({c.id})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                </div>

                <CurrencyTabs
                  value={stmtCurrency}
                  onValueChange={setStmtCurrency}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <StatCard
                  title={`Opening Balance (${stmtCurrency})`}
                  value={statementData.opening}
                  subLabel={stmtCustomer?.fullName ?? "No customer selected"}
                />
                <StatCard
                  title={`Closing Balance (${stmtCurrency})`}
                  value={statementData.closing}
                  subLabel={`Timeframe: ${timeframe.preset}`}
                />
              </div>

              <DataTable
                columns={statementColumns}
                data={statementData.rows}
                searchPlaceholder="Filter statement rows..."
                pageSize={8}
                emptyTitle="No statement entries"
                emptyDescription={`No ${stmtCurrency} entries found for this customer.`}
              />
            </div>
          </SectionCard>

          <SectionCard
            title="Print Retry Queue"
            description="Only requested prints that experienced a printer jam appear here."
            actions={
              <div className="flex items-center gap-2">
                <Checkbox
                  id="mgr-unavailable"
                  checked={managerUnavailable}
                  onCheckedChange={(checked) =>
                    setManagerUnavailable(Boolean(checked))
                  }
                />
                <Label htmlFor="mgr-unavailable" className="text-xs cursor-pointer">
                  Manager unavailable
                </Label>
              </div>
            }
          >
            {branchQueue.length === 0 ? (
              <EmptyState
                title="Print Retry Queue is empty"
                description="Requested prints that jam will appear here for Manager PIN ORIGINAL reissue."
              />
            ) : (
              <ul className="divide-y divide-border">
                {branchQueue.map((item) => (
                  <li
                    key={item.id}
                    className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-primary">
                          {item.ref}
                        </span>
                        <Badge variant="outline" className="text-[11px]">
                          {item.templateTitle}
                        </Badge>
                        <StatusPill
                          label={item.status}
                          variant={
                            item.status === "Pending Retry" ? "warning" : "info"
                          }
                        />
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Requested by {item.requestedBy} · {item.requestedAt}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setReissueTarget(item);
                          setReissueReason("");
                        }}
                      >
                        Reissue ORIGINAL (Manager PIN)
                      </Button>
                      {managerUnavailable ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            escalateQueueToHq(item.id);
                            toast.info("Escalated to HQ Backup Approver", {
                              description: item.ref,
                            });
                          }}
                        >
                          Escalate to HQ Backup Approver
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </TabsContent>
      </Tabs>

      {/* Edit Note within 5-minute edit window */}
      <Dialog
        open={Boolean(editNoteTxn)}
        onOpenChange={(open) => {
          if (!open) setEditNoteTxn(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Narration — {editNoteTxn?.ref}</DialogTitle>
            <DialogDescription>
              Permitted within the 5-minute edit window only. Logged in the transaction timeline.
            </DialogDescription>
          </DialogHeader>
          <FormField label="Narration / Note" htmlFor="edit-note-input" required>
            <Input
              id="edit-note-input"
              value={editNoteValue}
              onChange={(e) => setEditNoteValue(e.target.value)}
            />
          </FormField>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditNoteTxn(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (!editNoteTxn || !editNoteValue.trim()) return;
                const ok = editNote(
                  activeBranchId,
                  editNoteTxn.id,
                  editNoteValue,
                );
                if (ok) {
                  toast.success("Note updated within edit window");
                } else {
                  toast.error("Edit window has expired (Locked)");
                }
                setEditNoteTxn(null);
              }}
            >
              Save Note
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Timeline Drawer */}
      <TimelineDrawer
        open={Boolean(timelineTxn)}
        onOpenChange={(open) => {
          if (!open) setTimelineTxn(null);
        }}
        title={timelineTxn ? `Timeline — ${timelineTxn.ref}` : "Timeline"}
        subtitle={
          timelineTxn
            ? `${timelineTxn.type} · ${
                timelineTxn.customerName ??
                timelineTxn.walkInParty?.fullName ??
                ""
              }`
            : undefined
        }
        events={timelineTxn ? timelineTxn.timeline : []}
      />

      {/* Register Copy / Reprint PrintDialog */}
      {reprintTxn ? (
        <PrintDialog
          open={Boolean(reprintTxn)}
          onOpenChange={(open) => {
            if (!open) setReprintTxn(null);
          }}
          title={`${reprintTxn.type} Receipt`}
          referenceCode={reprintTxn.ref}
          branchLabel={branch.label}
          timestamp={`${reprintTxn.createdAtLabel} (${branch.utcOffsetLabel})`}
          watermark={
            hasOriginalPrinted(reprintTxn.ref) ? "COPY / REPRINT" : "ORIGINAL"
          }
          defaultCustomerCopy={false}
          defaultOfficeCopy={false}
          skipLabel="Skip (no print)"
          onPrintConfirm={() => {
            const res = recordPrintAttempt(
              activeBranchId,
              reprintTxn.ref,
              `${reprintTxn.type} Receipt`,
              reprintTxn.createdBy,
            );
            if (res.queued) {
              toast.warning(
                "Printer jam simulated — job added to Print Retry Queue",
              );
            } else {
              toast.success(`Receipt printed (${res.mode})`);
            }
          }}
        >
          <div className="grid grid-cols-2 gap-y-1.5 gap-x-4">
            <span className="text-slate-500">Reference:</span>
            <span className="font-mono font-semibold">{reprintTxn.ref}</span>
            <span className="text-slate-500">Customer / Party:</span>
            <span className="font-medium">
              {reprintTxn.customerName ??
                reprintTxn.walkInParty?.fullName ??
                "Walk-In"}
            </span>
            <span className="text-slate-500">Amount:</span>
            <MoneyDisplay
              value={reprintTxn.primaryAmount}
              className="font-semibold"
            />
            {reprintTxn.secondaryAmount ? (
              <>
                <span className="text-slate-500">Converted / Payout:</span>
                <MoneyDisplay
                  value={reprintTxn.secondaryAmount}
                  className="font-semibold"
                />
              </>
            ) : null}
            <span className="text-slate-500">Authorization:</span>
            <span>Authorised by Staff PIN</span>
          </div>
        </PrintDialog>
      ) : null}

      {/* Export Katha Statement Dialog */}
      {stmtCustomer ? (
        <Dialog
          open={exportStatementOpen}
          onOpenChange={setExportStatementOpen}
        >
          <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
            <DialogHeader className="no-print">
              <DialogTitle>
                Katha Statement ({stmtCurrency}) — {stmtCustomer.fullName}
              </DialogTitle>
              <DialogDescription>
                Single-currency A4 statement ({stmtCurrency} only).
              </DialogDescription>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto rounded-md border border-border bg-slate-100 p-4">
              <PrintSheet
                title={`Katha Statement (${stmtCurrency})`}
                referenceCode={`STMT-${stmtCustomer.id}-${stmtCurrency}`}
                branchLabel={branch.label}
                timestamp={timeframe.preset}
                watermark={
                  hasOriginalPrinted(`STMT-${stmtCustomer.id}-${stmtCurrency}`)
                    ? "COPY / REPRINT"
                    : "ORIGINAL"
                }
                printCustomerCopy
                printOfficeCopy={false}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span>
                      Customer: <strong>{stmtCustomer.fullName}</strong> (
                      {stmtCustomer.id})
                    </span>
                    <CurrencyChip currency={stmtCurrency} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 rounded border border-slate-200 p-2 text-xs">
                    <div>
                      Opening:{" "}
                      <MoneyDisplay
                        value={statementData.opening}
                        className="font-semibold"
                      />
                    </div>
                    <div className="text-right">
                      Closing:{" "}
                      <MoneyDisplay
                        value={statementData.closing}
                        className="font-semibold"
                      />
                    </div>
                  </div>
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="border-b border-slate-300 text-left">
                        <th className="py-1">Date</th>
                        <th className="py-1">Ref</th>
                        <th className="py-1">Narration</th>
                        <th className="py-1 text-right">Debit</th>
                        <th className="py-1 text-right">Credit</th>
                        <th className="py-1 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {statementData.rows.map((r) => (
                        <tr key={r.id} className="border-b border-slate-100">
                          <td className="py-1 font-mono">{r.date}</td>
                          <td className="py-1 font-mono">{r.ref}</td>
                          <td className="py-1">{r.narration}</td>
                          <td className="py-1 text-right font-mono">
                            <MoneyDisplay value={r.debit} alignRight />
                          </td>
                          <td className="py-1 text-right font-mono">
                            <MoneyDisplay value={r.credit} alignRight />
                          </td>
                          <td className="py-1 text-right font-mono">
                            <MoneyDisplay value={r.runningBalance} alignRight />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </PrintSheet>
            </div>
            <DialogFooter className="no-print">
              <Button
                type="button"
                variant="outline"
                onClick={() => setExportStatementOpen(false)}
              >
                Close
              </Button>
              <Button
                type="button"
                className="gap-1.5"
                onClick={() => {
                  const res = recordPrintAttempt(
                    activeBranchId,
                    `STMT-${stmtCustomer.id}-${stmtCurrency}`,
                    `Katha Statement (${stmtCurrency})`,
                    branch.label,
                  );
                  if (res.queued) {
                    toast.warning(
                      "Printer jam simulated — job added to Print Retry Queue",
                    );
                  } else {
                    window.print();
                  }
                }}
              >
                <Printer className="h-4 w-4" />
                Print Statement
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}

      {/* Reissue ORIGINAL Reason Dialog */}
      <Dialog
        open={Boolean(reissueTarget)}
        onOpenChange={(open) => {
          if (!open) setReissueTarget(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Reissue ORIGINAL — {reissueTarget?.ref}
            </DialogTitle>
            <DialogDescription>
              Provide a mandatory reason for reissuing the ORIGINAL print, then authorize with Manager PIN.
            </DialogDescription>
          </DialogHeader>
          <FormField label="Reissue Reason" htmlFor="reissue-reason" required>
            <Input
              id="reissue-reason"
              value={reissueReason}
              onChange={(e) => setReissueReason(e.target.value)}
              placeholder="e.g. Paper jam cleared on counter printer"
            />
          </FormField>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setReissueTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!reissueReason.trim()}
              onClick={() => setReissuePinOpen(true)}
            >
              Continue to Manager PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={reissuePinOpen}
        onOpenChange={setReissuePinOpen}
        variant="Manager PIN"
        title="Authorize ORIGINAL Reissue"
        reason={`Confirm Branch Manager PIN to reissue ORIGINAL for ${reissueTarget?.ref ?? ""}.`}
        onVerified={() => {
          if (!reissueTarget) return;
          reissueFromQueue(reissueTarget.id, reissueReason.trim());
          toast.success(`Reissued ORIGINAL for ${reissueTarget.ref}`);
          setReissueTarget(null);
          setReissueReason("");
        }}
      />

      <LocalReversalModal
        open={Boolean(reversalTxn)}
        onOpenChange={(open) => {
          if (!open) setReversalTxn(null);
        }}
        txn={reversalTxn}
      />
    </div>
  );
}
