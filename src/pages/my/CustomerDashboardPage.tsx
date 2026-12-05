import { useEffect, useMemo, useState } from "react";
import Decimal from "decimal.js";
import { ArrowRight, Bell, Check, Flag, Info } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import {
  CurrencyChip,
  EmptyState,
  ErrorState,
  MoneyDisplay,
  PageHeader,
  SectionCard,
  StatusPill,
} from "@/components/sarafi";
import { ReportFlagModal } from "@/components/sarafi/ReportFlagModal";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CURRENCY_CODES } from "@/config/currencies";
import { useCashStore } from "@/stores/cashStore";
import { useCommitmentsStore } from "@/stores/commitmentsStore";
import {
  findCustomerGloballyById,
  useCustomerAuthStore,
} from "@/stores/customerAuthStore";
import { useCustomerNotificationsStore } from "@/stores/customerNotificationsStore";
import { useCustomersStore } from "@/stores/customersStore";
import { useHawalaStore } from "@/stores/hawalaStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useLoansStore } from "@/stores/loansStore";

export function CustomerDashboardPage() {
  const [searchParams] = useSearchParams();
  const isEmptyParam = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";

  const currentCustomerId = useCustomerAuthStore((s) => s.currentCustomerId);
  useCustomersStore((s) => s.customersByBranch);
  const customer = findCustomerGloballyById(currentCustomerId);

  const notificationsByCustomer = useCustomerNotificationsStore(
    (s) => s.notificationsByCustomer,
  );
  const markRead = useCustomerNotificationsStore((s) => s.markRead);

  const loansByBranch = useLoansStore((s) => s.loansByBranch);
  const loanPayables = useCashStore((s) => s.loanPayables);
  const hawalas = useHawalaStore((s) => s.hawalas);
  const commitments = useCommitmentsStore((s) => s.commitments);
  const transactionsByBranch = useLedgerStore((s) => s.transactionsByBranch);

  const [loading, setLoading] = useState(true);
  const [flagRef, setFlagRef] = useState<string | null>(null);

  useEffect(() => {
    if (isEmptyParam || isErrorParam) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 380);
    return () => clearTimeout(t);
  }, [isEmptyParam, isErrorParam, currentCustomerId]);

  const unreadNotifications = useMemo(() => {
    if (!customer || isEmptyParam) return [];
    return (notificationsByCustomer[customer.id] ?? []).filter((n) => n.unread);
  }, [customer, notificationsByCustomer, isEmptyParam]);

  const activeLoans = useMemo(() => {
    if (!customer || isEmptyParam) return [];
    const storeLoans = (loansByBranch[customer.branchId] ?? [])
      .filter(
        (l) =>
          l.customerId === customer.id &&
          new Decimal(l.remainingPrincipal.amount).gt(0),
      )
      .map((l) => ({
        id: l.id,
        loanRef: l.ref,
        currency: l.currency,
        originalPrincipal: l.originalPrincipal,
        remainingPrincipal: l.remainingPrincipal,
        originalDueDate: l.originalDueDate,
        revisedDueDate: l.revisedDueDate,
        status: l.statusOverride ?? "Active",
      }));
    const seen = new Set(storeLoans.map((l) => l.loanRef));
    const seeded = customer.loans
      .filter((l) => !seen.has(l.loanRef) && new Decimal(l.remainingPrincipal.amount).gt(0))
      .map((l) => ({
        id: l.id,
        loanRef: l.loanRef,
        currency: l.currency,
        originalPrincipal: l.originalPrincipal,
        remainingPrincipal: l.remainingPrincipal,
        originalDueDate: l.originalDueDate,
        revisedDueDate: l.revisedDueDate,
        status: l.status,
      }));
    return [...storeLoans, ...seeded];
  }, [customer, loansByBranch, isEmptyParam]);

  const businessBorrowings = useMemo(() => {
    if (!customer || isEmptyParam) return [];
    return loanPayables.filter(
      (lp) =>
        lp.lender.toLowerCase() === customer.fullName.toLowerCase() &&
        new Decimal(lp.outstandingAmount.amount).gt(0),
    );
  }, [customer, loanPayables, isEmptyParam]);

  const activeHawalas = useMemo(() => {
    if (!customer || isEmptyParam) return [];
    return hawalas.filter(
      (h) =>
        h.senderCustomerId === customer.id &&
        h.status !== "Paid" &&
        h.status !== "Cancelled" &&
        h.status !== "Cancelled & Refunded",
    );
  }, [customer, hawalas, isEmptyParam]);

  const activeCommitments = useMemo(() => {
    if (!customer || isEmptyParam) return [];
    return commitments.filter(
      (c) =>
        c.customerId === customer.id &&
        c.status !== "Fully Delivered" &&
        c.status !== "Cancelled & Refunded",
    );
  }, [customer, commitments, isEmptyParam]);

  const recentActivity = useMemo(() => {
    if (!customer || isEmptyParam) return [];
    return (transactionsByBranch[customer.branchId] ?? [])
      .filter(
        (t) =>
          t.customerId === customer.id ||
          t.receiverCustomerId === customer.id ||
          t.creditedCustomerId === customer.id ||
          t.debitedCustomerId === customer.id,
      )
      .slice(0, 10);
  }, [customer, transactionsByBranch, isEmptyParam]);

  if (!customer) return null;

  if (isErrorParam) {
    return (
      <ErrorState
        title="Unable to load your MySarafi overview"
        description="Simulated error state (?error=1)."
        onRetry={() => window.location.assign("/my/dashboard")}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${customer.fullName}`}
        description="CP-01 · Overview Dashboard & Notification Center (Read-only self-service portal)"
        actions={
          <Button asChild size="sm" variant="outline" className="gap-1.5">
            <Link to="/my/statements">
              View Statement
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        }
      />

      {loading ? (
        <div className="space-y-4" aria-label="Loading overview">
          <Skeleton className="h-24 w-full" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
          <Skeleton className="h-40 w-full" />
        </div>
      ) : (
        <>
          {/* Section 1: Welcome, Dynamic Pricing Notice & Notification Center */}
          <SectionCard
            title="1. Dynamic Pricing Notice & Notification Center"
            description="Notifications are informational only and never block or alter branch transactions."
          >
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-lg border border-sky-200 bg-sky-50/70 p-3 text-xs text-sky-950">
                <Info className="h-4 w-4 shrink-0 text-sky-700 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    Unconverted Native Holding vs. Immediate Conversion Deposit
                  </p>
                  <p className="mt-0.5 text-sky-900">
                    Native Katha holdings remain in their deposited currency
                    until you agree to a spot conversion at the branch counter.
                    Immediate Conversion Deposits convert at the agreed
                    deposit-day rate.
                  </p>
                </div>
              </div>

              {unreadNotifications.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                  <Bell className="h-4 w-4" />
                  <span>No unread notifications.</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {unreadNotifications.map((n) => (
                    <div
                      key={n.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-foreground">
                            {n.title}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {n.timeLabel}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {n.detail}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs gap-1"
                          onClick={() => setFlagRef(n.recordId)}
                        >
                          <Flag className="h-3 w-3" />
                          Report / Flag Issue
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="h-7 px-2 text-xs gap-1"
                          onClick={() => markRead(customer.id, n.id)}
                        >
                          <Check className="h-3 w-3" />
                          Mark Notification Read
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </SectionCard>

          {/* Section 2: Three Separate Pocket Cards (AED, PKR, SAR) */}
          <SectionCard
            title="2. My Katha Pockets (AED, PKR, SAR)"
            description="Balances are held strictly per currency and are never combined or netted across currencies."
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {CURRENCY_CODES.map((ccy) => {
                const pocket = isEmptyParam
                  ? {
                      available: { amount: "0.00", currency: ccy },
                      reserved: { amount: "0.00", currency: ccy },
                    }
                  : customer.pockets[ccy];
                const isZero =
                  new Decimal(pocket.available.amount).eq(0) &&
                  new Decimal(pocket.reserved.amount).eq(0);
                const hasCredit = customer.creditQuota?.some(
                  (q) => q.currency === ccy,
                );
                const isRestricted =
                  customer.statuses.includes("Frozen") ||
                  customer.statuses.includes("Defaulted") ||
                  new Decimal(pocket.reserved.amount).gt(0);

                return (
                  <div
                    key={ccy}
                    data-testid={`pocket-card-${ccy}`}
                    className="rounded-lg border border-border bg-card p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <CurrencyChip currency={ccy} />
                      <div className="flex flex-wrap items-center gap-1">
                        {hasCredit ? (
                          <StatusPill label="Credit" variant="info" />
                        ) : null}
                        {customer.statuses.includes("Overdue Alert") ? (
                          <StatusPill label="Overdraft" variant="warning" />
                        ) : null}
                        {isRestricted ? (
                          <StatusPill label="Restricted" variant="warning" />
                        ) : null}
                      </div>
                    </div>

                    {isZero ? (
                      <p className="text-xs text-muted-foreground py-2">
                        Zero balance
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Available</span>
                          <MoneyDisplay value={pocket.available} />
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Reserved</span>
                          <MoneyDisplay value={pocket.reserved} />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </SectionCard>

          {/* Section 3: Loans / Advances Due, Credit Quota & Business Borrowing */}
          <SectionCard
            title="3. Loans / Advances Due, Credit Quota & Business Borrowing"
            description="Interest-free principal balances and approved credit facilities."
          >
            <div className="space-y-5">
              {/* Active Loans */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Loans / Advances Due
                </h3>
                {activeLoans.length === 0 ? (
                  <EmptyState
                    title="No active loans"
                    description="You have no outstanding loan receivables."
                  />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {activeLoans.map((loan) => (
                      <div
                        key={loan.id}
                        className="rounded-lg border border-border p-3 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold">
                            {loan.loanRef}
                          </span>
                          <StatusPill preset={loan.status as "Active"} />
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">
                            Original Principal ({loan.currency})
                          </span>
                          <MoneyDisplay value={loan.originalPrincipal} />
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">
                            Remaining Principal
                          </span>
                          <MoneyDisplay value={loan.remainingPrincipal} />
                        </div>
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span>Due Date: {loan.originalDueDate}</span>
                          {loan.revisedDueDate ? (
                            <span>Extended: {loan.revisedDueDate}</span>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Credit Quota (only if customer has an approved facility) */}
              {!isEmptyParam &&
              customer.creditQuota &&
              customer.creditQuota.length > 0 ? (
                <div data-testid="credit-quota-block">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                    Credit Quota Summary
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {customer.creditQuota.map((q) => (
                      <div
                        key={q.currency}
                        className="rounded-lg border border-border p-3 text-xs space-y-1"
                      >
                        <CurrencyChip currency={q.currency} />
                        <div className="flex justify-between pt-1">
                          <span className="text-muted-foreground">
                            Approved Limit
                          </span>
                          <MoneyDisplay value={q.approved} />
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Used</span>
                          <MoneyDisplay value={q.used} />
                        </div>
                        <div className="flex justify-between font-medium">
                          <span className="text-muted-foreground">
                            Available
                          </span>
                          <MoneyDisplay value={q.available} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Business Borrowing Repayment Due (only if this customer is a lender) */}
              {businessBorrowings.length > 0 ? (
                <div data-testid="business-borrowing-block">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                    Business Borrowing Repayment Due
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {businessBorrowings.map((lp) => (
                      <div
                        key={lp.id}
                        className="rounded-lg border border-teal-200 bg-teal-50/40 p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold">
                            {lp.ref}
                          </span>
                          <StatusPill preset={lp.status as "Active"} />
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">
                            Remaining Repayment Due
                          </span>
                          <MoneyDisplay value={lp.outstandingAmount} />
                        </div>
                        <p className="text-muted-foreground">
                          Due Date: {lp.dueDate}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </SectionCard>

          {/* Section 4: Active Remittances, Future Commitments & Recent Activity */}
          <SectionCard
            title="4. Active Remittances, Future Commitments & Recent Activity"
            description="Live summary of your in-transit transfers, commitments, and latest 10 account entries."
            actions={
              <Button asChild size="sm" variant="outline">
                <Link to="/my/statements">View Statement -&gt;</Link>
              </Button>
            }
          >
            <div className="space-y-5">
              {/* Active Transfers & Commitments */}
              {activeHawalas.length === 0 && activeCommitments.length === 0 ? (
                <EmptyState
                  title="No active transfers"
                  description="You have no in-transit remittances or open currency commitments."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {activeHawalas.map((h) => (
                    <div
                      key={h.id}
                      className="rounded-lg border border-border p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold">{h.ref}</span>
                        <StatusPill preset={h.status as "Ready Now"} />
                      </div>
                      <p className="text-foreground">
                        To: {h.beneficiary.name} ({h.receivingBranch})
                      </p>
                      <div className="flex justify-between text-muted-foreground">
                        <span>Payout Amount</span>
                        <MoneyDisplay value={h.payoutAmount} />
                      </div>
                    </div>
                  ))}

                  {activeCommitments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border border-border p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold">{c.ref}</span>
                        <StatusPill preset={c.status} />
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          Requested Currency
                        </span>
                        <MoneyDisplay value={c.requestedAmount} />
                      </div>
                      {c.status === "Provisional Quote" ||
                      c.status === "Customer Request" ? (
                        <p className="text-amber-700 font-medium">
                          Provisional — not a locked rate ({c.provisionalRate})
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}

              {/* 10 Latest Activity Lines */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Recent Activity (Latest 10)
                </h3>
                {recentActivity.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No recent activity recorded.
                  </p>
                ) : (
                  <div className="divide-y divide-border rounded-lg border border-border">
                    {recentActivity.map((txn) => (
                      <div
                        key={txn.id}
                        className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-foreground">
                            {txn.type}{" "}
                            <span className="font-mono text-muted-foreground">
                              ({txn.ref})
                            </span>
                          </p>
                          <p className="text-muted-foreground truncate">
                            {txn.createdAtLabel} · {txn.narration}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <MoneyDisplay value={txn.primaryAmount} />
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs gap-1"
                            onClick={() => setFlagRef(txn.ref)}
                          >
                            <Flag className="h-3 w-3" />
                            Report / Flag Issue
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </SectionCard>
        </>
      )}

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
