import { useEffect, useMemo, useState } from "react";
import Decimal from "decimal.js";
import { BookOpen, CheckCircle2 } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import {
  CurrencyChip,
  EmptyState,
  ErrorState,
  MoneyDisplay,
  PageHeader,
  SectionCard,
  TimeframeFilter,
  type TimeframeValue,
} from "@/components/sarafi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { BRANCH_IDS } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { createMoney } from "@/lib/money";
import { useCashStore, computeUsablePhysicalCash } from "@/stores/cashStore";
import { useCustomersStore } from "@/stores/customersStore";
import { useHqFinanceStore } from "@/stores/hqFinanceStore";
import { useHqRoleStore } from "@/stores/hqRoleStore";
import {
  deriveGeneralJournalFromLedgers,
  UNMAPPED_JOURNAL_EVENTS,
  type GeneralJournalEntry,
} from "@/stores/journalStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useLoansStore } from "@/stores/loansStore";

export function AdminGlPage() {
  const [searchParams] = useSearchParams();
  const isEmptyMode = searchParams.get("empty") === "1";
  const isErrorMode = searchParams.get("error") === "1";

  const [loading, setLoading] = useState(!(isEmptyMode || isErrorMode));
  useEffect(() => {
    if (isEmptyMode || isErrorMode) {
      setLoading(false);
      return;
    }
    const t = setTimeout(() => setLoading(false), 380);
    return () => clearTimeout(t);
  }, [isEmptyMode, isErrorMode]);

  const locationFilter = useHqRoleStore((s) => s.locationFilter);
  const [timeframe, setTimeframe] = useState<TimeframeValue>({
    preset: "All Records",
  });

  const customersByBranch = useCustomersStore((s) => s.customersByBranch);
  const loansByBranch = useLoansStore((s) => s.loansByBranch);
  const positions = useCashStore((s) => s.positions);
  const source1Pools = useHqFinanceStore((s) => s.source1Pools);
  const transactionsByBranch = useLedgerStore((s) => s.transactionsByBranch);

  const [drillEntry, setDrillEntry] = useState<GeneralJournalEntry | null>(
    null,
  );

  // Section 1: Three-Layer Balance Reconciliation per currency
  const reconciliationLayers = useMemo(() => {
    if (isEmptyMode) return [];
    const activeBranches =
      locationFilter === "All Locations"
        ? BRANCH_IDS
        : BRANCH_IDS.filter((b) => b === locationFilter);

    return CURRENCY_CODES.map((ccy: CurrencyCode) => {
      let customerLiabilities = new Decimal(0);
      for (const b of activeBranches) {
        for (const c of customersByBranch[b] ?? []) {
          customerLiabilities = customerLiabilities
            .add(c.pockets[ccy].available.amount)
            .add(c.pockets[ccy].reserved.amount);
        }
      }

      let loansReceivable = new Decimal(0);
      for (const b of activeBranches) {
        for (const l of loansByBranch[b] ?? []) {
          if (
            l.currency === ccy &&
            new Decimal(l.remainingPrincipal.amount).gt(0)
          ) {
            loansReceivable = loansReceivable.add(l.remainingPrincipal.amount);
          }
        }
      }

      let opCashAndBank = new Decimal(0);
      let allocTotal = new Decimal(0);
      for (const b of activeBranches) {
        const st = positions[b][ccy];
        opCashAndBank = opCashAndBank.add(computeUsablePhysicalCash(st).amount);
        allocTotal = allocTotal
          .add(st.allocation.source1.amount)
          .add(st.allocation.source2.amount)
          .add(st.allocation.source3.amount);
        for (const ba of st.bankAccounts) {
          opCashAndBank = opCashAndBank.add(ba.usableBankBalance.amount);
          allocTotal = allocTotal
            .add(ba.allocation.source1.amount)
            .add(ba.allocation.source2.amount)
            .add(ba.allocation.source3.amount);
        }
      }

      const centralPool = new Decimal(source1Pools[ccy].quantity.amount);
      const layer1Net = customerLiabilities.sub(loansReceivable);
      const diff = opCashAndBank.sub(allocTotal);

      return {
        currency: ccy,
        layer1CustomerAndLoans: layer1Net.toFixed(2),
        customerLiabilities: customerLiabilities.toFixed(2),
        loansReceivable: loansReceivable.toFixed(2),
        layer2OpCashBank: opCashAndBank.toFixed(2),
        layer3CentralInventory: centralPool.toFixed(2),
        diff: diff.toFixed(2),
        reconciled: diff.abs().lte(0.05),
      };
    });
  }, [
    isEmptyMode,
    locationFilter,
    customersByBranch,
    loansByBranch,
    positions,
    source1Pools,
  ]);

  // Section 2: Double-entry GeneralJournal
  const journalEntries = useMemo(() => {
    if (isEmptyMode) return [];
    const all = deriveGeneralJournalFromLedgers(transactionsByBranch);
    return locationFilter === "All Locations"
      ? all
      : all.filter((e) => e.branch === locationFilter);
  }, [isEmptyMode, transactionsByBranch, locationFilter]);

  const drillTxn = useMemo(() => {
    if (!drillEntry) return null;
    return (
      transactionsByBranch[drillEntry.branch]?.find(
        (t) => t.id === drillEntry.sourceTxnId,
      ) ?? null
    );
  }, [drillEntry, transactionsByBranch]);

  if (isErrorMode) {
    return (
      <div className="space-y-6" data-testid="hq-gl-page">
        <PageHeader
          title="HQ-14 · Central General Accounting (GL)"
          description="Three-layer balance reconciliation and double-entry GeneralJournal register."
        />
        <ErrorState
          title="Unable to load Central General Accounting (GL)"
          description="Simulated network error (?error=1)."
          onRetry={() => window.location.assign("/admin/gl")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="hq-gl-page">
      <PageHeader
        title="HQ-14 · Central General Accounting (GL)"
        description="Three-Layer Balance Reconciliation (Customer Subledger & Loans · Operational Cash/Bank · Central Inventory/Partners/P&L) and balanced double-entry GeneralJournal."
        actions={<TimeframeFilter value={timeframe} onChange={setTimeframe} />}
      />

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Section 1: Three-Layer Balance Reconciliation */}
          <SectionCard
            title="1. Three-Layer Balance Reconciliation (Per Currency)"
            description="AED, PKR, and SAR reconciled independently with zero cross-currency math."
          >
            {reconciliationLayers.length === 0 ? (
              <EmptyState
                title="No reconciliation data"
                description="Layer balances appear here."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {reconciliationLayers.map((l) => (
                  <Card key={l.currency} data-testid={`hq14-recon-${l.currency}`}>
                    <CardContent className="p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <CurrencyChip currency={l.currency} />
                        <Badge
                          variant={l.reconciled ? "secondary" : "outline"}
                          className="gap-1"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {l.reconciled
                            ? "Reconciled"
                            : `Diff: ${l.currency} ${l.diff}`}
                        </Badge>
                      </div>
                      <div className="space-y-1 border-t pt-2">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">
                            L1: Customer Subledger &amp; Loans
                          </span>
                          <MoneyDisplay
                            value={createMoney(
                              l.layer1CustomerAndLoans,
                              l.currency,
                            )}
                          />
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">
                            L2: Operational Cash/Bank
                          </span>
                          <MoneyDisplay
                            value={createMoney(l.layer2OpCashBank, l.currency)}
                          />
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">
                            L3: Central Inventory/Partners/P&amp;L
                          </span>
                          <MoneyDisplay
                            value={createMoney(
                              l.layer3CentralInventory,
                              l.currency,
                            )}
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </SectionCard>

          {/* Section 2: GeneralJournal Double-Entry Table */}
          <SectionCard
            title="2. Double-Entry GeneralJournal Register"
            description="Every entry balances (Debits = Credits) within its own currency. Reversals post negated lines referencing the original entry."
          >
            <p className="text-xs text-muted-foreground mb-3">
              Not yet posted to the journal: {UNMAPPED_JOURNAL_EVENTS.join(", ")}.
            </p>
            {journalEntries.length === 0 ? (
              <EmptyState
                title="No GeneralJournal entries"
                description="Posted cash deposits, withdrawals, hawala payouts, loans, expenses, and wire fees appear here."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2 pr-3">Entry ID</th>
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 pr-3">Source Ref</th>
                      <th className="py-2 pr-3">Account</th>
                      <th className="py-2 pr-3 text-right">Debit</th>
                      <th className="py-2 pr-3 text-right">Credit</th>
                      <th className="py-2 pr-3">Ccy</th>
                      <th className="py-2 text-right">Drill-Down</th>
                    </tr>
                  </thead>
                  <tbody>
                    {journalEntries.slice(0, 40).map((entry) =>
                      entry.lines.map((line, idx) => (
                        <tr
                          key={`${entry.entryId}-${idx}`}
                          data-testid={`hq14-gj-${entry.sourceRef}-${idx}`}
                          className="border-b last:border-0"
                        >
                          <td className="py-1.5 pr-3 font-mono font-medium">
                            {idx === 0 ? (
                              <span>
                                {entry.entryId}
                                {entry.reversesEntryId ? (
                                  <span className="block text-[10px] text-red-700">
                                    Reverses {entry.reversesEntryId}
                                  </span>
                                ) : null}
                              </span>
                            ) : (
                              ""
                            )}
                          </td>
                          <td className="py-1.5 pr-3 text-muted-foreground">
                            {idx === 0 ? entry.date : ""}
                          </td>
                          <td className="py-1.5 pr-3 font-mono">
                            {idx === 0 ? entry.sourceRef : ""}
                          </td>
                          <td className="py-1.5 pr-3">{line.account}</td>
                          <td className="py-1.5 pr-3 text-right font-mono">
                            {line.debit}
                          </td>
                          <td className="py-1.5 pr-3 text-right font-mono">
                            {line.credit}
                          </td>
                          <td className="py-1.5 pr-3">{line.currency}</td>
                          <td className="py-1.5 text-right">
                            {idx === 0 ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-6 px-2 text-xs gap-1"
                                onClick={() => setDrillEntry(entry)}
                              >
                                <BookOpen className="h-3 w-3" />
                                Source
                              </Button>
                            ) : null}
                          </td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* Drawer: Journal Entry Source Drill-Down */}
      <Sheet
        open={Boolean(drillEntry)}
        onOpenChange={(o) => !o && setDrillEntry(null)}
      >
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          {drillEntry ? (
            <>
              <SheetHeader>
                <SheetTitle className="font-mono">
                  {drillEntry.entryId} · {drillEntry.sourceRef}
                </SheetTitle>
                <SheetDescription>
                  {drillEntry.branch} · {drillEntry.eventType} · Balanced:{" "}
                  {drillEntry.balanced ? "Yes" : "No"}
                </SheetDescription>
              </SheetHeader>
              <div className="mt-4 space-y-4 text-xs">
                <div className="rounded border border-border p-3 space-y-1">
                  <p className="font-semibold">Journal Lines</p>
                  {drillEntry.lines.map((l, i) => (
                    <div key={i} className="flex justify-between">
                      <span>{l.account}</span>
                      <span className="font-mono">
                        Dr {l.debit} / Cr {l.credit} {l.currency}
                      </span>
                    </div>
                  ))}
                </div>
                {drillTxn ? (
                  <div className="space-y-2">
                    <p className="font-semibold">
                      Originating Transaction &amp; Timeline
                    </p>
                    <p className="text-muted-foreground">
                      {drillTxn.narration} · By {drillTxn.createdBy}
                    </p>
                    {drillTxn.timeline.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded border border-border px-3 py-2 space-y-0.5"
                      >
                        <div className="flex justify-between">
                          <span className="font-medium">{ev.title}</span>
                          <span className="text-[11px] text-muted-foreground">
                            {ev.timestamp}
                          </span>
                        </div>
                        <p className="text-muted-foreground">{ev.detail}</p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
