import { useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import Decimal from "decimal.js";
import { Check, Eye, ShieldAlert, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  CurrencyChip,
  DataTable,
  EmptyState,
  ErrorState,
  MoneyDisplay,
  PageHeader,
  PinPrompt,
  SectionCard,
  StatusPill,
} from "@/components/sarafi";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { BRANCH_IDS, BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { createMoney } from "@/lib/money";
import { convertPairNetToPkr, SEEDED_PAIR_PNL } from "@/mock/hq-finance";
import type { LedgerTransaction } from "@/mock/ledgers";
import { useBusinessDayStore } from "@/stores/businessDayStore";
import {
  computeUsablePhysicalCash,
  useCashStore,
} from "@/stores/cashStore";
import { useHawalaStore } from "@/stores/hawalaStore";
import {
  useHqApprovals,
  useHqApprovalsStore,
  type HqApprovalItem,
} from "@/stores/hqApprovalsStore";
import { canHqApproveType, useHqRoleStore } from "@/stores/hqRoleStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useRatesStore } from "@/stores/ratesStore";

export function AdminDashboardPage() {
  const [searchParams] = useSearchParams();
  const isEmptyParam = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";

  const role = useHqRoleStore((s) => s.role);
  const locationFilter = useHqRoleStore((s) => s.locationFilter);

  const positions = useCashStore((s) => s.positions);
  const currentDays = useBusinessDayStore((s) => s.currentDayByBranch);
  const transactionsByBranch = useLedgerStore((s) => s.transactionsByBranch);
  const hawalas = useHawalaStore((s) => s.hawalas);
  const sarToPkrRate = useRatesStore((s) => s.rates["SAR->PKR"]);

  const approvals = useHqApprovals();
  const resolveItem = useHqApprovalsStore((s) => s.resolveItem);

  const [loading, setLoading] = useState(true);
  const [showPkrSummary, setShowPkrSummary] = useState(false);

  // Approvals filters
  const [typeFilter, setTypeFilter] = useState("All");
  const [branchFilter, setBranchFilter] = useState("All");

  // Approve / Reject dialogs
  const [approveTarget, setApproveTarget] = useState<HqApprovalItem | null>(
    null,
  );
  const [rejectTarget, setRejectTarget] = useState<HqApprovalItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [pinMode, setPinMode] = useState<"approve" | "reject" | null>(null);

  // Drawers
  const [inspectBranch, setInspectBranch] = useState<BranchId | null>(null);
  const [inspectCurrency, setInspectCurrency] = useState<CurrencyCode>("AED");
  const [journalTxn, setJournalTxn] = useState<LedgerTransaction | null>(null);

  useEffect(() => {
    if (isEmptyParam || isErrorParam) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 380);
    return () => clearTimeout(t);
  }, [isEmptyParam, isErrorParam, locationFilter]);

  const activeBranches = useMemo<BranchId[]>(
    () =>
      locationFilter === "All Locations"
        ? [...BRANCH_IDS]
        : [locationFilter],
    [locationFilter],
  );

  // S1: Operational Cash/Bank flows per currency
  const operationalFlows = useMemo(() => {
    return CURRENCY_CODES.map((ccy) => {
      let inflow = new Decimal(0);
      let outflow = new Decimal(0);
      if (!isEmptyParam) {
        for (const bId of activeBranches) {
          for (const txn of transactionsByBranch[bId] ?? []) {
            if (txn.primaryAmount.currency !== ccy || txn.status === "Reversed") {
              continue;
            }
            const amt = new Decimal(txn.primaryAmount.amount);
            if (
              txn.type.includes("Deposit") ||
              txn.type.includes("Repayment")
            ) {
              inflow = inflow.add(amt);
            } else {
              outflow = outflow.add(amt);
            }
          }
        }
      }
      return {
        currency: ccy,
        inflow: createMoney(inflow.toFixed(2), ccy),
        outflow: createMoney(outflow.toFixed(2), ccy),
      };
    });
  }, [activeBranches, transactionsByBranch, isEmptyParam]);

  // S1: Optional HQ-only PKR converted summary
  const totalPkrConvertedNet = useMemo(() => {
    let sum = new Decimal(0);
    for (const card of SEEDED_PAIR_PNL) {
      const pkr = convertPairNetToPkr(card, sarToPkrRate);
      sum = sum.add(new Decimal(pkr.amount));
    }
    return createMoney(sum.toFixed(2), "PKR");
  }, [sarToPkrRate]);

  // S2: Volume cards
  const volumeStats = useMemo(() => {
    if (isEmptyParam) {
      return { txns: 0, activeHawalas: 0, pendingPayouts: 0, pendingApprovals: 0 };
    }
    let txns = 0;
    for (const bId of activeBranches) {
      txns += (transactionsByBranch[bId] ?? []).length;
    }
    const activeHawalas = hawalas.filter(
      (h) =>
        (activeBranches.includes(h.originBranch) ||
          activeBranches.includes(h.receivingBranch)) &&
        h.status !== "Paid" &&
        h.status !== "Cancelled",
    ).length;
    const pendingPayouts = hawalas.filter(
      (h) =>
        activeBranches.includes(h.receivingBranch) &&
        (h.status === "Ready Now" || h.status === "Due Today"),
    ).length;
    return {
      txns,
      activeHawalas,
      pendingPayouts,
      pendingApprovals: approvals.length,
    };
  }, [activeBranches, transactionsByBranch, hawalas, approvals.length, isEmptyParam]);

  // S4: Filtered approvals
  const filteredApprovals = useMemo(() => {
    if (isEmptyParam) return [];
    return approvals.filter((a) => {
      if (locationFilter !== "All Locations" && a.branch !== locationFilter) {
        return false;
      }
      if (typeFilter !== "All" && a.type !== typeFilter) return false;
      if (branchFilter !== "All" && a.branch !== branchFilter) return false;
      return true;
    });
  }, [approvals, locationFilter, typeFilter, branchFilter, isEmptyParam]);

  // S5: Master activity stream
  const recentTxns = useMemo(() => {
    if (isEmptyParam) return [];
    const list: LedgerTransaction[] = [];
    for (const bId of activeBranches) {
      list.push(...(transactionsByBranch[bId] ?? []));
    }
    return list.sort((a, b) => b.createdAtMs - a.createdAtMs).slice(0, 15);
  }, [activeBranches, transactionsByBranch, isEmptyParam]);

  const approvalTypes = useMemo(
    () => Array.from(new Set(approvals.map((a) => a.type))),
    [approvals],
  );

  const handlePinVerified = () => {
    if (pinMode === "approve" && approveTarget) {
      const res = resolveItem(approveTarget, "approve", "HQ Admin", role);
      if (!res.ok) {
        toast.error("Approval failed", { description: res.error });
      } else {
        toast.success("Approved by HQ", {
          description: `${approveTarget.type} (${approveTarget.ref}) approved.`,
        });
      }
      setApproveTarget(null);
    } else if (pinMode === "reject" && rejectTarget) {
      const res = resolveItem(
        rejectTarget,
        "reject",
        "HQ Admin",
        role,
        rejectReason,
      );
      if (!res.ok) {
        toast.error("Rejection failed", { description: res.error });
      } else {
        toast.info("Rejected by HQ", {
          description: `${rejectTarget.type} (${rejectTarget.ref}) rejected.`,
        });
      }
      setRejectTarget(null);
      setRejectReason("");
    }
    setPinMode(null);
  };

  if (isErrorParam) {
    return (
      <ErrorState
        title="Unable to load HQ Executive Dashboard"
        description="Simulated error state (?error=1)."
        onRetry={() => window.location.assign("/admin/dashboard")}
      />
    );
  }

  const approvalColumns: ColumnDef<HqApprovalItem, unknown>[] = [
    {
      accessorKey: "type",
      header: "Type",
      cell: ({ row }) => (
        <Badge variant="outline" className="text-xs font-normal">
          {row.original.type}
        </Badge>
      ),
    },
    {
      accessorKey: "branch",
      header: "Branch",
      cell: ({ row }) => (
        <span className="text-xs font-medium">{row.original.branch}</span>
      ),
    },
    {
      accessorKey: "ref",
      header: "Ref",
      cell: ({ row }) => (
        <Link
          to={row.original.detailsLink}
          className="font-mono text-xs text-primary hover:underline"
        >
          {row.original.ref}
        </Link>
      ),
    },
    {
      accessorKey: "summary",
      header: "Summary",
      cell: ({ row }) => (
        <div className="max-w-xs text-xs">
          <p className="text-foreground">{row.original.summary}</p>
          {row.original.customer ? (
            <p className="text-muted-foreground">{row.original.customer}</p>
          ) : null}
        </div>
      ),
    },
    {
      id: "amount",
      header: () => <span className="block text-right">Amount</span>,
      cell: ({ row }) =>
        row.original.amount ? (
          <MoneyDisplay value={row.original.amount} alignRight />
        ) : (
          <span className="block text-right text-xs text-muted-foreground">
            —
          </span>
        ),
    },
    {
      id: "actions",
      header: () => <span className="block text-right">HQ Decision</span>,
      cell: ({ row }) => {
        const item = row.original;
        const allowed = canHqApproveType(role, item.type);
        return (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!allowed}
              className="h-7 px-2 text-xs text-emerald-700 border-emerald-300 gap-1"
              onClick={() => setApproveTarget(item)}
            >
              <Check className="h-3 w-3" />
              Approve
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!allowed}
              className="h-7 px-2 text-xs text-red-700 border-red-300 gap-1"
              onClick={() => {
                setRejectReason("");
                setRejectTarget(item);
              }}
            >
              <X className="h-3 w-3" />
              Reject
            </Button>
          </div>
        );
      },
    },
  ];

  const txnColumns: ColumnDef<LedgerTransaction, unknown>[] = [
    {
      accessorKey: "createdAtLabel",
      header: "Time",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {row.original.createdAtLabel}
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
      accessorKey: "branch",
      header: "Branch",
      cell: ({ row }) => <span className="text-xs">{row.original.branch}</span>,
    },
    {
      accessorKey: "type",
      header: "Type",
      cell: ({ row }) => <span className="text-xs">{row.original.type}</span>,
    },
    {
      id: "amount",
      header: () => <span className="block text-right">Amount</span>,
      cell: ({ row }) => (
        <MoneyDisplay value={row.original.primaryAmount} alignRight />
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusPill preset={row.original.status} />,
    },
    {
      id: "inspect",
      header: "",
      cell: ({ row }) => (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-7 px-2 text-xs gap-1"
          onClick={() => setJournalTxn(row.original)}
        >
          <Eye className="h-3 w-3" />
          Journal
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="HQ-01 · Executive Dashboard"
        description={`Role: ${role} · Scope: ${locationFilter} · Central P&L, Source 1/2/3 liquidity & Tier-1 approvals`}
      />

      {loading ? (
        <div className="space-y-4" aria-label="Loading HQ dashboard">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <>
          {/* S1: Operational Flow & Central Per-Pair Business P&L */}
          <SectionCard
            title="1. Operational Flows & Central Per-Pair Business P&L"
            description="Per-currency operational inflows/outflows (never combined) and HQ-exclusive per-pair P&L (Proposed default, OD-11 open)."
            actions={
              <div className="flex items-center gap-2">
                <Checkbox
                  id="hq-pkr-summary-toggle"
                  checked={showPkrSummary}
                  onCheckedChange={(v) => setShowPkrSummary(Boolean(v))}
                />
                <Label
                  htmlFor="hq-pkr-summary-toggle"
                  className="text-xs cursor-pointer"
                >
                  Optional HQ-only PKR Converted Summary
                </Label>
              </div>
            }
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {operationalFlows.map((f) => (
                  <div
                    key={f.currency}
                    className="rounded-lg border border-border p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <CurrencyChip currency={f.currency} />
                      <span className="text-muted-foreground">
                        {locationFilter}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Inflows</span>
                      <MoneyDisplay value={f.inflow} />
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Outflows</span>
                      <MoneyDisplay value={f.outflow} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(isEmptyParam ? [] : SEEDED_PAIR_PNL).map((card) => (
                  <div
                    key={card.pair}
                    data-testid={`pnl-card-${card.pair}`}
                    className="rounded-lg border border-border bg-card p-4 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-semibold">
                        {card.pair}
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        Proposed default, OD-11 open
                      </Badge>
                    </div>
                    <div>
                      <p className="text-muted-foreground">
                        Net Realized Margin ({card.marginCurrency})
                      </p>
                      <p className="text-lg font-semibold mt-0.5">
                        <MoneyDisplay value={card.netRealized} />
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      <StatusPill
                        label={`Provisional: ${card.provisional.amount}`}
                        variant="info"
                      />
                      <StatusPill
                        label={`Committed: ${card.committed.amount}`}
                        variant="warning"
                      />
                      <StatusPill
                        label={`Estimated: ${card.estimated.amount}`}
                        variant="neutral"
                      />
                    </div>
                    <div className="pt-1 border-t border-border space-y-1">
                      {card.directions.map((d) => (
                        <div
                          key={d.direction}
                          className="flex items-center justify-between text-[11px]"
                        >
                          <span className="font-mono text-muted-foreground">
                            {d.direction}
                          </span>
                          <MoneyDisplay value={d.realized} />
                        </div>
                      ))}
                      <div className="flex justify-between text-[11px] text-muted-foreground pt-1">
                        <span>Expenses & Fees: {card.expensesAndFees.amount}</span>
                        <span>Unrealized: {card.unrealizedValuation.amount}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {showPkrSummary && !isEmptyParam ? (
                <div
                  data-testid="hq-pkr-converted-summary"
                  className="rounded-lg border border-teal-200 bg-teal-50/50 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <span>
                    <strong>Optional HQ-Only PKR Converted Summary</strong>{" "}
                    (using live SAR-&gt;PKR rate {sarToPkrRate}; primary pair
                    results remain separate):
                  </span>
                  <span className="text-base font-semibold">
                    <MoneyDisplay value={totalPkrConvertedNet} />
                  </span>
                </div>
              ) : null}
            </div>
          </SectionCard>

          {/* S2: Operational Volume & Risk Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-lg border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">
                Transactions in Scope
              </p>
              <p className="text-2xl font-semibold mt-1">{volumeStats.txns}</p>
            </div>
            <div className="rounded-lg border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">
                Active & Scheduled Hawalas
              </p>
              <p className="text-2xl font-semibold mt-1">
                {volumeStats.activeHawalas}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">
                Pending & Promised Payouts
              </p>
              <p className="text-2xl font-semibold mt-1">
                {volumeStats.pendingPayouts}
              </p>
            </div>
            <div className="rounded-lg border border-amber-300 bg-amber-50/50 p-4">
              <p className="text-xs text-amber-900 font-medium">
                Needs Immediate HQ Attention
              </p>
              <p className="text-2xl font-semibold text-amber-900 mt-1">
                {volumeStats.pendingApprovals}
              </p>
            </div>
          </section>

          {/* S3: Branch Cash & Bank Position Matrix */}
          <SectionCard
            title="3. Branch Cash & Bank Position Matrix"
            description="Click any branch row to open Location Cash & Bank Inspection with Source 1 / Source 2 / Source 3 allocations."
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-3">Location</th>
                    <th className="py-2 pr-3">Day Status</th>
                    <th className="py-2 pr-3 text-right">Usable Cash (AED)</th>
                    <th className="py-2 pr-3 text-right">Usable Cash (PKR)</th>
                    <th className="py-2 pr-3 text-right">Usable Cash (SAR)</th>
                    <th className="py-2 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody>
                  {(isEmptyParam ? [] : activeBranches).map((bId) => {
                    const day = currentDays[bId];
                    const aedCash = computeUsablePhysicalCash(positions[bId].AED);
                    const pkrCash = computeUsablePhysicalCash(positions[bId].PKR);
                    const sarCash = computeUsablePhysicalCash(positions[bId].SAR);
                    return (
                      <tr
                        key={bId}
                        className="border-b border-border hover:bg-muted/40 cursor-pointer"
                        onClick={() => setInspectBranch(bId)}
                      >
                        <td className="py-2.5 pr-3 font-medium">
                          {BRANCH_REGISTRY[bId].label}
                        </td>
                        <td className="py-2.5 pr-3">
                          <StatusPill
                            preset={(day?.status ?? "Pending") as "Open"}
                          />
                        </td>
                        <td className="py-2.5 pr-3 text-right">
                          <MoneyDisplay value={aedCash} alignRight />
                        </td>
                        <td className="py-2.5 pr-3 text-right">
                          <MoneyDisplay value={pkrCash} alignRight />
                        </td>
                        <td className="py-2.5 pr-3 text-right">
                          <MoneyDisplay value={sarCash} alignRight />
                        </td>
                        <td className="py-2.5 text-right">
                          <Button type="button" size="sm" variant="outline" className="h-7 text-xs">
                            Inspect
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </SectionCard>

          {/* S4: Needs Immediate Attention Approvals Inbox */}
          <SectionCard
            title="4. Needs Immediate Attention — Unified HQ Approvals Inbox"
            description="Single Tier-1 approval queue wired directly to branch and customer stores."
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Select value={branchFilter} onValueChange={setBranchFilter}>
                  <SelectTrigger className="h-8 w-32 text-xs" aria-label="Filter approval branch">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Branches</SelectItem>
                    {BRANCH_IDS.map((b) => (
                      <SelectItem key={b} value={b}>
                        {b}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="h-8 w-44 text-xs" aria-label="Filter approval type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Types</SelectItem>
                    {approvalTypes.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            }
          >
            {filteredApprovals.length === 0 ? (
              <EmptyState
                title="No pending HQ approvals"
                description="All branch and customer escalations have been resolved."
              />
            ) : (
              <DataTable<HqApprovalItem, unknown>
                columns={approvalColumns}
                data={filteredApprovals}
                pageSize={8}
              />
            )}
          </SectionCard>

          {/* S5: Master Activity Stream */}
          <SectionCard
            title="5. Real-Time Master Activity Stream"
            description="Latest branch counter and ledger movements across selected locations."
          >
            <DataTable<LedgerTransaction, unknown>
              columns={txnColumns}
              data={recentTxns}
              emptyTitle="No activity records"
              emptyDescription="No transactions match the current location filter."
            />
          </SectionCard>
        </>
      )}

      {/* Location Cash & Bank Inspection Drawer (with Source 1/2/3 allocation) */}
      <Sheet
        open={inspectBranch !== null}
        onOpenChange={(open) => {
          if (!open) setInspectBranch(null);
        }}
      >
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle>
              Location Cash & Bank Inspection —{" "}
              {inspectBranch ? BRANCH_REGISTRY[inspectBranch].label : ""}
            </SheetTitle>
            <SheetDescription>
              HQ-exclusive Source 1 / Source 2 / Source 3 logical funding
              allocation & reconciliation.
            </SheetDescription>
          </SheetHeader>
          {inspectBranch ? (
            <div className="mt-4 space-y-4 text-xs">
              <div className="flex gap-1.5">
                {CURRENCY_CODES.map((c) => (
                  <Button
                    key={c}
                    type="button"
                    size="sm"
                    variant={inspectCurrency === c ? "default" : "outline"}
                    onClick={() => setInspectCurrency(c)}
                  >
                    {c}
                  </Button>
                ))}
              </div>
              {(() => {
                const pos = positions[inspectBranch][inspectCurrency];
                const usableCash = computeUsablePhysicalCash(pos);
                return (
                  <div className="space-y-3">
                    <div className="rounded-lg border border-border p-3 space-y-1">
                      <p className="font-semibold">
                        Physical Cash ({inspectCurrency})
                      </p>
                      {pos.drawers.map((d) => (
                        <div key={d.id} className="flex justify-between">
                          <span className="text-muted-foreground">
                            {d.tellerName}
                          </span>
                          <MoneyDisplay value={d.amount} />
                        </div>
                      ))}
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Main Safe</span>
                        <MoneyDisplay value={pos.mainSafe} />
                      </div>
                      <div className="flex justify-between font-semibold pt-1 border-t border-border">
                        <span>Usable Physical Cash</span>
                        <MoneyDisplay value={usableCash} />
                      </div>
                    </div>

                    <div className="rounded-lg border border-border p-3 space-y-1">
                      <p className="font-semibold">
                        Corporate Bank Accounts ({inspectCurrency})
                      </p>
                      {pos.bankAccounts.map((b) => (
                        <div key={b.id} className="flex justify-between">
                          <span className="text-muted-foreground">
                            {b.accountName}
                          </span>
                          <MoneyDisplay value={b.usableBankBalance} />
                        </div>
                      ))}
                    </div>

                    <div className="rounded-lg border border-teal-200 bg-teal-50/40 p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <p className="font-semibold">
                          Logical Funding Allocation (Source 1 / 2 / 3)
                        </p>
                        <StatusPill label="Reconciled" variant="success" />
                      </div>
                      <div className="flex justify-between">
                        <span>Source 1 (Business-Owned Inventory)</span>
                        <MoneyDisplay value={pos.allocation.source1} />
                      </div>
                      <div className="flex justify-between">
                        <span>Source 2 (Customer-Held Liquidity)</span>
                        <MoneyDisplay value={pos.allocation.source2} />
                      </div>
                      <div className="flex justify-between">
                        <span>Source 3 (Borrowed LoanPayable)</span>
                        <MoneyDisplay value={pos.allocation.source3} />
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* Timeline & Journal Drawer */}
      <Sheet
        open={journalTxn !== null}
        onOpenChange={(open) => {
          if (!open) setJournalTxn(null);
        }}
      >
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Timeline & Journal — {journalTxn?.ref}</SheetTitle>
            <SheetDescription>
              {journalTxn?.type} · {journalTxn?.branch}
            </SheetDescription>
          </SheetHeader>
          {journalTxn ? (
            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded border border-border p-3 space-y-1">
                <p>
                  <strong>Amount:</strong> {journalTxn.primaryAmount.currency}{" "}
                  {journalTxn.primaryAmount.amount}
                </p>
                <p>
                  <strong>Narration:</strong> {journalTxn.narration}
                </p>
                <p>
                  <strong>Entered By:</strong> {journalTxn.createdBy}
                </p>
              </div>
              <div className="divide-y divide-border rounded border border-border">
                {journalTxn.timeline.map((evt) => (
                  <div key={evt.id} className="p-2.5 space-y-0.5">
                    <div className="flex justify-between">
                      <span className="font-medium">{evt.title}</span>
                      <span className="text-muted-foreground">
                        {evt.timestamp}
                      </span>
                    </div>
                    <p className="text-muted-foreground">{evt.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* Quick Approve Confirmation (Faraq / VIP / General HQ) */}
      <Dialog
        open={approveTarget !== null && pinMode === null}
        onOpenChange={(open) => {
          if (!open) setApproveTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-primary" />
              Confirm HQ Approval
            </DialogTitle>
            <DialogDescription>
              {approveTarget
                ? `Approve ${approveTarget.type} (${approveTarget.ref}) at ${approveTarget.branch}?`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setApproveTarget(null)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={() => setPinMode("approve")}>
              Enter HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog (Reason Required) */}
      <Dialog
        open={rejectTarget !== null && pinMode === null}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject HQ Escalation</DialogTitle>
            <DialogDescription>
              {rejectTarget
                ? `Provide a mandatory reason to reject ${rejectTarget.type} (${rejectTarget.ref}).`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="hq-reject-reason" className="text-xs">
              Rejection Reason *
            </Label>
            <Input
              id="hq-reject-reason"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter reason for rejection..."
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRejectTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!rejectReason.trim()}
              onClick={() => setPinMode("reject")}
            >
              Proceed to HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinMode !== null}
        onOpenChange={(open) => {
          if (!open) setPinMode(null);
        }}
        variant="HQ PIN"
        title="HQ PIN Authorization"
        reason={
          pinMode === "approve" && approveTarget
            ? `Approve ${approveTarget.type} (${approveTarget.ref}) as ${role}.`
            : rejectTarget
              ? `Reject ${rejectTarget.type} (${rejectTarget.ref}) as ${role}.`
              : ""
        }
        onVerified={handlePinVerified}
      />
    </div>
  );
}
