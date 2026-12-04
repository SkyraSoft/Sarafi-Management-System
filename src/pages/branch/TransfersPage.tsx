import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import {
  ArrowLeftRight,
  History,
  Printer,
  Split,
} from "lucide-react";
import { toast } from "sonner";
import { BRANCH_IDS, BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import {
  deriveHawalaEffectiveStatus,
  getHawalaRemaining,
  type HawalaRecord,
  type PromisedTranche,
} from "@/mock/hawalas";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useHawalaStore } from "@/stores/hawalaStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useModalStore } from "@/stores/modalStore";
import { useWireStore } from "@/stores/wireStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DataTable,
  EmptyState,
  ErrorState,
  MoneyDisplay,
  PageHeader,
  PrintDialog,
  SectionCard,
  StatusPill,
  TimelineDrawer,
} from "@/components/sarafi";
import {
  HybridSplitModal,
  PayOutModal,
  SplitTrancheModal,
} from "./TransfersModals";

export function TransfersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const isEmptyMode = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";
  const branchParam = searchParams.get("branch") as BranchId | null;
  const tabParam = searchParams.get("tab") ?? "create";

  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const setActiveBranchId = useDevBranchStore((s) => s.setActiveBranchId);
  const openCounterModal = useModalStore((s) => s.openCounterModal);

  const hawalas = useHawalaStore((s) => s.hawalas);
  const wireItems = useWireStore((s) => s.items);
  const hasOriginalPrinted = useLedgerStore((s) => s.hasOriginalPrinted);
  const recordPrintAttempt = useLedgerStore((s) => s.recordPrintAttempt);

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

  // Modals / Overlays
  const [timelineHawala, setTimelineHawala] = useState<HawalaRecord | null>(
    null,
  );
  const [reprintHawala, setReprintHawala] = useState<HawalaRecord | null>(null);
  const [payOutTarget, setPayOutTarget] = useState<{
    hawala: HawalaRecord;
    tranche?: PromisedTranche;
  } | null>(null);
  const [splitTarget, setSplitTarget] = useState<{
    hawala: HawalaRecord;
    paidNow: string;
  } | null>(null);
  const [hybridTarget, setHybridTarget] = useState<HawalaRecord | null>(null);
  const [payoutReceipt, setPayoutReceipt] = useState<{
    title: string;
    hawala: HawalaRecord;
    paidStr: string;
  } | null>(null);

  const outgoingHawalas = useMemo(
    () =>
      isEmptyMode
        ? []
        : hawalas.filter((h) => h.originBranch === activeBranchId),
    [hawalas, activeBranchId, isEmptyMode],
  );

  const inboundWithStatus = useMemo(() => {
    if (isEmptyMode) return [];
    return hawalas
      .filter((h) => h.receivingBranch === activeBranchId)
      .map((h) => ({
        hawala: h,
        effectiveStatus: deriveHawalaEffectiveStatus(h, activeBranchId),
      }));
  }, [hawalas, activeBranchId, isEmptyMode]);

  const readyNowList = useMemo(
    () =>
      inboundWithStatus
        .filter((x) => x.effectiveStatus === "Ready Now")
        .map((x) => x.hawala),
    [inboundWithStatus],
  );

  const dueTodayList = useMemo(
    () =>
      inboundWithStatus
        .filter((x) => x.effectiveStatus === "Due Today")
        .map((x) => x.hawala),
    [inboundWithStatus],
  );

  const upcomingList = useMemo(
    () =>
      inboundWithStatus
        .filter((x) => x.effectiveStatus === "Scheduled")
        .map((x) => x.hawala),
    [inboundWithStatus],
  );

  const trancheRows = useMemo(() => {
    const rows: Array<{ hawala: HawalaRecord; tranche: PromisedTranche }> = [];
    for (const { hawala } of inboundWithStatus) {
      for (const tr of hawala.tranches) {
        rows.push({ hawala, tranche: tr });
      }
    }
    return rows;
  }, [inboundWithStatus]);

  const hybridList = useMemo(
    () =>
      inboundWithStatus
        .filter((x) => x.effectiveStatus === "Hybrid in Progress")
        .map((x) => x.hawala),
    [inboundWithStatus],
  );

  const outgoingColumns: ColumnDef<HawalaRecord>[] = useMemo(
    () => [
      {
        accessorKey: "ref",
        header: "Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-primary">
            {row.original.ref}
          </span>
        ),
      },
      {
        accessorKey: "createdAt",
        header: "Created",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.createdAt}
          </span>
        ),
      },
      { accessorKey: "senderName", header: "Sender" },
      {
        id: "beneficiary",
        header: "Beneficiary",
        cell: ({ row }) => (
          <span className="text-xs">{row.original.beneficiary.name}</span>
        ),
      },
      { accessorKey: "receivingBranch", header: "Receiving Branch" },
      {
        id: "sourceAmount",
        header: () => <div className="text-right">Source Amount</div>,
        cell: ({ row }) => (
          <MoneyDisplay value={row.original.sourceAmount} alignRight />
        ),
      },
      {
        id: "payoutAmount",
        header: () => <div className="text-right">Payout Amount</div>,
        cell: ({ row }) => (
          <MoneyDisplay value={row.original.payoutAmount} alignRight />
        ),
      },
      { accessorKey: "mode", header: "Mode" },
      {
        id: "pickupMasked",
        header: "Pickup Code",
        cell: () => (
          <span className="font-mono text-xs text-muted-foreground">••••••</span>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <StatusPill
            preset={deriveHawalaEffectiveStatus(
              row.original,
              row.original.receivingBranch,
            )}
          />
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs gap-1"
              onClick={() => setTimelineHawala(row.original)}
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              Timeline
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs gap-1"
              onClick={() => setReprintHawala(row.original)}
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Copy / Reprint
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  const buildInboundColumns = (
    allowPayAction: boolean,
  ): ColumnDef<HawalaRecord>[] => [
    {
      accessorKey: "ref",
      header: "Ref",
      cell: ({ row }) => (
        <span className="font-mono text-xs font-semibold text-primary">
          {row.original.ref}
        </span>
      ),
    },
    { accessorKey: "originBranch", header: "From Branch" },
    {
      id: "beneficiary",
      header: "Beneficiary",
      cell: ({ row }) => (
        <span className="text-xs font-medium">
          {row.original.beneficiary.name}
        </span>
      ),
    },
    {
      id: "payoutAmount",
      header: () => <div className="text-right">Payout Amount</div>,
      cell: ({ row }) => (
        <MoneyDisplay value={row.original.payoutAmount} alignRight />
      ),
    },
    {
      id: "paidSoFar",
      header: () => <div className="text-right">Paid So Far</div>,
      cell: ({ row }) => (
        <MoneyDisplay value={row.original.amountsPaidSoFar} alignRight />
      ),
    },
    {
      id: "remaining",
      header: () => <div className="text-right">Remaining</div>,
      cell: ({ row }) => (
        <MoneyDisplay
          value={getHawalaRemaining(row.original)}
          alignRight
          className="font-semibold"
        />
      ),
    },
    {
      id: "dueDate",
      header: "Due Date",
      cell: ({ row }) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.original.scheduledPayoutDate || "Immediate"}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <StatusPill
          preset={deriveHawalaEffectiveStatus(row.original, activeBranchId)}
        />
      ),
    },
    {
      id: "actions",
      header: () => <div className="text-right">Actions</div>,
      cell: ({ row }) => {
        const h = row.original;
        const hybridAllowed =
          activeBranchId === "Pakistan" && h.payoutCurrency === "PKR";

        return (
          <div className="flex items-center justify-end gap-1.5">
            {allowPayAction ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setPayOutTarget({ hawala: h })}
                >
                  Pay Out
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-xs gap-1"
                  onClick={() =>
                    setSplitTarget({ hawala: h, paidNow: "0.00" })
                  }
                >
                  <Split className="h-3 w-3" />
                  Split Tranches
                </Button>
                {hybridAllowed ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    onClick={() => setHybridTarget(h)}
                  >
                    Hybrid Split Payout
                  </Button>
                ) : (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span tabIndex={0} className="inline-block">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled
                          className="h-7 px-2 text-xs"
                        >
                          Hybrid Split Payout
                        </Button>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>
                      Hybrid Cash+IBFT applies only to PKR payouts at the Pakistan branch
                    </TooltipContent>
                  </Tooltip>
                )}
              </>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs gap-1"
              onClick={() => setTimelineHawala(h)}
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              Timeline
            </Button>
          </div>
        );
      },
    },
  ];

  type TrancheRow = { hawala: HawalaRecord; tranche: PromisedTranche };
  const trancheColumns: ColumnDef<TrancheRow>[] = useMemo(
    () => [
      {
        id: "trancheNumber",
        header: "Tranche #",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold">
            #{row.original.tranche.trancheNumber}
          </span>
        ),
      },
      {
        id: "hawalaRef",
        header: "Hawala Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-primary">
            {row.original.hawala.ref}
          </span>
        ),
      },
      {
        id: "beneficiary",
        header: "Beneficiary",
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.hawala.beneficiary.name}
          </span>
        ),
      },
      {
        id: "amount",
        header: () => <div className="text-right">Amount</div>,
        cell: ({ row }) => (
          <MoneyDisplay value={row.original.tranche.amount} alignRight />
        ),
      },
      {
        id: "promisedDate",
        header: "Promised Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.tranche.promisedDate}
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <StatusPill preset={row.original.tranche.status} />
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const { hawala, tranche } = row.original;
          const canPay = tranche.status === "Due Today";
          return (
            <div className="flex justify-end gap-1.5">
              {canPay ? (
                <Button
                  type="button"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setPayOutTarget({ hawala, tranche })}
                >
                  Pay Out
                </Button>
              ) : null}
            </div>
          );
        },
      },
    ],
    [],
  );

  const hybridColumns: ColumnDef<HawalaRecord>[] = useMemo(
    () => [
      {
        accessorKey: "ref",
        header: "Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-primary">
            {row.original.ref}
          </span>
        ),
      },
      {
        id: "beneficiary",
        header: "Beneficiary",
        cell: ({ row }) => (
          <span className="text-xs">{row.original.beneficiary.name}</span>
        ),
      },
      {
        id: "cashSlice",
        header: () => <div className="text-right">Cash Slice Paid</div>,
        cell: ({ row }) => (
          <MoneyDisplay
            value={
              row.original.hybridInfo?.cashSlicePaid ??
              row.original.amountsPaidSoFar
            }
            alignRight
          />
        ),
      },
      {
        id: "bankSlice",
        header: () => <div className="text-right">Bank Slice Amount</div>,
        cell: ({ row }) => (
          <MoneyDisplay
            value={
              row.original.hybridInfo?.bankSliceAmount ??
              getHawalaRemaining(row.original)
            }
            alignRight
          />
        ),
      },
      {
        id: "wireStatus",
        header: "Wire Status",
        cell: ({ row }) => {
          const wire = wireItems.find((w) => w.hawalaRef === row.original.ref);
          return (
            <StatusPill
              label={wire?.status ?? "Pending Wire Dispatch"}
              variant="warning"
            />
          );
        },
      },
      {
        id: "status",
        header: "Hawala Status",
        cell: ({ row }) => <StatusPill preset={row.original.status} />,
      },
    ],
    [wireItems],
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="BR-04 — Transfers, Payouts & Future Commitments"
          description="Loading Hawala & payout queues..."
        />
        <Skeleton className="h-20 w-full rounded-lg" />
        <Skeleton className="h-80 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="BR-04 — Transfers, Payouts & Future Commitments"
        description={`${branch.label} · Hawala creation, payout queue, promised tranches, and hybrid splits`}
      />

      <Tabs
        value={tabParam}
        onValueChange={(nextTab) => {
          const next = new URLSearchParams(searchParams);
          next.set("tab", nextTab);
          setSearchParams(next);
        }}
        className="space-y-4"
      >
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="create">Create Hawala</TabsTrigger>
          <TabsTrigger value="payout">Payout Queue</TabsTrigger>
          <TabsTrigger value="commitments">
            Future Commitments &amp; Sourcing
          </TabsTrigger>
          <TabsTrigger value="wires">Manual Bank Wire Queue</TabsTrigger>
          <TabsTrigger value="recalls">
            Recalls &amp; Partial Recovery
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: CREATE HAWALA */}
        <TabsContent value="create">
          <SectionCard
            title="Outgoing Hawalas"
            description="Transfers originated at this branch. Pickup codes are masked here."
            actions={
              <Button
                type="button"
                size="sm"
                className="gap-1.5"
                onClick={() => openCounterModal("hawala")}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                New Hawala Transfer
              </Button>
            }
          >
            {showError ? (
              <ErrorState
                title="Outgoing Hawalas Unavailable"
                description="Simulated error triggered via ?error=1."
                onRetry={() => setErrorDismissed(true)}
              />
            ) : (
              <DataTable
                columns={outgoingColumns}
                data={outgoingHawalas}
                searchPlaceholder="Search outgoing hawalas..."
                pageSize={8}
                emptyTitle="No outgoing hawalas"
                emptyDescription="Click New Hawala Transfer to originate a cross-branch transfer."
              />
            )}
          </SectionCard>
        </TabsContent>

        {/* TAB 2: PAYOUT QUEUE */}
        <TabsContent value="payout">
          <SectionCard
            title={`Payout Queue (Receiving at ${branch.id})`}
            description="Inbound hawalas awaiting payout, scheduled releases, promised tranches, and Pakistan hybrid splits."
          >
            {showError ? (
              <ErrorState
                title="Payout Queue Unavailable"
                description="Simulated error triggered via ?error=1."
                onRetry={() => setErrorDismissed(true)}
              />
            ) : (
              <Tabs defaultValue="ready" className="space-y-4">
                <TabsList className="flex-wrap h-auto">
                  <TabsTrigger value="ready">
                    Ready Now ({readyNowList.length})
                  </TabsTrigger>
                  <TabsTrigger value="due-today">
                    Due Today ({dueTodayList.length})
                  </TabsTrigger>
                  <TabsTrigger value="upcoming">
                    Upcoming ({upcomingList.length})
                  </TabsTrigger>
                  <TabsTrigger value="tranches">
                    Promised Tranches ({trancheRows.length})
                  </TabsTrigger>
                  <TabsTrigger value="hybrid">
                    Hybrid Cash+IBFT ({hybridList.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="ready">
                  <DataTable
                    columns={buildInboundColumns(true)}
                    data={readyNowList}
                    searchPlaceholder="Filter Ready Now..."
                    pageSize={8}
                    emptyTitle="No Ready Now payouts"
                    emptyDescription="Immediate inbound hawalas appear here."
                  />
                </TabsContent>

                <TabsContent value="due-today">
                  <DataTable
                    columns={buildInboundColumns(true)}
                    data={dueTodayList}
                    searchPlaceholder="Filter Due Today..."
                    pageSize={8}
                    emptyTitle="No Due Today payouts"
                    emptyDescription="Scheduled hawalas whose payout date is today appear here."
                  />
                </TabsContent>

                <TabsContent value="upcoming">
                  <DataTable
                    columns={buildInboundColumns(false)}
                    data={upcomingList}
                    searchPlaceholder="Filter Upcoming..."
                    pageSize={8}
                    emptyTitle="No Upcoming scheduled payouts"
                    emptyDescription="Future-dated scheduled hawalas remain locked until their payout date."
                  />
                </TabsContent>

                <TabsContent value="tranches">
                  <DataTable
                    columns={trancheColumns}
                    data={trancheRows}
                    searchPlaceholder="Filter promised tranches..."
                    pageSize={8}
                    emptyTitle="No promised tranches"
                    emptyDescription="Split payouts create promised tranche rows here."
                  />
                </TabsContent>

                <TabsContent value="hybrid">
                  {activeBranchId !== "Pakistan" ? (
                    <EmptyState
                      title="Pakistan Branch Only"
                      description="Hybrid cash + bank payouts apply to the Pakistan branch; other branches use the Manual Bank Wire Queue."
                    />
                  ) : (
                    <div className="space-y-4">
                      <DataTable
                        columns={hybridColumns}
                        data={hybridList}
                        searchPlaceholder="Filter hybrid payouts..."
                        pageSize={8}
                        emptyTitle="No Hybrid in Progress payouts"
                        emptyDescription="Use Hybrid Split Payout on a Ready Now / Due Today PKR payout."
                      />
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <Badge variant="outline">
                          Pending Wire Dispatch items: {wireItems.length}
                        </Badge>
                        <span>
                          Bank slice settlement is handled in the Manual Bank Wire Queue (Part 4b).
                        </span>
                      </div>
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            )}
          </SectionCard>
        </TabsContent>

        {/* TABS 3, 4, 5 — PART 4b PLACEHOLDERS */}
        <TabsContent value="commitments">
          <SectionCard title="Future Commitments & Sourcing">
            <EmptyState
              title="Built in the next phase (4b)"
              description="Future currency commitments and sourcing tracking will be added in Phase 4b."
            />
          </SectionCard>
        </TabsContent>

        <TabsContent value="wires">
          <SectionCard title="Manual Bank Wire Queue">
            <EmptyState
              title="Built in the next phase (4b)"
              description="Manual IBFT / IBAN bank wire dispatch and statement matching will be added in Phase 4b."
            />
          </SectionCard>
        </TabsContent>

        <TabsContent value="recalls">
          <SectionCard title="Recalls & Partial Recovery">
            <EmptyState
              title="Built in the next phase (4b)"
              description="Hawala recalls and partial recovery workflows will be added in Phase 4b."
            />
          </SectionCard>
        </TabsContent>
      </Tabs>

      {/* Timeline Drawer */}
      <TimelineDrawer
        open={Boolean(timelineHawala)}
        onOpenChange={(open) => {
          if (!open) setTimelineHawala(null);
        }}
        title={timelineHawala ? `Timeline — ${timelineHawala.ref}` : "Timeline"}
        subtitle={
          timelineHawala
            ? `${timelineHawala.originBranch} → ${timelineHawala.receivingBranch}`
            : undefined
        }
        events={timelineHawala ? timelineHawala.timeline : []}
      />

      {/* Outgoing Copy / Reprint PrintDialog */}
      {reprintHawala ? (
        <PrintDialog
          open
          onOpenChange={(open) => {
            if (!open) setReprintHawala(null);
          }}
          title="Hawala Transfer Receipt"
          referenceCode={reprintHawala.ref}
          branchLabel={branch.label}
          timestamp={reprintHawala.createdAt}
          watermark={
            hasOriginalPrinted(reprintHawala.ref)
              ? "COPY / REPRINT"
              : "ORIGINAL"
          }
          defaultCustomerCopy={false}
          defaultOfficeCopy={false}
          skipLabel="Skip (no print)"
          onPrintConfirm={() => {
            const res = recordPrintAttempt(
              activeBranchId,
              reprintHawala.ref,
              "Hawala Transfer Receipt",
              reprintHawala.createdBy,
            );
            toast.success(
              res.queued
                ? "Printer jam simulated — added to Print Retry Queue"
                : `Receipt printed (${res.mode})`,
            );
          }}
        >
          <div className="grid grid-cols-2 gap-y-1.5 gap-x-4">
            <span className="text-slate-500">Sender:</span>
            <span className="font-medium">{reprintHawala.senderName}</span>
            <span className="text-slate-500">Beneficiary:</span>
            <span className="font-medium">{reprintHawala.beneficiary.name}</span>
            <span className="text-slate-500">Source:</span>
            <MoneyDisplay value={reprintHawala.sourceAmount} />
            <span className="text-slate-500">Payout:</span>
            <MoneyDisplay value={reprintHawala.payoutAmount} />
          </div>
        </PrintDialog>
      ) : null}

      {/* Pay Out Modal */}
      {payOutTarget ? (
        <PayOutModal
          open
          onOpenChange={(open) => {
            if (!open) setPayOutTarget(null);
          }}
          hawala={payOutTarget.hawala}
          fixedTranche={payOutTarget.tranche}
          onSwitchToSplit={(hawala, paidNow) =>
            setSplitTarget({ hawala, paidNow })
          }
          onReceiptReady={(title, hawala, paidStr) => {
            setPayOutTarget(null);
            setPayoutReceipt({ title, hawala, paidStr });
          }}
        />
      ) : null}

      {/* Modal 1: Split Promised Tranche */}
      {splitTarget ? (
        <SplitTrancheModal
          open
          onOpenChange={(open) => {
            if (!open) setSplitTarget(null);
          }}
          hawala={splitTarget.hawala}
          initialPaidNow={splitTarget.paidNow}
          onReceiptReady={(title, hawala, paidStr) => {
            setSplitTarget(null);
            setPayoutReceipt({ title, hawala, paidStr });
          }}
        />
      ) : null}

      {/* Modal 2: Hybrid Split Payout */}
      {hybridTarget ? (
        <HybridSplitModal
          open
          onOpenChange={(open) => {
            if (!open) setHybridTarget(null);
          }}
          hawala={hybridTarget}
          onReceiptReady={(title, hawala, paidStr) => {
            setHybridTarget(null);
            setPayoutReceipt({ title, hawala, paidStr });
          }}
        />
      ) : null}

      {/* Optional Payout / Tranche Receipt */}
      {payoutReceipt ? (
        <PrintDialog
          open
          onOpenChange={(open) => {
            if (!open) setPayoutReceipt(null);
          }}
          title={payoutReceipt.title}
          referenceCode={payoutReceipt.hawala.ref}
          branchLabel={branch.label}
          timestamp="Today"
          watermark={
            hasOriginalPrinted(payoutReceipt.hawala.ref)
              ? "COPY / REPRINT"
              : "ORIGINAL"
          }
          defaultCustomerCopy={false}
          defaultOfficeCopy={false}
          skipLabel="Skip (no print)"
          onPrintConfirm={() => {
            const res = recordPrintAttempt(
              activeBranchId,
              payoutReceipt.hawala.ref,
              payoutReceipt.title,
              branch.label,
            );
            toast.success(
              res.queued
                ? "Printer jam simulated — added to Print Retry Queue"
                : `Receipt printed (${res.mode})`,
            );
          }}
        >
          <div className="grid grid-cols-2 gap-y-1.5 gap-x-4">
            <span className="text-slate-500">Beneficiary:</span>
            <span className="font-medium">
              {payoutReceipt.hawala.beneficiary.name}
            </span>
            <span className="text-slate-500">Paid Amount:</span>
            <span className="font-mono font-semibold">
              {payoutReceipt.hawala.payoutCurrency} {payoutReceipt.paidStr}
            </span>
            <span className="text-slate-500">Authorization:</span>
            <span>Authorised by Staff PIN</span>
          </div>
        </PrintDialog>
      ) : null}
    </div>
  );
}
