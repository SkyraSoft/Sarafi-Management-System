import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import {
  ArrowLeftRight,
  CheckCircle2,
  History,
  Landmark,
  Plus,
  ShieldAlert,
  Vault,
} from "lucide-react";
import { toast } from "sonner";
import {
  CurrencyTabs,
  DataTable,
  EmptyState,
  ErrorState,
  MoneyDisplay,
  PageHeader,
  SectionCard,
  StatusPill,
  TimelineDrawer,
  type TimelineEvent,
} from "@/components/sarafi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { BRANCH_IDS, BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import {
  computeReconciliation,
  computeUsablePhysicalCash,
  useCashStore,
  type LoanPayableRecord,
  type VaultMovementRecord,
  type VaultMovementType,
} from "@/stores/cashStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
import {
  CounterfeitConfiscationModal,
  DamagedPurchaseModal,
  RecordLoanPayableModal,
  RepayLoanPayableModal,
  SweepModal,
  VaultToBankCitModal,
} from "./VaultModals";

const MOVEMENT_TYPES: VaultMovementType[] = [
  "Drawer-to-Safe Sweep",
  "Safe-to-Drawer Sweep",
  "Vault-to-Bank Deposit",
  "CIT Dispatch",
  "CIT Confirmed",
  "Damaged Note Purchase",
  "Counterfeit Confiscation",
  "Loan Payable Inflow",
  "Loan Payable Repayment",
  "Bank Wire Dispatch",
  "Bank Wire Refund",
];

export function VaultPage() {
  const [searchParams] = useSearchParams();
  const isEmptyMode = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";
  const isDevQuery = searchParams.get("dev") === "1";
  const branchParam = searchParams.get("branch") as BranchId | null;

  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const setActiveBranchId = useDevBranchStore((s) => s.setActiveBranchId);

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
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>(
    branch.primaryCurrency,
  );
  useEffect(() => {
    setSelectedCurrency(BRANCH_REGISTRY[activeBranchId].primaryCurrency);
  }, [activeBranchId]);

  // ~400ms loading skeleton
  const [loadedBranch, setLoadedBranch] = useState<BranchId | null>(null);
  const loading = loadedBranch !== activeBranchId;
  useEffect(() => {
    const timer = window.setTimeout(() => setLoadedBranch(activeBranchId), 400);
    return () => window.clearTimeout(timer);
  }, [activeBranchId]);

  const [errorDismissed, setErrorDismissed] = useState(false);
  const showError = isErrorParam && !errorDismissed;

  const positions = useCashStore((s) => s.positions);
  const movements = useCashStore((s) => s.movements);
  const loanPayables = useCashStore((s) => s.loanPayables);
  const resolveLoanPayableHq = useCashStore((s) => s.resolveLoanPayableHq);

  const [bucketFilter, setBucketFilter] = useState<"All" | "Normal" | "Damaged">(
    "All",
  );
  const [mvTypeFilter, setMvTypeFilter] = useState<string>("All");
  const [mvCcyFilter, setMvCcyFilter] = useState<string>("All");

  // 6 Modals
  const [sweepOpen, setSweepOpen] = useState(false);
  const [v2bOpen, setV2bOpen] = useState(false);
  const [damagedOpen, setDamagedOpen] = useState(false);
  const [counterfeitOpen, setCounterfeitOpen] = useState(false);
  const [recordLpOpen, setRecordLpOpen] = useState(false);
  const [repayTarget, setRepayTarget] = useState<LoanPayableRecord | null>(
    null,
  );
  const [timelineTarget, setTimelineTarget] = useState<{
    title: string;
    events: TimelineEvent[];
  } | null>(null);

  const cState = positions[activeBranchId][selectedCurrency];
  const usablePhysicalCash = computeUsablePhysicalCash(cState);
  const reconciliation = computeReconciliation(cState);

  const filteredBucket = useMemo(() => {
    if (isEmptyMode) return [];
    if (bucketFilter === "All") return cState.damagedBucket;
    return cState.damagedBucket.filter((b) => b.noteCondition === bucketFilter);
  }, [cState.damagedBucket, bucketFilter, isEmptyMode]);

  const openCitItems = useMemo(
    () =>
      isEmptyMode
        ? []
        : cState.cit.filter((c) => c.status === "In Transit"),
    [cState.cit, isEmptyMode],
  );

  const filteredMovements = useMemo(() => {
    if (isEmptyMode) return [];
    return movements.filter((m) => {
      if (m.branch !== activeBranchId) return false;
      if (mvTypeFilter !== "All" && m.type !== mvTypeFilter) return false;
      if (mvCcyFilter !== "All" && m.currency !== mvCcyFilter) return false;
      return true;
    });
  }, [movements, activeBranchId, mvTypeFilter, mvCcyFilter, isEmptyMode]);

  const branchLoanPayables = useMemo(() => {
    if (isEmptyMode) return [];
    return loanPayables.filter((l) => l.branch === activeBranchId);
  }, [loanPayables, activeBranchId, isEmptyMode]);

  const movementColumns: ColumnDef<VaultMovementRecord>[] = useMemo(
    () => [
      {
        accessorKey: "timestamp",
        header: "Time",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.timestamp}
          </span>
        ),
      },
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
        accessorKey: "type",
        header: "Type",
        cell: ({ row }) => (
          <span className="text-xs font-medium">{row.original.type}</span>
        ),
      },
      {
        id: "route",
        header: "From → To",
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.fromLocation} → {row.original.toLocation}
          </span>
        ),
      },
      {
        id: "amount",
        header: () => <div className="text-right">Amount</div>,
        cell: ({ row }) => (
          <MoneyDisplay value={row.original.amount} alignRight />
        ),
      },
      {
        accessorKey: "sourceTag",
        header: "Source",
        cell: ({ row }) => (
          <Badge variant="outline" className="text-[11px]">
            {row.original.sourceTag
              .replace(/Source 1/gi, "Owned")
              .replace(/Source 2/gi, "Customer")
              .replace(/Source 3/gi, "Borrowed")}
          </Badge>
        ),
      },
      {
        accessorKey: "staff",
        header: "Staff",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.staff}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <StatusPill
            preset={
              row.original.status === "In Transit" ? "Pending" : "Completed"
            }
            label={row.original.status}
          />
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs gap-1"
              onClick={() =>
                setTimelineTarget({
                  title: `Movement — ${row.original.ref}`,
                  events: row.original.timeline,
                })
              }
            >
              <History className="h-3 w-3" />
              Timeline
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  const lpColumns: ColumnDef<LoanPayableRecord>[] = useMemo(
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
        accessorKey: "lender",
        header: "Lender",
        cell: ({ row }) => (
          <span className="text-xs font-medium">{row.original.lender}</span>
        ),
      },
      {
        accessorKey: "currency",
        header: "Currency",
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.currency}</span>
        ),
      },
      {
        id: "original",
        header: () => <div className="text-right">Original</div>,
        cell: ({ row }) => (
          <MoneyDisplay value={row.original.originalAmount} alignRight />
        ),
      },
      {
        id: "outstanding",
        header: () => <div className="text-right">Outstanding</div>,
        cell: ({ row }) => (
          <MoneyDisplay
            value={row.original.outstandingAmount}
            alignRight
            className="font-semibold"
          />
        ),
      },
      {
        accessorKey: "dueDate",
        header: "Due Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.dueDate}</span>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <StatusPill
            preset={
              row.original.status === "Pending HQ approval"
                ? "Pending HQ approval"
                : row.original.status === "Repaid"
                  ? "Repaid"
                  : row.original.status === "Rejected"
                    ? "Rejected"
                    : row.original.status === "Partially Repaid"
                      ? "Partially Paid"
                      : "Active"
            }
            label={row.original.status}
          />
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const lp = row.original;
          const canRepay =
            lp.status === "Active" || lp.status === "Partially Repaid";
          return (
            <div className="flex justify-end gap-1.5">
              {canRepay ? (
                <Button
                  type="button"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setRepayTarget(lp)}
                >
                  Repay
                </Button>
              ) : null}
              {isDevQuery && lp.status === "Pending HQ approval" ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => {
                      const res = resolveLoanPayableHq(
                        lp.id,
                        true,
                        "HQ Admin (simulated)",
                      );
                      if (res.ok) toast.success(`HQ approved ${lp.ref}`);
                    }}
                  >
                    Simulate HQ approve
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    onClick={() => {
                      const res = resolveLoanPayableHq(
                        lp.id,
                        false,
                        "HQ Admin (simulated)",
                      );
                      if (res.ok) toast.info(`HQ rejected ${lp.ref}`);
                    }}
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
                    title: `Loan Payable — ${lp.ref}`,
                    events: lp.timeline,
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
    [isDevQuery, resolveLoanPayableHq],
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="BR-05 — Cash Drawers, Vault & Banks"
          description="Loading physical cash locations, bank accounts, and movements..."
        />
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        title="BR-05 — Cash Drawers, Vault & Banks"
        description={`${branch.label} · Live physical cash locations, logical funding allocation, branch-owned bank accounts, and business borrowings`}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="gap-1.5"
          onClick={() => setSweepOpen(true)}
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          Drawer-to-Safe Sweep
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="gap-1.5"
          onClick={() => setV2bOpen(true)}
        >
          <Landmark className="h-3.5 w-3.5" />
          Vault-to-Bank / CIT
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setDamagedOpen(true)}
        >
          Damaged Note Purchase
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="gap-1.5"
          onClick={() => setCounterfeitOpen(true)}
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          Counterfeit Confiscation
        </Button>
        <Button
          type="button"
          size="sm"
          className="gap-1.5"
          onClick={() => setRecordLpOpen(true)}
        >
          <Plus className="h-3.5 w-3.5" />
          Record Loan Payable
        </Button>
      </div>

      {/* S1 — PHYSICAL CASH LOCATIONS & LOGICAL FUNDING ALLOCATION */}
      <SectionCard
        title="S1. Physical Cash Locations & Logical Funding Allocation"
        description="Drawers and Main Safe form Usable Physical Cash. Damaged/Restricted Bucket and Open CIT are excluded."
        actions={
          <CurrencyTabs
            value={selectedCurrency}
            onValueChange={setSelectedCurrency}
          />
        }
      >
        {showError ? (
          <ErrorState
            title="Unable to load physical cash positions"
            description="Mock error state triggered via ?error=1."
            onRetry={() => setErrorDismissed(true)}
          />
        ) : isEmptyMode ? (
          <EmptyState
            title="No physical cash locations"
            description="Empty mode active (?empty=1)."
          />
        ) : (
          <div className="space-y-5">
            {/* Bold Usable Physical Cash + Reconciliation */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg border border-border bg-muted/20 p-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Vault className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Usable Physical Cash ({selectedCurrency})
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Drawers + Main Safe only
                    </p>
                  </div>
                </div>
                <div data-testid="br05-usable-cash">
                  <MoneyDisplay
                    value={usablePhysicalCash}
                    className="text-xl font-bold"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-foreground">
                    Logical Funding Allocation ({selectedCurrency})
                  </p>
                  <StatusPill
                    preset={reconciliation.reconciled ? "Completed" : "Overdue"}
                    label={reconciliation.label}
                    icon={reconciliation.reconciled ? CheckCircle2 : undefined}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <p className="text-[11px] text-muted-foreground">
                      Business-Owned Stock
                    </p>
                    <MoneyDisplay
                      value={cState.allocation.source1}
                      className="font-semibold"
                    />
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">
                      Customer-Held Liquidity
                    </p>
                    <MoneyDisplay
                      value={cState.allocation.source2}
                      className="font-semibold"
                    />
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">
                      Borrowed Liquidity
                    </p>
                    <MoneyDisplay
                      value={cState.allocation.source3}
                      className="font-semibold"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Locations Table */}
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-xs">
                <thead className="bg-muted/40 border-b border-border">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">
                      Location
                    </th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">
                      Classification
                    </th>
                    <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                      Balance ({selectedCurrency})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {cState.drawers.map((d) => (
                    <tr key={d.id}>
                      <td className="px-3 py-2 font-medium">{d.tellerName}</td>
                      <td className="px-3 py-2 text-muted-foreground">
                        Usable Drawer
                      </td>
                      <td className="px-3 py-2 text-right">
                        <MoneyDisplay value={d.amount} alignRight />
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td className="px-3 py-2 font-medium">Main Safe</td>
                    <td className="px-3 py-2 text-muted-foreground">
                      Usable Vault Safe
                    </td>
                    <td className="px-3 py-2 text-right">
                      <MoneyDisplay value={cState.mainSafe} alignRight />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Damaged / Restricted Bucket & Open CIT */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-lg border border-border p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold">
                    Damaged / Restricted Bucket (Excluded from Usable Cash)
                  </p>
                  <Select
                    value={bucketFilter}
                    onValueChange={(v) =>
                      setBucketFilter(v as "All" | "Normal" | "Damaged")
                    }
                  >
                    <SelectTrigger
                      className="h-7 w-36 text-xs"
                      aria-label="Note condition filter"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="All">All Conditions</SelectItem>
                      <SelectItem value="Normal">Normal</SelectItem>
                      <SelectItem value="Damaged">Damaged</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {filteredBucket.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No items in Damaged / Restricted Bucket for this filter.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {filteredBucket.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded border border-border bg-muted/15 px-2.5 py-1.5 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="outline" className="text-[10px]">
                              {item.noteCondition}
                            </Badge>
                            {item.isCounterfeit ? (
                              <Badge variant="destructive" className="text-[10px]">
                                Counterfeit · Non-Usable · Serial: {item.serialNumber}
                              </Badge>
                            ) : null}
                          </div>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {item.notes}
                          </p>
                        </div>
                        <MoneyDisplay value={item.amount} alignRight />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-border p-3.5 space-y-2.5">
                <p className="text-xs font-semibold">
                  Open Cash-in-Transit (CIT — Excluded from Usable Cash)
                </p>
                {openCitItems.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No open CIT items in {selectedCurrency}.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {openCitItems.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-2 rounded border border-border bg-muted/15 px-2.5 py-1.5 text-xs"
                      >
                        <div>
                          <span className="font-mono font-semibold text-primary">
                            {c.ref}
                          </span>
                          <span className="ml-2 text-muted-foreground">
                            {c.createdAt}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusPill preset="Pending" label={c.status} />
                          <MoneyDisplay value={c.amount} alignRight />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </SectionCard>

      {/* S2 — BRANCH-OWNED BANK ACCOUNTS */}
      <SectionCard
        title={`S2. Branch-Owned Bank Accounts (${selectedCurrency})`}
        description="Bank balances are separate from physical cash and never combined with it."
      >
        {showError ? (
          <ErrorState
            title="Unable to load bank accounts"
            description="Mock error state triggered via ?error=1."
            onRetry={() => setErrorDismissed(true)}
          />
        ) : isEmptyMode ? (
          <EmptyState
            title="No branch-owned bank accounts"
            description="Empty mode active (?empty=1)."
          />
        ) : (
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/40 border-b border-border">
                <tr>
                  <th className="px-3 py-2 text-left font-medium text-muted-foreground">
                    Account Name
                  </th>
                  <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                    Usable Bank Balance
                  </th>
                  <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                    Owned
                  </th>
                  <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                    Customer
                  </th>
                  <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                    Borrowed
                  </th>
                  <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                    Unmatched Bank Suspense
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {cState.bankAccounts.map((acc) => (
                  <tr key={acc.id}>
                    <td className="px-3 py-2 font-medium">{acc.accountName}</td>
                    <td className="px-3 py-2 text-right font-semibold">
                      <MoneyDisplay value={acc.usableBankBalance} alignRight />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <MoneyDisplay value={acc.allocation.source1} alignRight />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <MoneyDisplay value={acc.allocation.source2} alignRight />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <MoneyDisplay value={acc.allocation.source3} alignRight />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <MoneyDisplay value={acc.unmatchedSuspense} alignRight />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* S3 — RECENT MOVEMENTS & LOAN PAYABLES (SOURCE 3) */}
      <SectionCard
        title="S3. Recent Vault, Bank & Borrowing Movements"
        description="Chronological log of sweeps, vault-to-bank deposits, CIT dispatches, damaged/counterfeit actions, wire debits, and business borrowings."
      >
        {showError ? (
          <ErrorState
            title="Unable to load vault movements"
            description="Mock error state triggered via ?error=1."
            onRetry={() => setErrorDismissed(true)}
          />
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <Select value={mvTypeFilter} onValueChange={setMvTypeFilter}>
                <SelectTrigger
                  className="h-8 w-56 text-xs"
                  aria-label="Movement type filter"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Movement Types</SelectItem>
                  {MOVEMENT_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={mvCcyFilter} onValueChange={setMvCcyFilter}>
                <SelectTrigger
                  className="h-8 w-32 text-xs"
                  aria-label="Movement currency filter"
                >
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

            {filteredMovements.length === 0 ? (
              <EmptyState
                title="No vault or bank movements"
                description="No movements match the selected filters."
              />
            ) : (
              <div className="w-full max-w-full overflow-x-auto">
                <DataTable columns={movementColumns} data={filteredMovements} />
              </div>
            )}

            {/* Loan Payables (Source 3) Sub-table */}
            <div className="space-y-2.5 pt-2 border-t border-border min-w-0">
              <h3 className="text-sm font-semibold text-foreground">
                Loan Payables (Borrowed — Separate from Customer Katha)
              </h3>
              {branchLoanPayables.length === 0 ? (
                <EmptyState
                  title="No Loan Payables"
                  description="No business borrowings recorded for this branch."
                />
              ) : (
                <div className="w-full max-w-full overflow-x-auto">
                  <DataTable columns={lpColumns} data={branchLoanPayables} />
                </div>
              )}
            </div>
          </div>
        )}
      </SectionCard>

      {/* 6 Modals */}
      {sweepOpen ? (
        <SweepModal
          open
          onOpenChange={setSweepOpen}
          defaultCurrency={selectedCurrency}
        />
      ) : null}
      {v2bOpen ? (
        <VaultToBankCitModal
          open
          onOpenChange={setV2bOpen}
          defaultCurrency={selectedCurrency}
        />
      ) : null}
      {damagedOpen ? (
        <DamagedPurchaseModal
          open
          onOpenChange={setDamagedOpen}
          defaultCurrency={selectedCurrency}
        />
      ) : null}
      {counterfeitOpen ? (
        <CounterfeitConfiscationModal
          open
          onOpenChange={setCounterfeitOpen}
          defaultCurrency={selectedCurrency}
        />
      ) : null}
      {recordLpOpen ? (
        <RecordLoanPayableModal
          open
          onOpenChange={setRecordLpOpen}
          defaultCurrency={selectedCurrency}
        />
      ) : null}
      <RepayLoanPayableModal
        loanPayable={repayTarget}
        onClose={() => setRepayTarget(null)}
      />

      <TimelineDrawer
        open={Boolean(timelineTarget)}
        onOpenChange={(o) => !o && setTimelineTarget(null)}
        title={timelineTarget?.title ?? "Timeline"}
        events={timelineTarget?.events ?? []}
      />
    </div>
  );
}
