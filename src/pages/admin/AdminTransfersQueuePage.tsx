import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { RotateCcw } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import {
  DataTable,
  MoneyDisplay,
  PageHeader,
  StatusPill,
} from "@/components/sarafi";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ManageCommitmentModal,
  RecallRecoveryModal,
} from "@/pages/branch/TransfersPhase4bModals";
import { BRANCH_IDS, BRANCH_REGISTRY } from "@/config/branches";
import {
  deriveHawalaEffectiveStatus,
  type HawalaRecord,
  type PromisedTranche,
} from "@/mock/hawalas";
import { getBranchTodayIso } from "@/mock/loans";
import { useHawalaStore } from "@/stores/hawalaStore";
import {
  useCommitmentsStore,
  type FutureCommitmentRecord,
} from "@/stores/commitmentsStore";
import { useRecallStore, type RecallRecord } from "@/stores/recallStore";
import { useHqRoleStore } from "@/stores/hqRoleStore";

export function AdminTransfersQueuePage() {
  const [searchParams] = useSearchParams();
  const isEmptyMode = searchParams.get("empty") === "1";
  const isErrorMode = searchParams.get("error") === "1";

  const hawalas = useHawalaStore((s) => s.hawalas);
  const commitments = useCommitmentsStore((s) => s.commitments);
  const recalls = useRecallStore((s) => s.recalls);
  const hqRole = useHqRoleStore((s) => s.role);
  const hqActorTag = `${hqRole} (HQ)`;

  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("ready");

  const [drawerHawala, setDrawerHawala] = useState<HawalaRecord | null>(null);
  const [recallOpen, setRecallOpen] = useState(false);
  const [manageCommitment, setManageCommitment] =
    useState<FutureCommitmentRecord | null>(null);

  const visibleHawalas = useMemo(() => {
    if (isEmptyMode) return [];
    const q = searchQuery.trim().toLowerCase();
    return hawalas
      .filter((h) => {
        if (
          branchFilter !== "all" &&
          h.originBranch !== branchFilter &&
          h.receivingBranch !== branchFilter
        ) {
          return false;
        }
        if (q) {
          const hay = `${h.ref} ${h.senderName} ${h.beneficiary.name} ${h.beneficiary.cityOrIban} ${h.originBranch} ${h.receivingBranch}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((h) => ({
        hawala: h,
        effectiveStatus: deriveHawalaEffectiveStatus(h, h.receivingBranch),
      }));
  }, [isEmptyMode, hawalas, branchFilter, searchQuery]);

  const readyNowList = useMemo(
    () =>
      visibleHawalas
        .filter((x) => x.effectiveStatus === "Ready Now")
        .map((x) => x.hawala),
    [visibleHawalas],
  );

  const dueTodayList = useMemo(
    () =>
      visibleHawalas
        .filter((x) => x.effectiveStatus === "Due Today")
        .map((x) => x.hawala),
    [visibleHawalas],
  );

  const upcomingList = useMemo(
    () =>
      visibleHawalas
        .filter((x) => x.effectiveStatus === "Scheduled")
        .map((x) => x.hawala),
    [visibleHawalas],
  );

  const trancheRows = useMemo(() => {
    const rows: Array<{ hawala: HawalaRecord; tranche: PromisedTranche }> = [];
    for (const { hawala } of visibleHawalas) {
      for (const tr of hawala.tranches) {
        rows.push({ hawala, tranche: tr });
      }
    }
    return rows;
  }, [visibleHawalas]);

  const overdueList = useMemo(
    () =>
      visibleHawalas
        .filter(({ hawala: h }) => {
          if (
            h.status === "Paid" ||
            h.status === "Cancelled" ||
            h.status === "Cancelled & Refunded" ||
            h.status === "Partially Settled / Remainder Refunded"
          ) {
            return false;
          }
          const today = getBranchTodayIso(h.receivingBranch);
          const schedOverdue =
            h.status === "Scheduled" &&
            Boolean(h.scheduledPayoutDate) &&
            (h.scheduledPayoutDate as string) < today;
          const trancheOverdue = h.tranches.some(
            (t) => t.status !== "Paid" && t.promisedDate < today,
          );
          return schedOverdue || trancheOverdue;
        })
        .map((x) => x.hawala),
    [visibleHawalas],
  );

  const hybridList = useMemo(
    () =>
      visibleHawalas
        .filter(
          (x) =>
            x.effectiveStatus === "Hybrid in Progress" ||
            Boolean(x.hawala.hybridInfo),
        )
        .map((x) => x.hawala),
    [visibleHawalas],
  );

  const visibleCommitments = useMemo(() => {
    if (isEmptyMode) return [];
    const q = searchQuery.trim().toLowerCase();
    return commitments.filter((c) => {
      if (branchFilter !== "all" && c.branch !== branchFilter) return false;
      if (q) {
        const hay = `${c.ref} ${c.customerName} ${c.branch} ${c.requestedAmount.currency}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [isEmptyMode, commitments, branchFilter, searchQuery]);

  const visibleRecalls = useMemo(() => {
    if (isEmptyMode) return [];
    const q = searchQuery.trim().toLowerCase();
    return recalls.filter((r) => {
      if (
        branchFilter !== "all" &&
        r.originBranch !== branchFilter &&
        r.receivingBranch !== branchFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${r.ref} ${r.hawalaRef} ${r.reason} ${r.originBranch} ${r.receivingBranch}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [isEmptyMode, recalls, branchFilter, searchQuery]);

  const legColumns: ColumnDef<HawalaRecord>[] = useMemo(
    () => [
      {
        accessorKey: "ref",
        header: "Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium">{row.original.ref}</span>
        ),
      },
      {
        id: "corridor",
        header: "Corridor",
        cell: ({ row }) => (
          <span className="text-xs font-medium">
            {row.original.originBranch} → {row.original.receivingBranch}
          </span>
        ),
      },
      {
        accessorKey: "senderName",
        header: "Sender",
      },
      {
        id: "beneficiary",
        header: "Beneficiary",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="text-xs font-medium">{row.original.beneficiary.name}</p>
            <p className="text-[11px] text-muted-foreground">
              {row.original.beneficiary.payoutMethod} ·{" "}
              {row.original.beneficiary.cityOrIban}
            </p>
          </div>
        ),
      },
      {
        id: "payoutAmount",
        header: "Payout Amount",
        cell: ({ row }) => (
          <MoneyDisplay value={row.original.payoutAmount} alignRight />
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
        header: "Actions",
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs"
              onClick={() => setDrawerHawala(row.original)}
            >
              Leg Timeline
            </Button>
            <span className="text-[11px] text-muted-foreground">
              Branch payout only
            </span>
          </div>
        ),
      },
    ],
    [],
  );

  type TrancheRow = { hawala: HawalaRecord; tranche: PromisedTranche };
  const trancheColumns: ColumnDef<TrancheRow>[] = useMemo(
    () => [
      {
        id: "ref",
        header: "Hawala Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium">
            {row.original.hawala.ref}
          </span>
        ),
      },
      {
        id: "tranche",
        header: "Tranche",
        cell: ({ row }) => (
          <span className="text-xs font-medium">
            #{row.original.tranche.trancheNumber}
          </span>
        ),
      },
      {
        id: "corridor",
        header: "Corridor",
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.hawala.originBranch} →{" "}
            {row.original.hawala.receivingBranch}
          </span>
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
        id: "amount",
        header: "Amount",
        cell: ({ row }) => (
          <MoneyDisplay value={row.original.tranche.amount} alignRight />
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => <StatusPill preset={row.original.tranche.status} />,
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 px-2 text-xs"
            onClick={() => setDrawerHawala(row.original.hawala)}
          >
            Leg Timeline
          </Button>
        ),
      },
    ],
    [],
  );

  const commitmentColumns: ColumnDef<FutureCommitmentRecord>[] = useMemo(
    () => [
      {
        accessorKey: "ref",
        header: "Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium">{row.original.ref}</span>
        ),
      },
      {
        accessorKey: "branch",
        header: "Branch",
      },
      {
        accessorKey: "customerName",
        header: "Customer",
      },
      {
        id: "requested",
        header: "Requested",
        cell: ({ row }) => (
          <MoneyDisplay value={row.original.requestedAmount} alignRight />
        ),
      },
      {
        id: "rate",
        header: "Rate",
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.provisionalRate} (Provisional)
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusPill preset={row.original.status} />,
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 px-2 text-xs"
            onClick={() => setManageCommitment(row.original)}
          >
            Manage
          </Button>
        ),
      },
    ],
    [],
  );

  const recallColumns: ColumnDef<RecallRecord>[] = useMemo(
    () => [
      {
        accessorKey: "ref",
        header: "Recall Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium">{row.original.ref}</span>
        ),
      },
      {
        accessorKey: "hawalaRef",
        header: "Hawala Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.hawalaRef}</span>
        ),
      },
      {
        id: "corridor",
        header: "Corridor",
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.originBranch} → {row.original.receivingBranch}
          </span>
        ),
      },
      {
        accessorKey: "reason",
        header: "Reason",
      },
      {
        id: "stake",
        header: "Amount at Stake",
        cell: ({ row }) => (
          <MoneyDisplay value={row.original.amountAtStake} alignRight />
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusPill preset={row.original.status} />,
      },
    ],
    [],
  );

  return (
    <div className="space-y-6" data-testid="hq-transfers-queue-page">
      <PageHeader
        title="Beneficiary Payout Queue, Commitments & Recall Console"
        description="HQ-08 · Network payout oversight across all branches. Physical beneficiary payout remains at the receiving branch."
        actions={
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => setRecallOpen(true)}
            data-testid="hq-recall-btn"
          >
            <RotateCcw className="h-4 w-4" />
            Recall / Recovery
          </Button>
        }
      />

      {isErrorMode ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          Unable to load cross-branch payout queue. Please retry or check branch sync.
        </div>
      ) : null}

      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <Select value={branchFilter} onValueChange={setBranchFilter}>
              <SelectTrigger aria-label="Branch filter">
                <SelectValue placeholder="All Branches" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Branches</SelectItem>
                {BRANCH_IDS.map((b) => (
                  <SelectItem key={b} value={b}>
                    {BRANCH_REGISTRY[b].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Input
              placeholder="Search ref, sender, beneficiary, city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="flex flex-wrap h-auto gap-1 justify-start">
              <TabsTrigger value="ready">
                Ready Now ({readyNowList.length})
              </TabsTrigger>
              <TabsTrigger value="due_today">
                Due Today ({dueTodayList.length})
              </TabsTrigger>
              <TabsTrigger value="upcoming">
                Upcoming Scheduled ({upcomingList.length})
              </TabsTrigger>
              <TabsTrigger value="tranches">
                Promised Tranches ({trancheRows.length})
              </TabsTrigger>
              <TabsTrigger value="commitments">
                Future Commitments &amp; Sourcing ({visibleCommitments.length})
              </TabsTrigger>
              <TabsTrigger value="overdue">
                Overdue ({overdueList.length})
              </TabsTrigger>
              <TabsTrigger value="hybrid">
                Hybrid Splits ({hybridList.length})
              </TabsTrigger>
              <TabsTrigger value="recovery">
                Failed / Recovery ({visibleRecalls.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="ready" className="pt-3">
              <DataTable
                columns={legColumns}
                data={readyNowList}
                emptyTitle="No legs ready now"
                emptyDescription="Ready-for-payout legs across branches appear here."
              />
            </TabsContent>

            <TabsContent value="due_today" className="pt-3">
              <DataTable
                columns={legColumns}
                data={dueTodayList}
                emptyTitle="No legs due today"
                emptyDescription="Scheduled payouts due today appear here."
              />
            </TabsContent>

            <TabsContent value="upcoming" className="pt-3">
              <DataTable
                columns={legColumns}
                data={upcomingList}
                emptyTitle="No upcoming scheduled legs"
                emptyDescription="Future-dated scheduled instructions appear here."
              />
            </TabsContent>

            <TabsContent value="tranches" className="pt-3">
              <DataTable
                columns={trancheColumns}
                data={trancheRows}
                emptyTitle="No promised tranches"
                emptyDescription="Split-payout promised tranches across branches appear here."
              />
            </TabsContent>

            <TabsContent value="commitments" className="pt-3">
              <DataTable
                columns={commitmentColumns}
                data={visibleCommitments}
                emptyTitle="No future commitments"
                emptyDescription="Cross-branch currency sourcing and future commitments appear here."
              />
            </TabsContent>

            <TabsContent value="overdue" className="pt-3">
              <DataTable
                columns={legColumns}
                data={overdueList}
                emptyTitle="No overdue legs"
                emptyDescription="Overdue payouts or tranches appear here."
              />
            </TabsContent>

            <TabsContent value="hybrid" className="pt-3">
              <DataTable
                columns={legColumns}
                data={hybridList}
                emptyTitle="No hybrid splits"
                emptyDescription="Cash + IBAN wire hybrid split legs appear here."
              />
            </TabsContent>

            <TabsContent value="recovery" className="pt-3">
              <DataTable
                columns={recallColumns}
                data={visibleRecalls}
                emptyTitle="No recalls or recovery cases"
                emptyDescription="Branch or HQ recall and recovery records appear here."
              />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <RecallRecoveryModal
        open={recallOpen}
        onOpenChange={setRecallOpen}
        allBranches
        actorTag={hqActorTag}
      />

      <ManageCommitmentModal
        commitment={manageCommitment}
        onClose={() => setManageCommitment(null)}
        actorTag={hqActorTag}
      />

      <Sheet
        open={Boolean(drawerHawala)}
        onOpenChange={(open) => {
          if (!open) setDrawerHawala(null);
        }}
      >
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          {drawerHawala ? (
            <>
              <SheetHeader>
                <SheetTitle className="font-mono">
                  {drawerHawala.ref} · Leg Timeline
                </SheetTitle>
                <SheetDescription>
                  {drawerHawala.originBranch} → {drawerHawala.receivingBranch} ·
                  Receiving branch handles physical beneficiary payout.
                </SheetDescription>
              </SheetHeader>
              <div className="mt-5 space-y-2 text-xs">
                {drawerHawala.timeline.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded border border-border px-3 py-2 space-y-0.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{ev.title}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {ev.timestamp}
                      </span>
                    </div>
                    <p className="text-muted-foreground">{ev.detail}</p>
                    <p className="text-[11px] text-muted-foreground">
                      Actor: {ev.actor}
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
