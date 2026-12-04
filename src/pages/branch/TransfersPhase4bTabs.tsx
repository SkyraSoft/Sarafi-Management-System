import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { History, Plus } from "lucide-react";
import { toast } from "sonner";
import type { TimelineEvent } from "@/components/sarafi";
import {
  DataTable,
  EmptyState,
  ErrorState,
  MoneyDisplay,
  SectionCard,
  StatusPill,
  TimelineDrawer,
} from "@/components/sarafi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CURRENCY_CODES } from "@/config/currencies";
import {
  COMMITMENT_NEXT_STEP,
  COMMITMENT_STATUSES,
  type FutureCommitmentRecord,
} from "@/mock/commitments";
import { maskIban } from "@/mock/customers";
import type { RecallRecord } from "@/mock/recalls";
import { WIRE_STATUSES, type WireDispatchItem } from "@/mock/wires";
import { useCashStore } from "@/stores/cashStore";
import { useCommitmentsStore } from "@/stores/commitmentsStore";
import { useCustomersStore } from "@/stores/customersStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useHawalaStore } from "@/stores/hawalaStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useRecallStore } from "@/stores/recallStore";
import { useWireStore } from "@/stores/wireStore";
import {
  ManageCommitmentModal,
  NewCommitmentModal,
  RecallRecoveryModal,
  WireActionModal,
} from "./TransfersPhase4bModals";

export function FutureCommitmentsTab({
  isEmptyMode,
  isError,
  onRetry,
}: {
  isEmptyMode: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const commitments = useCommitmentsStore((s) => s.commitments);

  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [ccyFilter, setCcyFilter] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [manageTarget, setManageTarget] =
    useState<FutureCommitmentRecord | null>(null);
  const [timelineTarget, setTimelineTarget] = useState<{
    title: string;
    events: TimelineEvent[];
  } | null>(null);

  const rows = useMemo(() => {
    if (isEmptyMode) return [];
    const q = search.trim().toLowerCase();
    return commitments.filter((c) => {
      if (c.branch !== activeBranchId) return false;
      if (statusFilter !== "All" && c.status !== statusFilter) return false;
      if (ccyFilter !== "All" && c.requestedAmount.currency !== ccyFilter) {
        return false;
      }
      if (
        q &&
        !c.ref.toLowerCase().includes(q) &&
        !c.customerName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [commitments, activeBranchId, isEmptyMode, statusFilter, ccyFilter, search]);

  const columns: ColumnDef<FutureCommitmentRecord>[] = useMemo(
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
        accessorKey: "customerName",
        header: "Customer",
        cell: ({ row }) => (
          <span className="text-xs font-medium">{row.original.customerName}</span>
        ),
      },
      {
        id: "requested",
        header: () => <div className="text-right">Requested</div>,
        cell: ({ row }) => (
          <MoneyDisplay value={row.original.requestedAmount} alignRight />
        ),
      },
      {
        id: "rate",
        header: "Rate",
        cell: ({ row }) => (
          <div className="text-xs">
            <span className="font-mono font-semibold">
              {row.original.provisionalRate}
            </span>
            <p className="text-[11px] text-amber-800">
              Provisional — not a locked rate
            </p>
          </div>
        ),
      },
      {
        id: "status",
        header: "Status & Next Step",
        cell: ({ row }) => (
          <div className="space-y-1">
            <StatusPill preset={row.original.status} />
            <p className="text-[11px] text-muted-foreground max-w-[220px]">
              Next step: {COMMITMENT_NEXT_STEP[row.original.status]}
            </p>
          </div>
        ),
      },
      {
        id: "delivered",
        header: () => <div className="text-right">Delivered So Far</div>,
        cell: ({ row }) => (
          <MoneyDisplay value={row.original.deliveredAmount} alignRight />
        ),
      },
      {
        id: "expectedDate",
        header: "Expected Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.expectedSourcingDate ?? "—"}
          </span>
        ),
      },
      {
        id: "advance",
        header: "Advance",
        cell: ({ row }) => {
          const adv = row.original.advance;
          if (!adv) return <span className="text-xs text-muted-foreground">—</span>;
          return (
            <div className="text-[11px] space-y-0.5">
              <MoneyDisplay value={adv.amount} className="font-medium" />
              <p className="text-muted-foreground">
                Alloc: {adv.allocated.amount} · Ref: {adv.refunded.amount}
              </p>
            </div>
          );
        },
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const fc = row.original;
          const closed =
            fc.status === "Fully Delivered" ||
            fc.status === "Cancelled & Refunded";
          return (
            <div className="flex justify-end gap-1.5">
              <Button
                type="button"
                size="sm"
                className="h-7 px-2.5 text-xs"
                disabled={closed}
                onClick={() => setManageTarget(fc)}
              >
                Confirm / Update
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs gap-1"
                onClick={() =>
                  setTimelineTarget({
                    title: `Timeline — ${fc.ref}`,
                    events: fc.timeline,
                  })
                }
              >
                <History className="h-3 w-3" />
                Timeline
              </Button>
            </div>
          );
        },
      },
    ],
    [],
  );

  return (
    <>
      <SectionCard
        title="Future Commitments & Sourcing"
        description="Track customer requests, provisional quotes, physical sourcing receipts, partial deliveries, and advances."
        actions={
          <Button
            type="button"
            size="sm"
            className="gap-1.5"
            onClick={() => setNewOpen(true)}
          >
            <Plus className="h-4 w-4" />
            New Future Currency Commitment
          </Button>
        }
      >
        <p className="mb-3 rounded-md border border-border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
          Advances are subject to pending client confirmation (OD-09). Provisional quotes never lock future FX rates.
        </p>

        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Input
            placeholder="Search by ref or customer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 w-56 text-xs"
          />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-8 w-64 text-xs" aria-label="Commitment status filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Statuses</SelectItem>
              {COMMITMENT_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={ccyFilter} onValueChange={setCcyFilter}>
            <SelectTrigger className="h-8 w-32 text-xs" aria-label="Commitment currency filter">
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

        {isError ? (
          <ErrorState
            title="Unable to load future commitments"
            description="Mock error state triggered via ?error=1."
            onRetry={onRetry}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No future commitments"
            description="No commitments match the selected filters."
          />
        ) : (
          <div className="overflow-x-auto">
            <DataTable columns={columns} data={rows} />
          </div>
        )}
      </SectionCard>

      <NewCommitmentModal open={newOpen} onOpenChange={setNewOpen} />
      {manageTarget ? (
        <ManageCommitmentModal
          commitment={manageTarget}
          onClose={() => setManageTarget(null)}
        />
      ) : null}
      <TimelineDrawer
        open={Boolean(timelineTarget)}
        onOpenChange={(o) => !o && setTimelineTarget(null)}
        title={timelineTarget?.title ?? "Timeline"}
        events={timelineTarget?.events ?? []}
      />
    </>
  );
}

export function ManualWireQueueTab({
  isEmptyMode,
  isError,
  onRetry,
}: {
  isEmptyMode: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const wireItems = useWireStore((s) => s.items);

  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [activeWire, setActiveWire] = useState<WireDispatchItem | null>(null);
  const [timelineTarget, setTimelineTarget] = useState<{
    title: string;
    events: TimelineEvent[];
  } | null>(null);

  const rows = useMemo(() => {
    if (isEmptyMode) return [];
    return wireItems.filter((w) => {
      if (w.branch !== activeBranchId) return false;
      if (statusFilter !== "All" && w.status !== statusFilter) return false;
      return true;
    });
  }, [wireItems, activeBranchId, isEmptyMode, statusFilter]);

  const columns: ColumnDef<WireDispatchItem>[] = useMemo(
    () => [
      {
        accessorKey: "id",
        header: "Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-primary">
            {row.original.id}
          </span>
        ),
      },
      {
        id: "hawalaRef",
        header: "Hawala Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.hawalaRef ?? "Standalone"}
          </span>
        ),
      },
      {
        accessorKey: "beneficiary",
        header: "Beneficiary",
        cell: ({ row }) => (
          <span className="text-xs font-medium">{row.original.beneficiary}</span>
        ),
      },
      {
        id: "iban",
        header: "IBAN",
        cell: ({ row }) => (
          <span className="font-mono text-xs">{maskIban(row.original.iban)}</span>
        ),
      },
      {
        id: "amount",
        header: () => <div className="text-right">Amount</div>,
        cell: ({ row }) => <MoneyDisplay value={row.original.amount} alignRight />,
      },
      {
        id: "bank",
        header: "Bank",
        cell: ({ row }) => (
          <span className="text-xs">{row.original.bankName ?? "—"}</span>
        ),
      },
      {
        id: "manualRef",
        header: "Manual Bank Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.manualBankRef ?? "—"}
          </span>
        ),
      },
      {
        id: "bankFee",
        header: () => <div className="text-right">Bank Fee</div>,
        cell: ({ row }) =>
          row.original.bankFee ? (
            <MoneyDisplay value={row.original.bankFee} alignRight />
          ) : (
            <div className="text-right text-xs text-muted-foreground">—</div>
          ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => <StatusPill preset={row.original.status} />,
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const w = row.original;
          const actionLabel =
            w.status === "Pending Wire Dispatch"
              ? "Enter Bank Reference & Fee"
              : w.status === "Dispatched"
                ? "Statement Match / Bounce"
                : w.status === "Returned by Bank — Action Required"
                  ? "Handle Return"
                  : null;
          return (
            <div className="flex justify-end gap-1.5">
              {actionLabel ? (
                <Button
                  type="button"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setActiveWire(w)}
                >
                  {actionLabel}
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs gap-1"
                onClick={() =>
                  setTimelineTarget({
                    title: `Timeline — ${w.id}`,
                    events: w.timeline,
                  })
                }
              >
                <History className="h-3 w-3" />
                Timeline
              </Button>
            </div>
          );
        },
      },
    ],
    [],
  );

  return (
    <>
      <SectionCard
        title="Manual Bank Wire Queue"
        description="No bank APIs: manual IBFT / IBAN dispatch, bank fee cost entry, statement matching, and bounce handling."
      >
        <div className="mb-4 flex items-center gap-3">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-8 w-72 text-xs" aria-label="Wire status filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Wire Statuses</SelectItem>
              {WIRE_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isError ? (
          <ErrorState
            title="Unable to load manual bank wire queue"
            description="Mock error state triggered via ?error=1."
            onRetry={onRetry}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No bank wires in queue"
            description="No manual bank wire items match the selected filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <DataTable columns={columns} data={rows} />
          </div>
        )}
      </SectionCard>

      <WireActionModal wire={activeWire} onClose={() => setActiveWire(null)} />
      <TimelineDrawer
        open={Boolean(timelineTarget)}
        onOpenChange={(o) => !o && setTimelineTarget(null)}
        title={timelineTarget?.title ?? "Timeline"}
        events={timelineTarget?.events ?? []}
      />
    </>
  );
}

export function RecallsTab({
  isEmptyMode,
  isError,
  onRetry,
}: {
  isEmptyMode: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const [searchParams] = useSearchParams();
  const isDevQuery = searchParams.get("dev") === "1";

  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const recalls = useRecallStore((s) => s.recalls);
  const resolveRecallHq = useRecallStore((s) => s.resolveRecallHq);
  const applyRecallToHawala = useHawalaStore((s) => s.applyRecallToHawala);
  const releaseReserved = useCustomersStore((s) => s.releaseReserved);
  const addTransaction = useLedgerStore((s) => s.addTransaction);

  const [modalOpen, setModalOpen] = useState(false);
  const [timelineTarget, setTimelineTarget] = useState<{
    title: string;
    events: TimelineEvent[];
  } | null>(null);

  const rows = useMemo(() => {
    if (isEmptyMode) return [];
    return recalls.filter(
      (r) =>
        r.branch === activeBranchId ||
        r.originBranch === activeBranchId ||
        r.receivingBranch === activeBranchId,
    );
  }, [recalls, activeBranchId, isEmptyMode]);

  const handleHqResolve = (rec: RecallRecord, approved: boolean) => {
    const actor = "HQ Admin (simulated)";
    resolveRecallHq(rec.id, approved, actor);
    if (approved) {
      applyRecallToHawala(
        rec.hawalaRef,
        rec.recallType,
        rec.amountAtStake.amount,
        rec.reason,
        actor,
      );
      if (rec.fundingSource === "Sender's Katha pocket") {
        releaseReserved(
          rec.originBranch,
          rec.senderCustomerId,
          rec.exactSourceRefund.currency,
          rec.exactSourceRefund.amount,
        );
      } else {
        const cashRes = useCashStore
          .getState()
          .applyPostings(rec.originBranch, [
            {
              location: { kind: "usable_cash_out" },
              currency: rec.exactSourceRefund.currency,
              delta: `-${rec.exactSourceRefund.amount}`,
              source: 2,
            },
          ]);
        addTransaction(rec.originBranch, {
          type: "Hawala Cash Refund",
          branch: rec.originBranch,
          createdBy: actor,
          customerId: rec.senderCustomerId,
          primaryAmount: rec.exactSourceRefund,
          noteCondition: "Normal",
          narration: `Hawala Cash Refund (${rec.hawalaRef} / ${rec.ref}) — HQ approved contra entry`,
          linkRef: rec.hawalaRef,
          postings: cashRes.ok ? cashRes.concretePostings : undefined,
        });
      }
      toast.success(`HQ approved ${rec.ref}`);
    } else {
      toast.info(`HQ rejected ${rec.ref}`);
    }
  };

  const columns: ColumnDef<RecallRecord>[] = useMemo(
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
        accessorKey: "hawalaRef",
        header: "Hawala Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.hawalaRef}</span>
        ),
      },
      {
        accessorKey: "reason",
        header: "Reason",
        cell: ({ row }) => (
          <span className="text-xs max-w-[260px] block truncate">
            {row.original.reason}
          </span>
        ),
      },
      {
        accessorKey: "requestedBy",
        header: "Requested By",
        cell: ({ row }) => (
          <span className="text-xs">{row.original.requestedBy}</span>
        ),
      },
      {
        id: "stake",
        header: () => <div className="text-right">Amount at Stake</div>,
        cell: ({ row }) => (
          <MoneyDisplay value={row.original.amountAtStake} alignRight />
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => <StatusPill preset={row.original.status} />,
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const rec = row.original;
          return (
            <div className="flex justify-end gap-1.5">
              {isDevQuery && rec.status === "Pending HQ approval" ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => handleHqResolve(rec, true)}
                  >
                    Simulate HQ approve
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    onClick={() => handleHqResolve(rec, false)}
                  >
                    Simulate HQ reject
                  </Button>
                </>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs gap-1"
                onClick={() =>
                  setTimelineTarget({
                    title: `Timeline — ${rec.ref}`,
                    events: rec.timeline,
                  })
                }
              >
                <History className="h-3 w-3" />
                Timeline
              </Button>
            </div>
          );
        },
      },
    ],
    [isDevQuery],
  );

  return (
    <>
      <SectionCard
        title="Recalls & Partial Recovery"
        description="Exact-rate full recalls (Case 11) and partial recovery of unpaid remainders (Case 27). Cross-branch recalls require HQ approval."
        actions={
          <Button
            type="button"
            size="sm"
            className="gap-1.5"
            onClick={() => setModalOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Recall / Recovery Request
          </Button>
        }
      >
        {isError ? (
          <ErrorState
            title="Unable to load recall requests"
            description="Mock error state triggered via ?error=1."
            onRetry={onRetry}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No recall requests"
            description="No recall or partial recovery records for this branch."
          />
        ) : (
          <div className="overflow-x-auto">
            <DataTable columns={columns} data={rows} />
          </div>
        )}
      </SectionCard>

      <RecallRecoveryModal open={modalOpen} onOpenChange={setModalOpen} />
      <TimelineDrawer
        open={Boolean(timelineTarget)}
        onOpenChange={(o) => !o && setTimelineTarget(null)}
        title={timelineTarget?.title ?? "Timeline"}
        events={timelineTarget?.events ?? []}
      />
    </>
  );
}
