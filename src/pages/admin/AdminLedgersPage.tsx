import { useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import Decimal from "decimal.js";
import { Eye, Lock, Printer, RotateCcw } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  CurrencyChip,
  DataTable,
  EmptyState,
  ErrorState,
  MoneyDisplay,
  PageHeader,
  PinPrompt,
  PrintSheet,
  SectionCard,
  StatusPill,
} from "@/components/sarafi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { BRANCH_IDS, BRANCH_REGISTRY } from "@/config/branches";
import { CURRENCY_CODES } from "@/config/currencies";
import { createMoney } from "@/lib/money";
import type { LedgerTransaction } from "@/mock/ledgers";
import { findCustomerGloballyById } from "@/stores/customerAuthStore";
import { useCustomersStore } from "@/stores/customersStore";
import { useHqRoleStore } from "@/stores/hqRoleStore";
import { useLedgerStore } from "@/stores/ledgerStore";

export function AdminLedgersPage() {
  const [searchParams] = useSearchParams();
  const isEmptyParam = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";

  const role = useHqRoleStore((s) => s.role);
  const locationFilter = useHqRoleStore((s) => s.locationFilter);

  const transactionsByBranch = useLedgerStore((s) => s.transactionsByBranch);
  const printAuditLog = useLedgerStore((s) => s.printAuditLog);
  const printRetryQueue = useLedgerStore((s) => s.printRetryQueue);
  const postContraReversal = useLedgerStore((s) => s.postContraReversal);
  const recordPrintAttempt = useLedgerStore((s) => s.recordPrintAttempt);

  const debitPocket = useCustomersStore((s) => s.debitPocket);
  const creditPocket = useCustomersStore((s) => s.creditPocket);

  const [loading, setLoading] = useState(true);
  const [branchFilter, setBranchFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [currencyFilter, setCurrencyFilter] = useState("All");
  const [staffFilter, setStaffFilter] = useState("All");
  const [printStatusFilter, setPrintStatusFilter] = useState("All");
  const [noteCondFilter, setNoteCondFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Drawers & Modals
  const [journalTxn, setJournalTxn] = useState<LedgerTransaction | null>(null);
  const [contraTarget, setContraTarget] = useState<LedgerTransaction | null>(
    null,
  );
  const [contraReason, setContraReason] = useState("");
  const [contraPinOpen, setContraPinOpen] = useState(false);

  const [reprintTarget, setReprintTarget] = useState<LedgerTransaction | null>(
    null,
  );
  const [reprintReason, setReprintReason] = useState("");
  const [reprintPreviewTxn, setReprintPreviewTxn] =
    useState<LedgerTransaction | null>(null);

  useEffect(() => {
    if (locationFilter !== "All Locations") {
      setBranchFilter(locationFilter);
    }
  }, [locationFilter]);

  useEffect(() => {
    if (isEmptyParam || isErrorParam) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 380);
    return () => clearTimeout(t);
  }, [isEmptyParam, isErrorParam]);

  const allTxns = useMemo(() => {
    if (isEmptyParam) return [];
    const list: LedgerTransaction[] = [];
    for (const bId of BRANCH_IDS) {
      list.push(...(transactionsByBranch[bId] ?? []));
    }
    return list.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [transactionsByBranch, isEmptyParam]);

  const getPrintStatus = (txn: LedgerTransaction): string => {
    if (
      printRetryQueue.some(
        (q) => q.ref === txn.ref && q.status === "Pending Retry",
      )
    ) {
      return "Print Retry Queue";
    }
    const entries = printAuditLog.filter((e) => e.ref === txn.ref);
    if (entries.some((e) => e.mode === "COPY / REPRINT")) return "COPY / REPRINT";
    if (entries.some((e) => e.mode === "ORIGINAL")) return "ORIGINAL";
    return "Optional / Not Requested";
  };

  const uniqueTypes = useMemo(
    () => Array.from(new Set(allTxns.map((t) => t.type))),
    [allTxns],
  );
  const uniqueStaff = useMemo(
    () => Array.from(new Set(allTxns.map((t) => t.createdBy))),
    [allTxns],
  );

  const filteredTxns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTxns.filter((t) => {
      if (branchFilter !== "All" && t.branch !== branchFilter) return false;
      if (typeFilter !== "All" && t.type !== typeFilter) return false;
      if (
        currencyFilter !== "All" &&
        t.primaryAmount.currency !== currencyFilter
      ) {
        return false;
      }
      if (staffFilter !== "All" && t.createdBy !== staffFilter) return false;
      if (
        printStatusFilter !== "All" &&
        getPrintStatus(t) !== printStatusFilter
      ) {
        return false;
      }
      if (noteCondFilter !== "All") {
        const cond = t.noteCondition ?? "Normal";
        if (cond !== noteCondFilter) return false;
      }
      if (q) {
        const hay = `${t.ref} ${t.customerName ?? ""} ${t.narration} ${t.createdBy}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    allTxns,
    branchFilter,
    typeFilter,
    currencyFilter,
    staffFilter,
    printStatusFilter,
    noteCondFilter,
    searchQuery,
    printAuditLog,
    printRetryQueue,
  ]);

  // Per-currency summary bar (never combined across currencies)
  const currencySummary = useMemo(() => {
    return CURRENCY_CODES.map((ccy) => {
      let sum = new Decimal(0);
      let count = 0;
      for (const t of filteredTxns) {
        if (t.primaryAmount.currency !== ccy) continue;
        count += 1;
        sum = sum.add(new Decimal(t.primaryAmount.amount).abs());
      }
      return {
        currency: ccy,
        count,
        total: createMoney(sum.toFixed(2), ccy),
      };
    });
  }, [filteredTxns]);

  const handleConfirmContra = () => {
    if (!contraTarget) return;
    // Check pocket negative guard for deposits / credits
    if (
      (contraTarget.type === "Cash Deposit" ||
        contraTarget.type === "FX Conversion") &&
      contraTarget.customerId
    ) {
      const targetCcy =
        contraTarget.creditedAmount?.currency ??
        contraTarget.primaryAmount.currency;
      const targetAmt = new Decimal(
        contraTarget.creditedAmount?.amount ??
          contraTarget.primaryAmount.amount,
      );
      const cust = findCustomerGloballyById(contraTarget.customerId);
      if (cust) {
        const avail = new Decimal(cust.pockets[targetCcy].available.amount);
        if (avail.lt(targetAmt)) {
          toast.error("Contra reversal blocked", {
            description: `Cannot reverse: ${cust.fullName}'s ${targetCcy} pocket (${avail.toFixed(2)}) would go negative.`,
          });
          setContraPinOpen(false);
          setContraTarget(null);
          return;
        }
        debitPocket(
          cust.branchId,
          cust.id,
          targetCcy,
          targetAmt.toFixed(2),
        );
      }
    } else if (
      contraTarget.type === "Cash Withdrawal" &&
      contraTarget.customerId
    ) {
      const cust = findCustomerGloballyById(contraTarget.customerId);
      if (cust) {
        creditPocket(
          cust.branchId,
          cust.id,
          contraTarget.primaryAmount.currency,
          contraTarget.primaryAmount.amount,
        );
      }
    }

    const contra = postContraReversal(
      contraTarget.branch,
      contraTarget.id,
      contraReason,
      `HQ Admin (${role})`,
    );
    if (!contra) {
      toast.error("Unable to post contra reversal");
    } else {
      toast.success("Contra-entry reversal posted", {
        description: `${contra.ref} reversed ${contraTarget.ref} at ${contraTarget.branch}.`,
      });
    }
    setContraPinOpen(false);
    setContraTarget(null);
    setContraReason("");
  };

  const handleConfirmReprint = () => {
    if (!reprintTarget || !reprintReason.trim()) return;
    recordPrintAttempt(
      reprintTarget.branch,
      reprintTarget.ref,
      reprintTarget.type,
      `HQ Admin (${role})`,
      reprintReason.trim(),
    );
    toast.success("Reprint logged (COPY / REPRINT)", {
      description: `${reprintTarget.ref} reason recorded in PrintAuditLog.`,
    });
    setReprintPreviewTxn(reprintTarget);
    setReprintTarget(null);
    setReprintReason("");
  };

  if (isErrorParam) {
    return (
      <ErrorState
        title="Unable to load Master Transaction Register"
        description="Simulated error state (?error=1)."
        onRetry={() => window.location.assign("/admin/ledgers")}
      />
    );
  }

  const columns: ColumnDef<LedgerTransaction, unknown>[] = [
    {
      accessorKey: "createdAtLabel",
      header: "Time / Lock",
      cell: ({ row }) => {
        const isLocked = Date.now() - row.original.createdAtMs >= 300_000;
        return (
          <div className="text-xs whitespace-nowrap">
            <p className="text-muted-foreground">{row.original.createdAtLabel}</p>
            <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
              {isLocked ? <Lock className="h-2.5 w-2.5" /> : null}
              {isLocked ? "5m Locked" : "Editable"}
            </span>
          </div>
        );
      },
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
      cell: ({ row }) => (
        <Badge variant="outline" className="text-xs font-normal">
          {row.original.branch}
        </Badge>
      ),
    },
    {
      accessorKey: "type",
      header: "Type",
      cell: ({ row }) => (
        <div className="text-xs">
          <p>{row.original.type}</p>
          <p className="text-[11px] text-muted-foreground">
            {row.original.noteCondition ?? "Normal"}
          </p>
        </div>
      ),
    },
    {
      id: "customer",
      header: "Customer / Handler",
      cell: ({ row }) => (
        <div className="text-xs">
          <p className="font-medium">
            {row.original.customerName ??
              row.original.walkInParty?.fullName ??
              "—"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {row.original.createdBy}
          </p>
        </div>
      ),
    },
    {
      id: "amount",
      header: () => <span className="block text-right">Amount</span>,
      cell: ({ row }) => (
        <MoneyDisplay value={row.original.primaryAmount} alignRight />
      ),
    },
    {
      id: "print",
      header: "Print",
      cell: ({ row }) => (
        <span className="text-[11px] text-muted-foreground">
          {getPrintStatus(row.original)}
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
      header: () => <span className="block text-right">Actions</span>,
      cell: ({ row }) => {
        const t = row.original;
        return (
          <div className="flex items-center justify-end gap-1">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs gap-1"
              onClick={() => setJournalTxn(t)}
            >
              <Eye className="h-3 w-3" />
              Journal
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs gap-1"
              onClick={() => {
                setReprintReason("");
                setReprintTarget(t);
              }}
            >
              <Printer className="h-3 w-3" />
              Reprint
            </Button>
            {t.status !== "Reversed" && t.type !== "Reversal" ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs gap-1 text-red-700 border-red-200"
                onClick={() => {
                  setContraReason("");
                  setContraTarget(t);
                }}
              >
                <RotateCcw className="h-3 w-3" />
                Contra Reverse
              </Button>
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="HQ-04 · Master Transaction Register"
        description="All branches' ledger entries with 5-minute edit lock, HQ contra-reversals, and audited COPY/REPRINT."
      />

      {loading ? (
        <div className="space-y-4" aria-label="Loading master register">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <>
          {/* S1: Filters */}
          <SectionCard title="1. Advanced Filters">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Search</Label>
                <Input
                  placeholder="Ref, customer, narration..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="mt-1"
                  aria-label="Search register"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Branch</Label>
                <Select value={branchFilter} onValueChange={setBranchFilter}>
                  <SelectTrigger className="mt-1" aria-label="Filter branch">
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
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Type</Label>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="mt-1" aria-label="Filter type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Types</SelectItem>
                    {uniqueTypes.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Currency</Label>
                <Select value={currencyFilter} onValueChange={setCurrencyFilter}>
                  <SelectTrigger className="mt-1" aria-label="Filter currency">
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
              <div>
                <Label className="text-xs text-muted-foreground">
                  Physical Handler Staff
                </Label>
                <Select value={staffFilter} onValueChange={setStaffFilter}>
                  <SelectTrigger className="mt-1" aria-label="Filter staff">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Staff</SelectItem>
                    {uniqueStaff.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">
                  Print Status
                </Label>
                <Select
                  value={printStatusFilter}
                  onValueChange={setPrintStatusFilter}
                >
                  <SelectTrigger className="mt-1" aria-label="Filter print status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Print Statuses</SelectItem>
                    <SelectItem value="Optional / Not Requested">
                      Optional / Not Requested
                    </SelectItem>
                    <SelectItem value="ORIGINAL">ORIGINAL</SelectItem>
                    <SelectItem value="COPY / REPRINT">
                      COPY / REPRINT
                    </SelectItem>
                    <SelectItem value="Print Retry Queue">
                      Print Retry Queue
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">
                  Note Condition
                </Label>
                <Select
                  value={noteCondFilter}
                  onValueChange={setNoteCondFilter}
                >
                  <SelectTrigger className="mt-1" aria-label="Filter note condition">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Conditions</SelectItem>
                    <SelectItem value="Normal">Normal</SelectItem>
                    <SelectItem value="Damaged">Damaged</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </SectionCard>

          {/* S3: Filtered Per-Currency Summary Bar */}
          <SectionCard
            title="2. Filtered Summary (Per Currency — Never Combined)"
            description="Counts and volumes separated strictly by AED, PKR, and SAR."
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {currencySummary.map((s) => (
                <div
                  key={s.currency}
                  data-testid={`hq04-summary-${s.currency}`}
                  className="rounded-lg border border-border p-3 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2">
                    <CurrencyChip currency={s.currency} />
                    <span className="text-muted-foreground">
                      {s.count} txn(s)
                    </span>
                  </div>
                  <MoneyDisplay value={s.total} />
                </div>
              ))}
            </div>
          </SectionCard>

          {/* S2: Master Transaction Table */}
          <SectionCard title="3. Master Transaction Table">
            {filteredTxns.length === 0 ? (
              <EmptyState
                title="No matching transactions"
                description="Adjust filters or search query."
              />
            ) : (
              <DataTable<LedgerTransaction, unknown>
                columns={columns}
                data={filteredTxns}
                pageSize={10}
              />
            )}
          </SectionCard>
        </>
      )}

      {/* Timeline & Journal Drawer */}
      <Sheet
        open={journalTxn !== null}
        onOpenChange={(open) => {
          if (!open) setJournalTxn(null);
        }}
      >
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Transaction Timeline & Journal — {journalTxn?.ref}</SheetTitle>
            <SheetDescription>
              {journalTxn?.type} · {journalTxn?.branch}
            </SheetDescription>
          </SheetHeader>
          {journalTxn ? (
            <div className="mt-4 space-y-3 text-xs">
              <p>
                <strong>Narration:</strong> {journalTxn.narration}
              </p>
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

      {/* Contra-Entry Reversal Modal */}
      <Dialog
        open={contraTarget !== null && !contraPinOpen}
        onOpenChange={(open) => {
          if (!open) setContraTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Contra-Entry Reversal (HQ PIN)</DialogTitle>
            <DialogDescription>
              {contraTarget
                ? `Reverse ${contraTarget.ref} (${contraTarget.primaryAmount.currency} ${contraTarget.primaryAmount.amount}) at ${contraTarget.branch}. Works for any day/branch.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="hq-contra-reason" className="text-xs">
              Mandatory Reversal Reason *
            </Label>
            <Input
              id="hq-contra-reason"
              value={contraReason}
              onChange={(e) => setContraReason(e.target.value)}
              placeholder="Enter reason for contra-entry reversal..."
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setContraTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!contraReason.trim()}
              onClick={() => setContraPinOpen(true)}
            >
              Proceed to HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <PinPrompt
        open={contraPinOpen}
        onOpenChange={setContraPinOpen}
        variant="HQ PIN"
        title="HQ PIN — Contra-Entry Reversal"
        reason={
          contraTarget
            ? `Post contra-reversal for ${contraTarget.ref}: ${contraReason}`
            : ""
        }
        onVerified={handleConfirmContra}
      />

      {/* Reprint with COPY/REPRINT Reason Modal */}
      <Dialog
        open={reprintTarget !== null}
        onOpenChange={(open) => {
          if (!open) setReprintTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reprint with COPY / REPRINT Reason</DialogTitle>
            <DialogDescription>
              {reprintTarget
                ? `Log an audited COPY / REPRINT for ${reprintTarget.ref}.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="hq-reprint-reason" className="text-xs">
              Reprint Reason *
            </Label>
            <Input
              id="hq-reprint-reason"
              value={reprintReason}
              onChange={(e) => setReprintReason(e.target.value)}
              placeholder="e.g., Customer requested duplicate copy"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setReprintTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!reprintReason.trim()}
              onClick={handleConfirmReprint}
            >
              Print COPY / REPRINT
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reprint Sheet Preview */}
      <Dialog
        open={reprintPreviewTxn !== null}
        onOpenChange={(open) => {
          if (!open) setReprintPreviewTxn(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>COPY / REPRINT — {reprintPreviewTxn?.ref}</DialogTitle>
          </DialogHeader>
          {reprintPreviewTxn ? (
            <PrintSheet
              title={reprintPreviewTxn.type}
              referenceCode={reprintPreviewTxn.ref}
              branchLabel={BRANCH_REGISTRY[reprintPreviewTxn.branch].label}
              timestamp={reprintPreviewTxn.createdAtLabel}
              watermark="COPY / REPRINT"
              printCustomerCopy={true}
              printOfficeCopy={false}
            >
              <div className="text-xs space-y-1">
                <p>
                  <strong>Amount:</strong>{" "}
                  {reprintPreviewTxn.primaryAmount.currency}{" "}
                  {reprintPreviewTxn.primaryAmount.amount}
                </p>
                <p>
                  <strong>Narration:</strong> {reprintPreviewTxn.narration}
                </p>
              </div>
            </PrintSheet>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setReprintPreviewTxn(null)}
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
