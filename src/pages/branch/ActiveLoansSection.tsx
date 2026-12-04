import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Eye,
  History,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { BRANCH_REGISTRY } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { createMoney } from "@/lib/money";
import type { LedgerTransaction } from "@/mock/ledgers";
import {
  deriveLoanStatus,
  type LoanKind,
  type LoanRecord,
  type LoanRepayment,
  type LoanStatus,
  type PendingHqRequest,
} from "@/mock/loans";
import { useCustomersStore } from "@/stores/customersStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useLoansStore } from "@/stores/loansStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  CurrencyChip,
  DataTable,
  EmptyState,
  ErrorState,
  MoneyDisplay,
  PrintDialog,
  SectionCard,
  StatusPill,
  TimelineDrawer,
} from "@/components/sarafi";
import {
  CreateLoanModal,
  LoanAgreementDialog,
  QuotaDrawModal,
  RecordRepaymentModal,
  RequestExtensionModal,
  ReverseReallocateRepaymentModal,
} from "./LoansModals";

export function ActiveLoansSection({
  isEmptyMode,
  showError,
  onRetryError,
}: {
  isEmptyMode: boolean;
  showError: boolean;
  onRetryError: () => void;
}) {
  const [searchParams] = useSearchParams();
  const isDevQuery = searchParams.get("dev") === "1";

  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const branch = BRANCH_REGISTRY[activeBranchId];
  const loans = useLoansStore((s) => s.loansByBranch[activeBranchId]);
  const pendingHqRequests = useLoansStore((s) => s.pendingHqRequests).filter(
    (r) => r.branchId === activeBranchId,
  );
  const decideHqRequest = useLoansStore((s) => s.decideHqRequest);
  const commitReservedQuota = useCustomersStore((s) => s.commitReservedQuota);
  const releaseReservedQuota = useCustomersStore((s) => s.releaseReservedQuota);
  const creditPocket = useCustomersStore((s) => s.creditPocket);
  const addTransaction = useLedgerStore((s) => s.addTransaction);
  const resolveReversalHq = useLedgerStore((s) => s.resolveReversalHq);
  const hasOriginalPrinted = useLedgerStore((s) => s.hasOriginalPrinted);
  const recordPrintAttempt = useLedgerStore((s) => s.recordPrintAttempt);

  // Filters
  const [searchText, setSearchText] = useState("");
  const [currencyFilter, setCurrencyFilter] = useState<CurrencyCode | "ALL">(
    "ALL",
  );
  const [statusFilter, setStatusFilter] = useState<LoanStatus | "ALL">("ALL");
  const [kindFilter, setKindFilter] = useState<LoanKind | "ALL">("ALL");

  // Modals & Drawers
  const [createOpen, setCreateOpen] = useState(false);
  const [agreementLoan, setAgreementLoan] = useState<LoanRecord | null>(null);
  const [repaymentLoan, setRepaymentLoan] = useState<LoanRecord | null>(null);
  const [repaymentReceiptTxn, setRepaymentReceiptTxn] =
    useState<LedgerTransaction | null>(null);
  const [extensionLoan, setExtensionLoan] = useState<LoanRecord | null>(null);
  const [quotaOpen, setQuotaOpen] = useState(false);
  const [detailsLoanId, setDetailsLoanId] = useState<string | null>(null);
  const [timelineLoan, setTimelineLoan] = useState<LoanRecord | null>(null);
  const [m7Target, setM7Target] = useState<{
    loan: LoanRecord;
    repayment: LoanRepayment;
  } | null>(null);

  const detailsLoan = useMemo(
    () => loans.find((l) => l.id === detailsLoanId) ?? null,
    [loans, detailsLoanId],
  );

  const enrichedLoans = useMemo(() => {
    if (isEmptyMode) return [];
    const q = searchText.trim().toLowerCase();
    return loans
      .map((l) => ({
        loan: l,
        derivedStatus: deriveLoanStatus(l, activeBranchId),
      }))
      .filter(({ loan, derivedStatus }) => {
        if (currencyFilter !== "ALL" && loan.currency !== currencyFilter) {
          return false;
        }
        if (statusFilter !== "ALL" && derivedStatus !== statusFilter) {
          return false;
        }
        if (kindFilter !== "ALL" && loan.kind !== kindFilter) {
          return false;
        }
        if (q) {
          if (
            !loan.ref.toLowerCase().includes(q) &&
            !loan.customerName.toLowerCase().includes(q) &&
            !loan.customerId.toLowerCase().includes(q)
          ) {
            return false;
          }
        }
        return true;
      });
  }, [
    loans,
    isEmptyMode,
    searchText,
    currencyFilter,
    statusFilter,
    kindFilter,
    activeBranchId,
  ]);

  const handleHqDecision = (
    req: PendingHqRequest,
    decision: "approve" | "reject",
  ) => {
    if (req.type === "Quota Draw") {
      const { customerId, customerName, currency, amount } = req.payload;
      const ccy = currency as CurrencyCode;
      if (decision === "approve") {
        commitReservedQuota(activeBranchId, customerId, ccy, amount);
        creditPocket(activeBranchId, customerId, ccy, amount);
        addTransaction(activeBranchId, {
          type: "Quota Draw",
          branch: activeBranchId,
          createdBy: "Main HQ (Simulated)",
          customerId,
          customerName,
          primaryAmount: createMoney(amount, ccy),
          creditedAmount: createMoney(amount, ccy),
          creditedCustomerId: customerId,
          noteCondition: "Normal",
          narration: `HQ decision (simulated): Quota Draw ${ccy} ${amount}`,
        });
      } else {
        releaseReservedQuota(activeBranchId, customerId, ccy, amount);
      }
    } else if (req.type === "Local Reversal") {
      resolveReversalHq(
        activeBranchId,
        req.payload.txnRef,
        decision === "approve",
        req.payload.reason,
      );
    }

    decideHqRequest(req.id, decision);
    toast.info(`HQ decision (simulated): ${decision}`, {
      description: req.summary,
    });
  };

  type RowEntry = { loan: LoanRecord; derivedStatus: LoanStatus };

  const columns: ColumnDef<RowEntry>[] = useMemo(
    () => [
      {
        id: "ref",
        header: "Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-primary">
            {row.original.loan.ref}
          </span>
        ),
      },
      {
        id: "kind",
        header: "Kind",
        cell: ({ row }) => (
          <span className="text-xs">{row.original.loan.kind}</span>
        ),
      },
      {
        id: "customer",
        header: "Customer",
        cell: ({ row }) => (
          <span className="text-xs font-medium">
            {row.original.loan.customerName}
          </span>
        ),
      },
      {
        id: "currency",
        header: "Currency",
        cell: ({ row }) => (
          <CurrencyChip currency={row.original.loan.currency} />
        ),
      },
      {
        id: "originalPrincipal",
        header: () => <div className="text-right">Original Principal</div>,
        cell: ({ row }) => (
          <MoneyDisplay
            value={row.original.loan.originalPrincipal}
            alignRight
          />
        ),
      },
      {
        id: "remainingPrincipal",
        header: () => <div className="text-right">Remaining Principal</div>,
        cell: ({ row }) => (
          <MoneyDisplay
            value={row.original.loan.remainingPrincipal}
            alignRight
            className="font-semibold"
          />
        ),
      },
      {
        id: "originalDueDate",
        header: "Original Due Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.loan.originalDueDate}
          </span>
        ),
      },
      {
        id: "revisedDueDate",
        header: "Revised Due Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.loan.revisedDueDate || "—"}
          </span>
        ),
      },
      {
        id: "partialRepayments",
        header: "Partial repayments",
        cell: ({ row }) => (
          <span className="tabular-nums text-xs">
            {
              row.original.loan.repayments.filter((r) => r.status === "Posted")
                .length
            }
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <StatusPill preset={row.original.derivedStatus} />
        ),
      },
      {
        id: "agreement",
        header: "Agreement",
        cell: ({ row }) => (
          <StatusPill
            label={
              row.original.loan.agreementPrinted ? "Printed" : "Print pending"
            }
            variant={
              row.original.loan.agreementPrinted ? "success" : "warning"
            }
          />
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const { loan, derivedStatus } = row.original;
          const isRepaid = derivedStatus === "Repaid";
          return (
            <div className="flex items-center justify-end gap-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs"
                disabled={isRepaid}
                onClick={() => setRepaymentLoan(loan)}
              >
                Record Repayment
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs"
                disabled={isRepaid}
                onClick={() => setExtensionLoan(loan)}
              >
                Request Extension
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs gap-1"
                onClick={() => setDetailsLoanId(loan.id)}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Details
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs gap-1"
                onClick={() => setTimelineLoan(loan)}
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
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
    <div className="space-y-6">
      <SectionCard
        title="Active Loans & Dues"
        description="Interest-free principal obligations and due items. Overdue status never disables other customer transactions."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              className="gap-1.5"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Create Loan Receivable / Urgent Advance
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => setQuotaOpen(true)}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              VIP Overdraft / Quota Draw
            </Button>
          </div>
        }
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
                placeholder="Search ref or customer..."
                aria-label="Search loans"
                className="pl-8"
              />
            </div>

            <Select
              value={currencyFilter}
              onValueChange={(v) =>
                setCurrencyFilter(v as CurrencyCode | "ALL")
              }
            >
              <SelectTrigger aria-label="Filter loans by currency">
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
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as LoanStatus | "ALL")}
            >
              <SelectTrigger aria-label="Filter loans by status">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Due Today">Due Today</SelectItem>
                <SelectItem value="Overdue">Overdue</SelectItem>
                <SelectItem value="Extension Pending HQ">
                  Extension Pending HQ
                </SelectItem>
                <SelectItem value="Repaid">Repaid</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={kindFilter}
              onValueChange={(v) => setKindFilter(v as LoanKind | "ALL")}
            >
              <SelectTrigger aria-label="Filter loans by kind">
                <SelectValue placeholder="All Kinds" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Kinds</SelectItem>
                <SelectItem value="Loan Receivable">Loan Receivable</SelectItem>
                <SelectItem value="Due Item">Due Item</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {showError ? (
            <ErrorState
              title="Loans & Dues Unavailable"
              description="Simulated error triggered via ?error=1."
              onRetry={onRetryError}
            />
          ) : (
            <DataTable
              columns={columns}
              data={enrichedLoans}
              searchPlaceholder="Quick filter visible loans..."
              pageSize={10}
              emptyTitle="No active loans"
              emptyDescription="No matching loan receivables or due items."
            />
          )}

          <p className="text-xs text-muted-foreground">
            Loan repayments are recorded here; ordinary Katha deposits never clear a loan.
          </p>
        </div>
      </SectionCard>

      {/* HQ Escalations / Pending HQ Approval Queue */}
      <SectionCard
        title="HQ Escalations (Pending HQ approval)"
        description="Requests requiring Main HQ decision (extensions, prior-day/cross-branch reversals, quota draws)."
      >
        {isEmptyMode || pendingHqRequests.length === 0 ? (
          <EmptyState
            title="No HQ-pending requests"
            description="Escalated extensions, prior-day corrections, and quota draws appear here."
          />
        ) : (
          <ul className="divide-y divide-border">
            {pendingHqRequests.map((req) => (
              <li
                key={req.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-primary">
                      {req.targetRef}
                    </span>
                    <Badge variant="outline" className="text-[11px]">
                      {req.type}
                    </Badge>
                    <StatusPill
                      label={req.status}
                      variant={
                        req.status === "Pending HQ approval"
                          ? "warning"
                          : req.status === "HQ Approved"
                            ? "success"
                            : "neutral"
                      }
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">{req.summary}</p>
                </div>

                {isDevQuery && req.status === "Pending HQ approval" ? (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleHqDecision(req, "approve")}
                    >
                      Simulate HQ approve
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleHqDecision(req, "reject")}
                    >
                      Simulate HQ reject
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      {/* Details Drawer */}
      <Sheet
        open={Boolean(detailsLoan)}
        onOpenChange={(open) => {
          if (!open) setDetailsLoanId(null);
        }}
      >
        <SheetContent side="right" className="w-full sm:max-w-2xl flex flex-col">
          {detailsLoan ? (
            <>
              <SheetHeader className="border-b border-border pb-4">
                <SheetTitle>
                  Loan Details — {detailsLoan.ref} ({detailsLoan.kind})
                </SheetTitle>
                <SheetDescription>
                  {detailsLoan.customerName} ({detailsLoan.customerId}) · Originated at{" "}
                  {detailsLoan.originBranch}
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto py-4 space-y-5">
                {!detailsLoan.agreementPrinted ? (
                  <div className="rounded-md border border-amber-300 bg-amber-50 p-3 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs font-semibold text-amber-950">
                      Loan Agreement ORIGINAL print is pending.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => setAgreementLoan(detailsLoan)}
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Print Loan Agreement ORIGINAL
                    </Button>
                  </div>
                ) : null}

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-lg border border-border p-3.5 text-xs">
                  <div>
                    <p className="text-muted-foreground">Original Principal</p>
                    <MoneyDisplay
                      value={detailsLoan.originalPrincipal}
                      className="font-semibold"
                    />
                  </div>
                  <div>
                    <p className="text-muted-foreground">Remaining Principal</p>
                    <MoneyDisplay
                      value={detailsLoan.remainingPrincipal}
                      className="font-semibold"
                    />
                  </div>
                  <div>
                    <p className="text-muted-foreground">Status</p>
                    <StatusPill
                      preset={deriveLoanStatus(detailsLoan, activeBranchId)}
                    />
                  </div>
                  <div>
                    <p className="text-muted-foreground">Original Due Date</p>
                    <p className="font-mono">{detailsLoan.originalDueDate}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Revised Due Date</p>
                    <p className="font-mono">
                      {detailsLoan.revisedDueDate || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Origin Branch</p>
                    <p className="font-medium">{detailsLoan.originBranch}</p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wide">
                      Repayments History
                    </h4>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={
                        deriveLoanStatus(detailsLoan, activeBranchId) === "Repaid"
                      }
                      onClick={() => setRepaymentLoan(detailsLoan)}
                    >
                      Record Repayment
                    </Button>
                  </div>

                  {detailsLoan.repayments.length === 0 ? (
                    <EmptyState
                      title="No repayments recorded"
                      description="Repayments applied to this loan appear here."
                    />
                  ) : (
                    <ul className="divide-y divide-border rounded-lg border border-border px-3">
                      {detailsLoan.repayments.map((rep) => (
                        <li
                          key={rep.id}
                          className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold">
                                {rep.receiptRef}
                              </span>
                              <span className="font-mono text-muted-foreground">
                                {rep.date}
                              </span>
                              <StatusPill
                                label={rep.status}
                                variant={
                                  rep.status === "Posted" ? "success" : "neutral"
                                }
                              />
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                              Received at {rep.receivedBranch} · {rep.internalClearing}
                              {rep.paidInAmount
                                ? ` · Paid in ${rep.paidInAmount.currency} ${rep.paidInAmount.amount}`
                                : ""}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <MoneyDisplay
                              value={rep.amount}
                              alignRight
                              className="font-semibold"
                            />
                            {rep.status === "Posted" ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs gap-1"
                                onClick={() =>
                                  setM7Target({
                                    loan: detailsLoan,
                                    repayment: rep,
                                  })
                                }
                              >
                                <RotateCcw className="h-3 w-3" />
                                Reverse / Reallocate
                              </Button>
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* Modals */}
      {createOpen ? (
        <CreateLoanModal
          open
          onOpenChange={setCreateOpen}
          onCreated={(loan) => {
            setCreateOpen(false);
            setAgreementLoan(loan);
          }}
        />
      ) : null}

      <LoanAgreementDialog
        loan={agreementLoan}
        onClose={() => setAgreementLoan(null)}
      />

      {repaymentLoan ? (
        <RecordRepaymentModal
          open
          onOpenChange={(open) => {
            if (!open) setRepaymentLoan(null);
          }}
          initialLoan={repaymentLoan}
          onReceiptReady={(txn) => {
            setRepaymentLoan(null);
            setRepaymentReceiptTxn(txn);
          }}
        />
      ) : null}

      {repaymentReceiptTxn ? (
        <PrintDialog
          open
          onOpenChange={(open) => {
            if (!open) setRepaymentReceiptTxn(null);
          }}
          title="Loan Repayment Receipt"
          referenceCode={repaymentReceiptTxn.ref}
          branchLabel={branch.label}
          timestamp={repaymentReceiptTxn.createdAtLabel}
          watermark={
            hasOriginalPrinted(repaymentReceiptTxn.ref)
              ? "COPY / REPRINT"
              : "ORIGINAL"
          }
          defaultCustomerCopy={false}
          defaultOfficeCopy={false}
          skipLabel="Skip (no print)"
          onPrintConfirm={() => {
            const res = recordPrintAttempt(
              activeBranchId,
              repaymentReceiptTxn.ref,
              "Loan Repayment Receipt",
              repaymentReceiptTxn.createdBy,
            );
            toast.success(
              res.queued
                ? "Printer jam simulated — added to Print Retry Queue"
                : `Receipt printed (${res.mode})`,
            );
          }}
        >
          <div className="grid grid-cols-2 gap-y-1.5 gap-x-4">
            <span className="text-slate-500">Customer:</span>
            <span className="font-medium">
              {repaymentReceiptTxn.customerName}
            </span>
            <span className="text-slate-500">Amount Applied:</span>
            <MoneyDisplay
              value={repaymentReceiptTxn.primaryAmount}
              className="font-semibold"
            />
            <span className="text-slate-500">Authorization:</span>
            <span>Authorised by Staff PIN</span>
          </div>
        </PrintDialog>
      ) : null}

      <ReverseReallocateRepaymentModal
        open={Boolean(m7Target)}
        onOpenChange={(open) => {
          if (!open) setM7Target(null);
        }}
        loan={m7Target?.loan ?? null}
        repayment={m7Target?.repayment ?? null}
      />

      <RequestExtensionModal
        open={Boolean(extensionLoan)}
        onOpenChange={(open) => {
          if (!open) setExtensionLoan(null);
        }}
        loan={extensionLoan}
      />

      {quotaOpen ? (
        <QuotaDrawModal open onOpenChange={setQuotaOpen} />
      ) : null}

      <TimelineDrawer
        open={Boolean(timelineLoan)}
        onOpenChange={(open) => {
          if (!open) setTimelineLoan(null);
        }}
        title={
          timelineLoan ? `Timeline — ${timelineLoan.ref}` : "Loan Timeline"
        }
        subtitle={timelineLoan?.customerName}
        events={timelineLoan ? timelineLoan.timeline : []}
      />
    </div>
  );
}
