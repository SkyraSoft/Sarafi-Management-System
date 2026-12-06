import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  History,
  Landmark,
  Lock,
  Printer,
  RefreshCw,
  ShieldAlert,
  Vault,
} from "lucide-react";
import { toast } from "sonner";
import { BRANCH_IDS, BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import Decimal from "decimal.js";
import { createMoney } from "@/lib/money";
import {
  getBranchFlowCards,
  getBranchQueues,
  getBranchStartOfDay,
  type FlowCardData,
  type FlowTransactionItem,
  type StartOfDayItem,
} from "@/mock/branch-dashboard";
import {
  getBranchActivityFeed,
  getBranchFailedNotifications,
  getNextLiveActivityItem,
  type ActivityFeedItem,
} from "@/mock/activity-feed";
import { MOCK_BRANCH_NOTIFICATIONS } from "@/mock/notifications";
import { INITIAL_LEDGERS_BY_BRANCH, type LedgerTransaction } from "@/mock/ledgers";
import { useBusinessDayStore } from "@/stores/businessDayStore";
import { computeUsablePhysicalCash, useCashStore } from "@/stores/cashStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useFaxesStore } from "@/stores/faxesStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useTimeframeStore } from "@/stores/timeframeStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CurrencyChip,
  CurrencyTabs,
  DataTable,
  EmptyState,
  ErrorState,
  MoneyDisplay,
  PageHeader,
  PrintDialog,
  SectionCard,
  StatCard,
  StatusPill,
  TimelineDrawer,
} from "@/components/sarafi";

interface PrintAuditEntry {
  id: string;
  timestamp: string;
  reference: string;
  customer: string;
  watermark: "COPY / REPRINT";
}

function formatCountdown(remainingSeconds: number): string {
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function DashboardPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const isEmptyMode = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";
  const isDevQuery = searchParams.get("dev") === "1";
  const dayStartParamPending = searchParams.get("daystart") === "pending";
  const branchParam = searchParams.get("branch") as BranchId | null;

  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const setActiveBranchId = useDevBranchStore((s) => s.setActiveBranchId);
  const currentDay = useBusinessDayStore(
    (s) => s.currentDayByBranch[activeBranchId],
  );
  const history = useBusinessDayStore(
    (s) => s.historyByBranch[activeBranchId],
  );
  const setPendingForDev = useBusinessDayStore((s) => s.setPendingForDev);
  const forceOpenForDev = useBusinessDayStore((s) => s.forceOpenForDev);

  const timeframe = useTimeframeStore((s) => s.timeframe);

  // Sync optional ?branch= query param for dev/verification previews
  useEffect(() => {
    if (branchParam && BRANCH_IDS.includes(branchParam) && branchParam !== activeBranchId) {
      setActiveBranchId(branchParam);
    }
  }, [branchParam, activeBranchId, setActiveBranchId]);

  // Sync optional ?daystart=pending query param for dev/verification previews
  useEffect(() => {
    if (dayStartParamPending) {
      setPendingForDev(activeBranchId);
    }
  }, [dayStartParamPending, activeBranchId, setPendingForDev]);

  const branch = BRANCH_REGISTRY[activeBranchId];
  const isDayOpen = currentDay?.status === "Open";
  const hasUnresolvedFaraq = useMemo(
    () =>
      history.some((d) =>
        d.faraqEntries.some((f) => f.status === "Pending HQ Investigation"),
      ),
    [history],
  );

  // Loading skeleton simulation (~400ms) on mount or branch switch
  const [loadedBranch, setLoadedBranch] = useState<BranchId | null>(null);
  const loading = loadedBranch !== activeBranchId;
  useEffect(() => {
    const timer = window.setTimeout(() => setLoadedBranch(activeBranchId), 400);
    return () => window.clearTimeout(timer);
  }, [activeBranchId]);

  // S3 & S4 currency tabs default to branch's primary currency
  const [positionsOverride, setPositionsOverride] = useState<{
    branchId: BranchId;
    currency: CurrencyCode;
  } | null>(null);
  const [summaryOverride, setSummaryOverride] = useState<{
    branchId: BranchId;
    currency: CurrencyCode;
  } | null>(null);

  const positionsCurrency =
    positionsOverride?.branchId === activeBranchId
      ? positionsOverride.currency
      : branch.primaryCurrency;
  const setPositionsCurrency = (currency: CurrencyCode) =>
    setPositionsOverride({ branchId: activeBranchId, currency });

  const summaryCurrency =
    summaryOverride?.branchId === activeBranchId
      ? summaryOverride.currency
      : branch.primaryCurrency;
  const setSummaryCurrency = (currency: CurrencyCode) =>
    setSummaryOverride({ branchId: activeBranchId, currency });

  // S1 flow drawer state
  const [selectedFlow, setSelectedFlow] = useState<FlowCardData | null>(null);

  // S5 Activity feed state + 20s live simulation + 1s edit countdown tick
  const [errorDismissed, setErrorDismissed] = useState(false);
  const feedError = isErrorParam && !errorDismissed;

  const [liveAddedByBranch, setLiveAddedByBranch] = useState<
    Partial<Record<BranchId, ActivityFeedItem[]>>
  >({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const [liveSeq, setLiveSeq] = useState(1);

  const feedItems = useMemo(() => {
    const base = getBranchActivityFeed(activeBranchId);
    const added = liveAddedByBranch[activeBranchId] ?? [];
    return [...added, ...base];
  }, [activeBranchId, liveAddedByBranch]);

  useEffect(() => {
    const countdownTimer = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(countdownTimer);
  }, []);

  useEffect(() => {
    if (isEmptyMode || feedError) return;
    const liveTimer = window.setInterval(() => {
      const baseCount = getBranchActivityFeed(activeBranchId).length;
      setLiveAddedByBranch((prev) => {
        const existingAdded = prev[activeBranchId] ?? [];
        if (existingAdded.length + baseCount >= 12) return prev;
        const nextItem = getNextLiveActivityItem(activeBranchId, liveSeq);
        return {
          ...prev,
          [activeBranchId]: [nextItem, ...existingAdded],
        };
      });
      setLiveSeq((n) => n + 1);
    }, 20_000);
    return () => window.clearInterval(liveTimer);
  }, [activeBranchId, isEmptyMode, feedError, liveSeq]);

  // S5 Timeline, Reprint & PrintAuditLog
  const [timelineItem, setTimelineItem] = useState<ActivityFeedItem | null>(null);
  const [reprintItem, setReprintItem] = useState<ActivityFeedItem | null>(null);
  const [printAuditLog, setPrintAuditLog] = useState<PrintAuditEntry[]>([]);

  const handleOpenReprint = (item: ActivityFeedItem) => {
    setReprintItem(item);
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes(),
    ).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
    setPrintAuditLog((prev) => [
      {
        id: `pa-${Date.now()}-${prev.length}`,
        timestamp: ts,
        reference: item.reference,
        customer: item.customer,
        watermark: "COPY / REPRINT",
      },
      ...prev,
    ]);
  };

  // Memoized branch datasets + live ledgerStore movements
  const liveTransactions = useLedgerStore(
    (s) => s.transactionsByBranch[activeBranchId],
  );
  const flowCards = useMemo(() => {
    if (isEmptyMode) return [];
    const base = getBranchFlowCards(activeBranchId, timeframe.preset);
    const seededIds = new Set(
      (INITIAL_LEDGERS_BY_BRANCH[activeBranchId] ?? []).map((t) => t.id),
    );
    const sessionTxns = (liveTransactions ?? []).filter(
      (t: LedgerTransaction) => t.status !== "Reversed" && !seededIds.has(t.id),
    );
    if (sessionTxns.length === 0) return base;

    return base.map((card) => {
      let extraTotal = new Decimal(0);
      const extraItems: FlowTransactionItem[] = [];
      for (const t of sessionTxns) {
        if (t.postings && t.postings.length > 0) {
          for (const p of t.postings) {
            if (p.currency !== card.currency) continue;
            const d = new Decimal(p.delta);
            const matches =
              (card.direction === "incoming" && d.gt(0)) ||
              (card.direction === "outgoing" && d.lt(0));
            if (matches) {
              const absAmt = d.abs();
              extraTotal = extraTotal.add(absAmt);
              extraItems.push({
                id: `${t.id}-${card.direction}-${p.currency}-${extraItems.length}`,
                time: t.createdAtLabel.split(" ")[1] ?? t.createdAtLabel,
                reference: t.ref,
                customer: t.customerName ?? t.walkInParty?.fullName ?? "Walk-In",
                type: t.type,
                amount: createMoney(absAmt.toFixed(2), card.currency),
              });
            }
          }
        }
      }
      if (extraItems.length === 0) return card;
      return {
        ...card,
        total: createMoney(
          new Decimal(card.total.amount).add(extraTotal).toFixed(2),
          card.currency,
        ),
        transactions: [...extraItems, ...card.transactions],
      };
    });
  }, [activeBranchId, timeframe.preset, isEmptyMode, liveTransactions]);
  const inboundScans = useFaxesStore((s) => s.inboundScans);
  const unlinkedChitsCount = useMemo(
    () =>
      inboundScans.filter(
        (scan) => scan.branchId === activeBranchId && scan.status === "Unlinked",
      ).length,
    [inboundScans, activeBranchId],
  );
  const queueCards = useMemo(() => {
    if (isEmptyMode) return [];
    return getBranchQueues(activeBranchId).map((q) =>
      q.id === "q-chits" ? { ...q, count: unlinkedChitsCount } : q,
    );
  }, [activeBranchId, isEmptyMode, unlinkedChitsCount]);
  const liveCashState = useCashStore(
    (s) => s.positions[activeBranchId][positionsCurrency],
  );
  const cashPositions = useMemo(() => {
    let dmgSum = new Decimal(0);
    for (const b of liveCashState.damagedBucket) {
      if (!b.isCounterfeit) dmgSum = dmgSum.add(new Decimal(b.amount.amount));
    }
    let citSum = new Decimal(0);
    for (const c of liveCashState.cit) {
      if (c.status === "In Transit") citSum = citSum.add(new Decimal(c.amount.amount));
    }
    return {
      currency: positionsCurrency,
      drawers: liveCashState.drawers,
      mainSafe: liveCashState.mainSafe,
      damagedBucket: createMoney(dmgSum.toFixed(2), positionsCurrency),
      cit: createMoney(citSum.toFixed(2), positionsCurrency),
      usablePhysicalCash: computeUsablePhysicalCash(liveCashState),
      bankAccounts: liveCashState.bankAccounts.map((b) => ({
        id: b.id,
        accountName: b.accountName,
        usableBankBalance: b.usableBankBalance,
      })),
    };
  }, [liveCashState, positionsCurrency]);
  const startOfDayData = useMemo(
    () => getBranchStartOfDay(activeBranchId),
    [activeBranchId],
  );
  const failedNotifications = useMemo(
    () => (isEmptyMode ? [] : getBranchFailedNotifications(activeBranchId)),
    [activeBranchId, isEmptyMode],
  );

  const flowDrawerColumns: ColumnDef<FlowTransactionItem>[] = useMemo(
    () => [
      {
        accessorKey: "time",
        header: "Time",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.time}
          </span>
        ),
      },
      {
        accessorKey: "reference",
        header: "Reference",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium">
            {row.original.reference}
          </span>
        ),
      },
      { accessorKey: "customer", header: "Customer" },
      { accessorKey: "type", header: "Type" },
      {
        accessorKey: "amount",
        header: () => <div className="text-right">Amount</div>,
        cell: ({ row }) => <MoneyDisplay value={row.original.amount} alignRight />,
      },
    ],
    [],
  );

  const activityColumns: ColumnDef<ActivityFeedItem>[] = useMemo(
    () => [
      {
        accessorKey: "time",
        header: "Time",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.time}
          </span>
        ),
      },
      {
        accessorKey: "reference",
        header: "Reference",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium">
            {row.original.reference}
          </span>
        ),
      },
      { accessorKey: "customer", header: "Customer" },
      { accessorKey: "type", header: "Type" },
      {
        accessorKey: "amount",
        header: () => <div className="text-right">Amount</div>,
        cell: ({ row }) => <MoneyDisplay value={row.original.amount} alignRight />,
      },
      {
        id: "editWindow",
        header: "Edit Window",
        cell: ({ row }) => {
          const remaining = Math.max(
            0,
            300 - (row.original.initialAgeSeconds + elapsedSec),
          );
          if (remaining > 0) {
            return (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-mono font-medium text-amber-800 tabular-nums">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {formatCountdown(remaining)}
              </span>
            );
          }
          return <StatusPill label="Locked" variant="neutral" icon={Lock} />;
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
              onClick={() => setTimelineItem(row.original)}
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              Timeline
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs gap-1"
              onClick={() => handleOpenReprint(row.original)}
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Copy / Reprint
            </Button>
          </div>
        ),
      },
    ],
    [elapsedSec],
  );

  const filterBySummaryCurrency = (items: StartOfDayItem[]) =>
    isEmptyMode ? [] : items.filter((i) => i.amount.currency === summaryCurrency);

  const renderStartOfDayList = (title: string, items: StartOfDayItem[]) => {
    const filtered = filterBySummaryCurrency(items);
    return (
      <div className="rounded-lg border border-border bg-card p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground">
            {title}
          </h3>
          <CurrencyChip currency={summaryCurrency} />
        </div>
        {filtered.length === 0 ? (
          <EmptyState
            title="No items due"
            description={`No ${summaryCurrency} items in ${title.toLowerCase()}.`}
            className="py-5"
          />
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((item) => (
              <li key={item.id} className="py-2 first:pt-0 last:pb-0">
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      /HWL|Hawala|Wire|Recall/i.test(item.reference)
                        ? "/branch/transfers"
                        : "/branch/ledgers",
                    )
                  }
                  className="w-full text-left rounded-md p-1.5 -mx-1.5 hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-primary transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-primary">
                          {item.reference}
                        </span>
                        {item.carriedFromOffDay ? (
                          <Badge
                            variant="outline"
                            className="border-amber-300 bg-amber-50 text-amber-900 text-[10px] px-1.5 py-0"
                          >
                            Due (carried from off day)
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-xs font-medium text-foreground mt-0.5 truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {item.counterparty}
                      </p>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <MoneyDisplay
                        value={item.amount}
                        alignRight
                        className="text-xs font-semibold"
                      />
                      <div>
                        <StatusPill preset={item.status} />
                      </div>
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="BR-01 — Branch Dashboard & Start-of-Day Summary"
          description="Loading branch operational overview..."
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-24 w-full rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-24 w-full rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-56 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="BR-01 — Branch Dashboard & Start-of-Day Summary"
        description={`${branch.label} (${branch.utcOffsetLabel}) · Operational cash, queues, and daily worklist`}
      />

      {/* S1: Six Clickable Local Operational Cash & Bank Flow Cards */}
      <section aria-labelledby="s1-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="s1-heading" className="text-sm font-semibold text-foreground">
            1. Local Operational Cash &amp; Bank Flows ({timeframe.preset})
          </h2>
          <span className="text-xs text-muted-foreground">
            Click any card to inspect underlying transactions · Currencies kept strictly separate
          </span>
        </div>

        {flowCards.length === 0 ? (
          <EmptyState
            title="No flow records"
            description="No local operational cash or bank flows recorded for the selected timeframe."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {flowCards.map((card) => (
              <StatCard
                key={card.id}
                title={card.title}
                value={card.total}
                subLabel={
                  card.direction === "incoming"
                    ? "Operational cash & bank inflows"
                    : "Operational cash & bank outflows"
                }
                onClick={() => setSelectedFlow(card)}
              />
            ))}
          </div>
        )}
      </section>

      {/* S2: Four Local Operational Queue Cards */}
      <section aria-labelledby="s2-heading" className="space-y-3">
        <h2 id="s2-heading" className="text-sm font-semibold text-foreground">
          2. Local Operational Queues
        </h2>
        {queueCards.length === 0 ? (
          <EmptyState
            title="No active queues"
            description="All operational queues are currently empty."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {queueCards.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => navigate(q.to)}
                className="w-full rounded-lg border border-border bg-card p-4 text-left shadow-xs hover:border-primary/50 hover:bg-teal-50/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    {q.title}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
                  {q.count}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{q.subtitle}</p>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* S3: Teller Drawers, Main Vault & Local Bank Positions */}
      <SectionCard
        title="3. Teller Drawers, Main Vault & Local Bank Positions"
        description="Usable Physical Cash and Usable Bank Balance are tracked strictly separately per currency."
        actions={
          <CurrencyTabs
            value={positionsCurrency}
            onValueChange={setPositionsCurrency}
          />
        }
      >
        {isEmptyMode ? (
          <EmptyState
            title="No cash or bank positions"
            description={`No ${positionsCurrency} drawer, vault, or bank balances available.`}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Physical Cash Locations */}
            <div className="rounded-lg border border-border p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <div className="flex items-center gap-2">
                  <Vault className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-foreground">
                    Physical Cash Locations ({positionsCurrency})
                  </h3>
                </div>
                <CurrencyChip currency={positionsCurrency} />
              </div>

              <div className="space-y-2 text-xs">
                {cashPositions.drawers.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between py-1"
                  >
                    <span className="text-muted-foreground">{d.tellerName}</span>
                    <MoneyDisplay value={d.amount} alignRight />
                  </div>
                ))}
                <div className="flex items-center justify-between py-1">
                  <span className="text-muted-foreground">Main Safe</span>
                  <MoneyDisplay value={cashPositions.mainSafe} alignRight />
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-muted-foreground">Damaged Bucket (Non-Usable)</span>
                  <MoneyDisplay
                    value={cashPositions.damagedBucket}
                    alignRight
                    className="text-amber-700"
                  />
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-muted-foreground">Cash in Transit (CIT)</span>
                  <MoneyDisplay value={cashPositions.cit} alignRight />
                </div>
              </div>

              <div className="border-t border-border pt-3 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-primary">
                  Usable Physical Cash ({positionsCurrency})
                </span>
                <MoneyDisplay
                  value={cashPositions.usablePhysicalCash}
                  alignRight
                  className="text-base font-semibold text-foreground"
                />
              </div>
            </div>

            {/* Branch-Owned Bank Accounts */}
            <div className="rounded-lg border border-border p-4 space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-2.5">
                  <div className="flex items-center gap-2">
                    <Landmark className="h-4 w-4 text-primary" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-foreground">
                      Branch-Owned Bank Accounts ({positionsCurrency})
                    </h3>
                  </div>
                  <CurrencyChip currency={positionsCurrency} />
                </div>

                <div className="space-y-3">
                  {cashPositions.bankAccounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="rounded-md border border-border bg-muted/30 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2
                          className="h-4 w-4 text-muted-foreground shrink-0"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-foreground truncate">
                            {acc.accountName}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Usable Bank Balance ({positionsCurrency})
                          </p>
                        </div>
                      </div>
                      <MoneyDisplay
                        value={acc.usableBankBalance}
                        alignRight
                        className="text-sm font-semibold"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <p className="text-[11px] text-muted-foreground border-t border-border pt-2.5">
                Physical cash and bank balances are shown separately and are never combined into a single total.
              </p>
            </div>
          </div>
        )}
      </SectionCard>

      {/* S4: Start-of-Day Operational Summary & Urgent Alerts */}
      <SectionCard
        title="4. Start-of-Day Operational Summary & Urgent Alerts"
        description="Generated once per business day · AED, PKR, and SAR amounts kept strictly separate."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CurrencyTabs
              value={summaryCurrency}
              onValueChange={setSummaryCurrency}
            />
            {isDevQuery ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  isDayOpen
                    ? setPendingForDev(activeBranchId)
                    : forceOpenForDev(activeBranchId)
                }
              >
                Dev: {isDayOpen ? "Reset Day-Start Pending" : "Mark Opened"}
              </Button>
            ) : null}
          </div>
        }
      >
        <div className="space-y-5">
          {/* Day-Start Opening Status Line or Banner */}
          {isDayOpen && currentDay ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50/70 px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span>
                  Business day opened {currentDay.openedAt} ({branch.utcOffsetLabel}) (branch time)
                </span>
              </div>
              <Badge variant="outline" className="border-emerald-300 bg-white text-emerald-800 text-[11px]">
                Generated once per business day
              </Badge>
            </div>
          ) : (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3"
            >
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-amber-950">
                    Day-Start Opening Sign-Off pending
                  </p>
                  <p className="text-xs text-amber-900">
                    Generated once per business day upon Branch Manager PIN sign-off.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  navigate(
                    isDevQuery
                      ? "/branch/closing?section=opening&dev=1"
                      : "/branch/closing?section=opening",
                  )
                }
              >
                Complete Day-Start Opening
              </Button>
            </div>
          )}

          {/* 4 Summary Lists */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {renderStartOfDayList("Collect Today", startOfDayData.collectToday)}
            {renderStartOfDayList("Pay Today", startOfDayData.payToday)}
            {renderStartOfDayList(
              "Customer Fulfilment Due Today",
              startOfDayData.customerFulfilmentDueToday,
            )}
            {renderStartOfDayList(
              "Operational Follow-Ups Due Today",
              startOfDayData.operationalFollowUpsDueToday,
            )}
          </div>

          {/* Urgent Alerts */}
          <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-red-700" aria-hidden="true" />
                <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground">
                  Urgent Alerts
                </h3>
              </div>
              <span className="text-[11px] text-muted-foreground">
                No automatic account/quota freezes
              </span>
            </div>

            {isEmptyMode ? (
              <EmptyState
                title="No urgent alerts"
                description="All branch operational checks are clear."
                className="py-5"
              />
            ) : (
              <ul className="divide-y divide-border">
                {!isDayOpen ? (
                  <li className="py-2 first:pt-0">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          isDevQuery
                            ? "/branch/closing?section=opening&dev=1"
                            : "/branch/closing?section=opening",
                        )
                      }
                      className="w-full text-left flex items-center justify-between gap-3 rounded-md p-1.5 -mx-1.5 hover:bg-muted/60"
                    >
                      <div>
                        <p className="text-xs font-semibold text-amber-900">
                          Day-Start Opening Sign-Off
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Click to open BR-06 Day-Start Opening confirmation.
                        </p>
                      </div>
                      <StatusPill preset="Pending Activation" label="Pending Sign-Off" />
                    </button>
                  </li>
                ) : hasUnresolvedFaraq ? (
                  <li className="py-2 first:pt-0">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          isDevQuery
                            ? "/branch/closing?dev=1"
                            : "/branch/closing",
                        )
                      }
                      className="w-full text-left flex items-center justify-between gap-3 rounded-md p-1.5 -mx-1.5 hover:bg-muted/60"
                    >
                      <div>
                        <p className="text-xs font-semibold text-amber-900">
                          Unresolved Faraq
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Previous business day Faraq is Pending HQ Investigation.
                        </p>
                      </div>
                      <StatusPill preset="Pending HQ Investigation" />
                    </button>
                  </li>
                ) : null}
                {startOfDayData.urgentAlerts.map((alert) => (
                  <li key={alert.id} className="py-2 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          /Hawala|Wire|Recall/i.test(alert.category)
                            ? "/branch/transfers"
                            : /Closing|Faraq/i.test(alert.category)
                              ? "/branch/closing"
                              : "/branch/ledgers",
                        )
                      }
                      className="w-full text-left flex items-center justify-between gap-3 rounded-md p-1.5 -mx-1.5 hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground">
                          {alert.category} — {alert.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {alert.detail}
                        </p>
                      </div>
                      <StatusPill preset={alert.status} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </SectionCard>

      {/* S5: Branch Live Activity Feed & Notification Center */}
      <SectionCard
        title="5. Branch Live Activity Feed & Notification Center"
        description="Recent local transactions (live simulated arrival every 20s, capped at 12 items), 5-minute edit window, audit-logged reprints, and customer notification alerts."
        actions={
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="gap-1.5">
                <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                Print audit ({printAuditLog.length})
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-foreground">
                  In-Memory PrintAuditLog
                </p>
                {printAuditLog.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No reprints triggered yet in this session.
                  </p>
                ) : (
                  <ul className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
                    {printAuditLog.map((entry) => (
                      <li
                        key={entry.id}
                        className="rounded border border-border p-2 flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-mono font-medium">{entry.reference}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {entry.customer} · {entry.timestamp}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-[10px]">
                          {entry.watermark}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </PopoverContent>
          </Popover>
        }
      >
        <div className="space-y-6">
          {feedError ? (
            <ErrorState
              title="Live Activity Feed Unavailable"
              description="Simulated feed error triggered via ?error=1."
              onRetry={() => setErrorDismissed(true)}
            />
          ) : (
            <DataTable
              columns={activityColumns}
              data={isEmptyMode ? [] : feedItems}
              searchPlaceholder="Filter activity feed..."
              pageSize={6}
              emptyTitle="No recent branch activity"
              emptyDescription="New counter and transfer transactions will appear here."
            />
          )}

          {/* Sub-lists: Failed Customer Notifications & Branch Notification Center */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-lg border border-border p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground">
                  Failed Customer Notifications
                </h3>
                <StatusPill label="Non-Blocking" variant="neutral" />
              </div>
              {failedNotifications.length === 0 ? (
                <EmptyState
                  title="No failed notifications"
                  description="All customer receipts and reminders delivered cleanly."
                  className="py-5"
                />
              ) : (
                <ul className="divide-y divide-border">
                  {failedNotifications.map((fn) => (
                    <li
                      key={fn.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground">
                          {fn.customerName} ·{" "}
                          <span className="font-mono">{fn.reference}</span>
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {fn.channel} ({fn.timestamp}) — {fn.reason}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2.5 text-xs gap-1 shrink-0"
                        onClick={() =>
                          toast.success(`Resent ${fn.channel} notification`, {
                            description: `${fn.customerName} (${fn.reference})`,
                          })
                        }
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        Resend
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-lg border border-border p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Bell className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground">
                    Branch Notification Center
                  </h3>
                </div>
                <StatusPill preset="Mock" />
              </div>
              {isEmptyMode ? (
                <EmptyState
                  title="No branch notifications"
                  description="Branch alerts and reminders will appear here."
                  className="py-5"
                />
              ) : (
                <ul className="divide-y divide-border">
                  {MOCK_BRANCH_NOTIFICATIONS.map((n) => (
                    <li
                      key={n.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground">
                          {n.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {n.detail}
                        </p>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <p className="text-[11px] font-mono text-muted-foreground">
                          {n.timeLabel}
                        </p>
                        <StatusPill preset={n.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </SectionCard>

      {/* S1 Right-Side Flow Transaction Drawer */}
      <Sheet
        open={Boolean(selectedFlow)}
        onOpenChange={(open) => {
          if (!open) setSelectedFlow(null);
        }}
      >
        <SheetContent side="right" className="w-full sm:max-w-2xl flex flex-col">
          {selectedFlow ? (
            <>
              <SheetHeader className="border-b border-border pb-4">
                <div className="flex items-center gap-2">
                  {selectedFlow.direction === "incoming" ? (
                    <ArrowDownLeft className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <ArrowUpRight className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  )}
                  <SheetTitle>{selectedFlow.title}</SheetTitle>
                </div>
                <SheetDescription className="flex flex-wrap items-center gap-2">
                  <span>Timeframe: {timeframe.preset}</span>
                  <span>·</span>
                  <span>Total:</span>
                  <MoneyDisplay
                    value={selectedFlow.total}
                    className="font-semibold text-foreground"
                  />
                </SheetDescription>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto py-4">
                <DataTable
                  columns={flowDrawerColumns}
                  data={selectedFlow.transactions}
                  searchPlaceholder="Filter flow transactions..."
                  pageSize={10}
                />
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* S5 Timeline Drawer */}
      <TimelineDrawer
        open={Boolean(timelineItem)}
        onOpenChange={(open) => {
          if (!open) setTimelineItem(null);
        }}
        title={
          timelineItem
            ? `Timeline — ${timelineItem.reference}`
            : "Transaction Timeline"
        }
        subtitle={
          timelineItem
            ? `${timelineItem.customer} · ${timelineItem.type}`
            : undefined
        }
        events={timelineItem ? timelineItem.timeline : []}
      />

      {/* S5 Copy / Reprint PrintDialog */}
      <PrintDialog
        open={Boolean(reprintItem)}
        onOpenChange={(open) => {
          if (!open) setReprintItem(null);
        }}
        title={reprintItem ? `${reprintItem.type} Receipt` : "Receipt Reprint"}
        referenceCode={reprintItem?.reference}
        branchLabel={branch.label}
        timestamp={reprintItem?.time}
        watermark="COPY / REPRINT"
      >
        {reprintItem ? (
          <div className="grid grid-cols-2 gap-y-1.5 gap-x-4">
            <span className="text-slate-500">Customer:</span>
            <span className="font-medium">{reprintItem.customer}</span>
            <span className="text-slate-500">Type:</span>
            <span className="font-medium">{reprintItem.type}</span>
            <span className="text-slate-500">Amount:</span>
            <MoneyDisplay value={reprintItem.amount} className="font-semibold" />
            <span className="text-slate-500">Reprint Notice:</span>
            <span>Watermarked COPY / REPRINT (logged in PrintAuditLog)</span>
          </div>
        ) : null}
      </PrintDialog>
    </div>
  );
}
