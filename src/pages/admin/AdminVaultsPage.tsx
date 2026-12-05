import { useEffect, useMemo, useState } from "react";
import Decimal from "decimal.js";
import { CheckCircle2, Lock, ShieldAlert, Truck } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  ConfirmDialog,
  CurrencyChip,
  EmptyState,
  ErrorState,
  MoneyDisplay,
  PageHeader,
  PinPrompt,
  SectionCard,
  TimeframeFilter,
  type TimeframeValue,
} from "@/components/sarafi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BRANCH_IDS, BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { createMoney } from "@/lib/money";
import type { BranchPair } from "@/mock/hq-treasury";
import {
  useBusinessDayStore,
  type BusinessDayRecord,
} from "@/stores/businessDayStore";
import {
  computeUsablePhysicalCash,
  useCashStore,
} from "@/stores/cashStore";
import { useHqFinanceStore } from "@/stores/hqFinanceStore";
import { useHqRoleStore } from "@/stores/hqRoleStore";

const FARAQ_CLASSIFICATIONS = [
  "Unresolved Operational Shortage Expense",
  "Staff Receivable",
  "Over-Count Surplus Adjustment",
  "Counting / Clerical Error Confirmed",
] as const;

export function AdminVaultsPage() {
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
  const hqRole = useHqRoleStore((s) => s.role);
  const hqActor = `${hqRole} (HQ)`;

  const [timeframe, setTimeframe] = useState<TimeframeValue>({ preset: "All Records" });
  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") === "settlement" ? "settlement" : "vaults",
  );
  const [noteConditionFilter, setNoteConditionFilter] = useState<
    "All" | "Normal" | "Damaged"
  >("All");

  const positions = useCashStore((s) => s.positions);
  const loanPayables = useCashStore((s) => s.loanPayables);
  const confirmCitToBank = useCashStore((s) => s.confirmCitToBank);

  const currentDays = useBusinessDayStore((s) => s.currentDayByBranch);
  const historyDays = useBusinessDayStore((s) => s.historyByBranch);
  const classifyFaraqHq = useBusinessDayStore((s) => s.classifyFaraqHq);
  const resolveDayHq = useBusinessDayStore((s) => s.resolveDayHq);

  const interLocationPositions = useHqFinanceStore(
    (s) => s.interLocationPositions,
  );
  const settlementTranches = useHqFinanceStore((s) => s.settlementTranches);
  const damagedPolicies = useHqFinanceStore((s) => s.damagedPolicies);
  const recordSettlementTranche = useHqFinanceStore(
    (s) => s.recordSettlementTranche,
  );
  const recordDamagedPolicy = useHqFinanceStore((s) => s.recordDamagedPolicy);

  const activeBranches = useMemo(
    () =>
      locationFilter === "All Locations"
        ? BRANCH_IDS
        : BRANCH_IDS.filter((b) => b === locationFilter),
    [locationFilter],
  );

  // Modal states
  const [citApproveTarget, setCitApproveTarget] = useState<{
    branchId: BranchId;
    currency: CurrencyCode;
    citId: string;
    ref: string;
    amountStr: string;
  } | null>(null);
  const [citBankId, setCitBankId] = useState("");
  const [citPinOpen, setCitPinOpen] = useState(false);

  const [faraqTarget, setFaraqTarget] = useState<{
    branchId: BranchId;
    dayId: string;
    itemId: string;
    currency: CurrencyCode;
    location: string;
    diffStr: string;
    kind: "Faraq" | "Opening Variance";
  } | null>(null);
  const [faraqClass, setFaraqClass] = useState<string>(FARAQ_CLASSIFICATIONS[0]);
  const [faraqReason, setFaraqReason] = useState("");
  const [faraqPinOpen, setFaraqPinOpen] = useState(false);

  const [lockDayTarget, setLockDayTarget] = useState<BusinessDayRecord | null>(
    null,
  );
  const [lockConfirmOpen, setLockConfirmOpen] = useState(false);
  const [lockPinOpen, setLockPinOpen] = useState(false);

  const [settleOpen, setSettleOpen] = useState(
    searchParams.get("quick") === "settle",
  );
  useEffect(() => {
    if (searchParams.get("tab") === "settlement") setActiveTab("settlement");
    if (searchParams.get("quick") === "settle") setSettleOpen(true);
  }, [searchParams]);
  const [settlePair, setSettlePair] = useState<BranchPair>("UAE-Pakistan");
  const [settleCcy, setSettleCcy] = useState<CurrencyCode>("AED");
  const [settleAmt, setSettleAmt] = useState("");
  const [settleMethod, setSettleMethod] = useState<
    "Internal Bank Wire" | "Physical Treasury CIT"
  >("Internal Bank Wire");
  const [settleBankRef, setSettleBankRef] = useState("");
  const [settlePinOpen, setSettlePinOpen] = useState(false);

  const [dmgOpen, setDmgOpen] = useState(false);
  const [dmgBranch, setDmgBranch] = useState<BranchId>("UAE");
  const [dmgCcy, setDmgCcy] = useState<CurrencyCode>("AED");
  const [dmgFace, setDmgFace] = useState("2000");
  const [dmgCarry, setDmgCarry] = useState("1960");
  const [dmgMode, setDmgMode] = useState<
    | "Bank Redemption"
    | "Retail Pack Blending (Disclose)"
    | "Retail Pack Blending (Blend without retail disclosure)"
  >("Retail Pack Blending (Disclose)");
  const [dmgNotes, setDmgNotes] = useState("");
  const [dmgPinOpen, setDmgPinOpen] = useState(false);

  // Derived rows for Vaults, Banks & CIT
  const branchCurrencyRows = useMemo(() => {
    if (isEmptyMode) return [];
    const rows: Array<{
      branchId: BranchId;
      currency: CurrencyCode;
      usablePhysicalCash: string;
      usableBankBalance: string;
      source1: string;
      source2: string;
      source3: string;
      reconciled: boolean;
    }> = [];
    for (const bId of activeBranches) {
      for (const ccy of CURRENCY_CODES) {
        const st = positions[bId][ccy];
        const cash = computeUsablePhysicalCash(st);
        let bankSum = new Decimal(0);
        let bS1 = new Decimal(0);
        let bS2 = new Decimal(0);
        let bS3 = new Decimal(0);
        for (const ba of st.bankAccounts) {
          bankSum = bankSum.add(ba.usableBankBalance.amount);
          bS1 = bS1.add(ba.allocation.source1.amount);
          bS2 = bS2.add(ba.allocation.source2.amount);
          bS3 = bS3.add(ba.allocation.source3.amount);
        }
        const s1 = new Decimal(st.allocation.source1.amount).add(bS1);
        const s2 = new Decimal(st.allocation.source2.amount).add(bS2);
        const s3 = new Decimal(st.allocation.source3.amount).add(bS3);
        const totalAvail = new Decimal(cash.amount).add(bankSum);
        const totalAlloc = s1.add(s2).add(s3);
        const reconciled = totalAlloc.sub(totalAvail).abs().lte(0.05);
        rows.push({
          branchId: bId,
          currency: ccy,
          usablePhysicalCash: cash.amount,
          usableBankBalance: bankSum.toFixed(2),
          source1: s1.toFixed(2),
          source2: s2.toFixed(2),
          source3: s3.toFixed(2),
          reconciled,
        });
      }
    }
    return rows;
  }, [isEmptyMode, activeBranches, positions]);

  const openCitRows = useMemo(() => {
    if (isEmptyMode) return [];
    const out: Array<{
      branchId: BranchId;
      currency: CurrencyCode;
      citId: string;
      ref: string;
      amount: string;
      status: string;
      destinationLabel: string;
    }> = [];
    for (const bId of activeBranches) {
      for (const ccy of CURRENCY_CODES) {
        for (const c of positions[bId][ccy].cit) {
          out.push({
            branchId: bId,
            currency: ccy,
            citId: c.id,
            ref: c.ref,
            amount: c.amount.amount,
            status: c.status,
            destinationLabel: `${bId} Bank Deposit`,
          });
        }
      }
    }
    return out;
  }, [isEmptyMode, activeBranches, positions]);

  const damagedRows = useMemo(() => {
    if (isEmptyMode) return [];
    const rows: Array<{
      branchId: BranchId;
      currency: CurrencyCode;
      condition: "Normal" | "Damaged";
      location: string;
      amount: string;
      note: string;
    }> = [];
    for (const bId of activeBranches) {
      for (const ccy of CURRENCY_CODES) {
        const st = positions[bId][ccy];
        for (const d of st.drawers) {
          rows.push({
            branchId: bId,
            currency: ccy,
            condition: "Normal",
            location: d.tellerName,
            amount: d.amount.amount,
            note: "Usable counter drawer notes",
          });
        }
        for (const dmg of st.damagedBucket) {
          rows.push({
            branchId: bId,
            currency: ccy,
            condition: "Damaged",
            location: "Restricted / Damaged Bucket",
            amount: dmg.amount.amount,
            note: `${dmg.notes} (${dmg.noteCondition})`,
          });
        }
      }
    }
    return rows.filter(
      (r) =>
        noteConditionFilter === "All" || r.condition === noteConditionFilter,
    );
  }, [isEmptyMode, activeBranches, positions, noteConditionFilter]);

  const allDays = useMemo(() => {
    if (isEmptyMode) return [];
    const out: BusinessDayRecord[] = [];
    for (const bId of activeBranches) {
      const cur = currentDays[bId];
      if (cur) out.push(cur);
      for (const h of historyDays[bId] ?? []) {
        if (!out.some((x) => x.id === h.id)) out.push(h);
      }
    }
    return out;
  }, [isEmptyMode, activeBranches, currentDays, historyDays]);

  const faraqItems = useMemo(() => {
    const items: Array<{
      branchId: BranchId;
      dayId: string;
      openingDate: string;
      itemId: string;
      kind: "Faraq" | "Opening Variance";
      currency: CurrencyCode;
      location: string;
      diffStr: string;
      status: "Pending HQ Investigation" | "Resolved";
      classification?: string;
    }> = [];
    for (const d of allDays) {
      for (const f of d.faraqEntries) {
        items.push({
          branchId: d.branch,
          dayId: d.id,
          openingDate: d.openingDate,
          itemId: f.id,
          kind: "Faraq",
          currency: f.currency,
          location: f.location,
          diffStr: `${f.direction} ${f.diff.amount}`,
          status: f.status,
          classification: f.classification,
        });
      }
      for (const v of d.openingVariances) {
        items.push({
          branchId: d.branch,
          dayId: d.id,
          openingDate: d.openingDate,
          itemId: v.id,
          kind: "Opening Variance",
          currency: v.currency,
          location: v.location,
          diffStr: v.diff.amount,
          status: v.status,
          classification: v.classification,
        });
      }
    }
    return items;
  }, [allDays]);

  if (isErrorMode) {
    return (
      <div className="space-y-6" data-testid="hq-vaults-page">
        <PageHeader
          title="HQ-09 · Cash, Vaults, Banks & Inter-Location Settlement"
          description="Global physical cash, bank balances, Source 1/2/3 logical allocations, Faraq, and inter-location clearing."
        />
        <ErrorState
          title="Unable to load HQ Vaults & Settlement console"
          description="Simulated network error (?error=1)."
          onRetry={() => window.location.assign("/admin/vaults")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="hq-vaults-page">
      <PageHeader
        title="HQ-09 · Cash, Vaults, Banks & Inter-Location Settlement"
        description="Physical cash vs usable bank balances, Source 1/2/3 reconciliation (HQ exclusive), Faraq, and per-pair inter-location clearing."
        actions={
          <TimeframeFilter value={timeframe} onChange={setTimeframe} />
        }
      />

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="flex flex-wrap h-auto gap-1 justify-start">
            <TabsTrigger value="vaults">Vaults, Banks &amp; CIT</TabsTrigger>
            <TabsTrigger value="damaged">Damaged &amp; Counterfeit</TabsTrigger>
            <TabsTrigger value="faraq">Daily Closing &amp; Faraq</TabsTrigger>
            <TabsTrigger value="settlement">
              Inter-Location Settlement
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: Vaults, Banks & CIT */}
          <TabsContent value="vaults" className="space-y-4 pt-3">
            <SectionCard
              title="1. Physical Cash, Usable Bank Balance & Source 1/2/3 Reconciliation (HQ Exclusive)"
              description="AED, PKR, and SAR are never combined. Cash and bank balances remain separate."
            >
              {branchCurrencyRows.length === 0 ? (
                <EmptyState
                  title="No cash or bank positions"
                  description="No branch liquidity records match the current filter."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="py-2 pr-3">Branch</th>
                        <th className="py-2 pr-3">Ccy</th>
                        <th className="py-2 pr-3 text-right">
                          Usable Physical Cash
                        </th>
                        <th className="py-2 pr-3 text-right">
                          Usable Bank Balance
                        </th>
                        <th className="py-2 pr-3 text-right">
                          Source 1 (Owned)
                        </th>
                        <th className="py-2 pr-3 text-right">
                          Source 2 (Customer)
                        </th>
                        <th className="py-2 pr-3 text-right">
                          Source 3 (LoanPayable)
                        </th>
                        <th className="py-2">1:1 Recon</th>
                      </tr>
                    </thead>
                    <tbody>
                      {branchCurrencyRows.map((r) => (
                        <tr
                          key={`${r.branchId}-${r.currency}`}
                          className="border-b last:border-0"
                        >
                          <td className="py-2 pr-3 font-medium">
                            {BRANCH_REGISTRY[r.branchId].label}
                          </td>
                          <td className="py-2 pr-3">
                            <CurrencyChip currency={r.currency} />
                          </td>
                          <td className="py-2 pr-3 text-right">
                            <MoneyDisplay
                              value={createMoney(
                                r.usablePhysicalCash,
                                r.currency,
                              )}
                              alignRight
                            />
                          </td>
                          <td className="py-2 pr-3 text-right">
                            <MoneyDisplay
                              value={createMoney(
                                r.usableBankBalance,
                                r.currency,
                              )}
                              alignRight
                            />
                          </td>
                          <td className="py-2 pr-3 text-right font-mono">
                            {r.source1}
                          </td>
                          <td className="py-2 pr-3 text-right font-mono">
                            {r.source2}
                          </td>
                          <td className="py-2 pr-3 text-right font-mono">
                            {r.source3}
                          </td>
                          <td className="py-2">
                            <Badge
                              variant={r.reconciled ? "secondary" : "destructive"}
                            >
                              {r.reconciled ? "Reconciled 1:1" : "Check"}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="2. Source 3 LoanPayable Liquidity"
              description="Borrowed funds tracked separately from Source 1 WAC and Source 2 customer custody."
            >
              {isEmptyMode || loanPayables.length === 0 ? (
                <EmptyState
                  title="No LoanPayable facilities"
                  description="Source 3 borrowings appear here."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {loanPayables.map((lp) => (
                    <div
                      key={lp.id}
                      className="flex items-center justify-between rounded border border-border px-3 py-2"
                    >
                      <div>
                        <span className="font-mono font-medium">{lp.ref}</span>
                        <span className="ml-2 text-muted-foreground">
                          {lp.branch} · {lp.lender}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <MoneyDisplay value={lp.outstandingAmount} />
                        <Badge variant="outline">{lp.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="3. Vault-to-Bank & Cash-in-Transit (CIT) Approvals"
              description="Approve and confirm in-transit branch bank deposits or CIT transfers."
            >
              {openCitRows.length === 0 ? (
                <EmptyState
                  title="No CIT items"
                  description="In-transit cash movements appear here."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {openCitRows.map((c) => (
                    <div
                      key={c.citId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <Truck className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="font-mono font-medium">{c.ref}</span>
                        <span>
                          {c.branchId} → {c.destinationLabel}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MoneyDisplay
                          value={createMoney(c.amount, c.currency)}
                        />
                        <Badge variant="outline">{c.status}</Badge>
                        {c.status === "In Transit" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            onClick={() => {
                              const banks =
                                positions[c.branchId][c.currency].bankAccounts;
                              setCitBankId(banks[0]?.id ?? "");
                              setCitApproveTarget({
                                branchId: c.branchId,
                                currency: c.currency,
                                citId: c.citId,
                                ref: c.ref,
                                amountStr: c.amount,
                              });
                            }}
                          >
                            Approve Vault-to-Bank / CIT
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </TabsContent>

          {/* TAB 2: Damaged & Counterfeit */}
          <TabsContent value="damaged" className="space-y-4 pt-3">
            <SectionCard
              title="1. Note Condition Filter"
              description="Filter physical note buckets by Normal vs Damaged condition."
              actions={
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setDmgOpen(true)}
                  data-testid="hq-damaged-policy-btn"
                >
                  Damaged-Note Retail Pack Policy
                </Button>
              }
            >
              <div className="flex items-center gap-2">
                {(["All", "Normal", "Damaged"] as const).map((cond) => (
                  <Button
                    key={cond}
                    type="button"
                    size="sm"
                    variant={
                      noteConditionFilter === cond ? "default" : "outline"
                    }
                    onClick={() => setNoteConditionFilter(cond)}
                  >
                    {cond}
                  </Button>
                ))}
              </div>
            </SectionCard>

            <SectionCard
              title="2. Branch Note Condition & Restricted Buckets"
              description="Admin/HQ always preserves the exact Normal vs Damaged audit record."
            >
              {damagedRows.length === 0 ? (
                <EmptyState
                  title="No matching note buckets"
                  description="Adjust Note Condition filter."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {damagedRows.map((r, i) => (
                    <div
                      key={`${r.branchId}-${r.currency}-${r.location}-${i}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            r.condition === "Damaged" ? "destructive" : "secondary"
                          }
                        >
                          {r.condition}
                        </Badge>
                        <span className="font-medium">
                          {r.branchId} · {r.location}
                        </span>
                        <span className="text-muted-foreground">{r.note}</span>
                      </div>
                      <MoneyDisplay value={createMoney(r.amount, r.currency)} />
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="3. Damaged-Note Retail Pack & Redemption Policy Log"
              description="Case 32: HQ-authorized retail 100-note pack blending or bank redemption."
            >
              {isEmptyMode || damagedPolicies.length === 0 ? (
                <EmptyState
                  title="No policy adjustments"
                  description="Damaged-note retail pack adjustments appear here."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {damagedPolicies.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2"
                    >
                      <div>
                        <span className="font-mono font-medium">{p.ref}</span>
                        <span className="ml-2 font-medium">
                          {p.branch} · {p.policyMode}
                        </span>
                        <p className="text-muted-foreground">{p.notes}</p>
                      </div>
                      <div className="text-right">
                        <MoneyDisplay value={p.faceAmount} />
                        <p className="text-[11px] text-muted-foreground">
                          Carrying: {p.carryingAmount.currency}{" "}
                          {p.carryingAmount.amount}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </TabsContent>

          {/* TAB 3: Daily Closing & Faraq */}
          <TabsContent value="faraq" className="space-y-4 pt-3">
            <SectionCard
              title="1. Closing & Variance Overview"
              description="Investigate Faraq variances and lock reviewed days for next-day opening."
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <Card>
                  <CardContent className="p-3">
                    <p className="text-muted-foreground">
                      Pending Faraq / Variances
                    </p>
                    <p className="text-xl font-bold mt-1">
                      {
                        faraqItems.filter(
                          (f) => f.status === "Pending HQ Investigation",
                        ).length
                      }
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3">
                    <p className="text-muted-foreground">
                      Awaiting HQ Day Lock
                    </p>
                    <p className="text-xl font-bold mt-1">
                      {
                        allDays.filter(
                          (d) => d.status === "Closed — awaiting HQ review",
                        ).length
                      }
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3">
                    <p className="text-muted-foreground">Locked Days</p>
                    <p className="text-xl font-bold mt-1">
                      {allDays.filter((d) => d.lockedByHq).length}
                    </p>
                  </CardContent>
                </Card>
              </div>
            </SectionCard>

            <SectionCard
              title="2. Faraq & Opening Variances (Investigate & Classify)"
              description="Resolving changes status from Pending HQ Investigation without silently altering physical cash."
            >
              {faraqItems.length === 0 ? (
                <EmptyState
                  title="No Faraq or opening variances"
                  description="All branch closings balanced cleanly."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {faraqItems.map((item) => (
                    <div
                      key={`${item.dayId}-${item.itemId}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2"
                    >
                      <div>
                        <span className="font-medium">
                          {item.branchId} · {item.openingDate} · {item.kind}
                        </span>
                        <span className="ml-2 text-muted-foreground">
                          {item.location} ({item.currency} {item.diffStr})
                        </span>
                        {item.classification ? (
                          <p className="text-[11px] text-emerald-700">
                            Classified: {item.classification}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            item.status === "Pending HQ Investigation"
                              ? "destructive"
                              : "secondary"
                          }
                        >
                          {item.status}
                        </Badge>
                        {item.status === "Pending HQ Investigation" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            onClick={() => {
                              setFaraqReason("");
                              setFaraqClass(FARAQ_CLASSIFICATIONS[0]);
                              setFaraqTarget({
                                branchId: item.branchId,
                                dayId: item.dayId,
                                itemId: item.itemId,
                                currency: item.currency,
                                location: item.location,
                                diffStr: item.diffStr,
                                kind: item.kind,
                              });
                            }}
                          >
                            Investigate &amp; Classify
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="3. Business Days & Lock Day / Rollover"
              description="Approve Closed — awaiting HQ review days to lock them and unblock next Day-Start opening."
            >
              {allDays.length === 0 ? (
                <EmptyState
                  title="No business day records"
                  description="Branch day records appear here."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {allDays.map((d) => (
                    <div
                      key={d.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2"
                    >
                      <div>
                        <span className="font-mono font-medium">{d.id}</span>
                        <span className="ml-2 font-medium">
                          {d.branch} · {d.openingDate}
                        </span>
                        <span className="ml-2 text-muted-foreground">
                          Opened by {d.openedBy}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{d.status}</Badge>
                        {d.lockedByHq ? (
                          <Badge variant="secondary" className="gap-1">
                            <Lock className="h-3 w-3" />
                            Locked · Next Open Unblocked
                          </Badge>
                        ) : null}
                        {d.status === "Closed — awaiting HQ review" ? (
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 px-2 text-xs gap-1"
                            onClick={() => {
                              setLockDayTarget(d);
                              setLockConfirmOpen(true);
                            }}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Lock Day &amp; Rollover
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </TabsContent>

          {/* TAB 4: Inter-Location Settlement */}
          <TabsContent value="settlement" className="space-y-4 pt-3">
            <SectionCard
              title="1. Inter-Location Clearing Positions (Per Pair & Per Currency)"
              description="UAE-Pakistan, UAE-KSA, and KSA-Pakistan clearing positions are never netted across currencies."
              actions={
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setSettleAmt("");
                    setSettleBankRef("");
                    setSettleOpen(true);
                  }}
                  data-testid="hq-record-settlement-btn"
                >
                  Record Settlement Tranche
                </Button>
              }
            >
              {isEmptyMode || interLocationPositions.length === 0 ? (
                <EmptyState
                  title="No clearing positions"
                  description="Inter-location clearing positions appear here."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {interLocationPositions.map((p) => (
                    <Card key={p.id} data-testid={`ils-pos-${p.pair}-${p.currency}`}>
                      <CardContent className="p-4 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold">{p.pair}</span>
                          <CurrencyChip currency={p.currency} />
                        </div>
                        <p className="text-lg font-bold">
                          <MoneyDisplay value={p.outstandingAmount} />
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {p.fromBranch} owes {p.toBranch} · {p.basisNote}
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="2. Cross-Currency Netting Guardrail"
              description="Each branch pair settles strictly in the clearing currency (AED, PKR, or SAR)."
            >
              <p className="text-xs text-muted-foreground">
                Single-business internal clearing: settlements reduce pair-specific clearing balances without creating cross-currency netting or artificial FX profit.
              </p>
            </SectionCard>

            <SectionCard
              title="3. Settlement Tranches Audit Log"
              description="Audited inter-location settlement tranches initiated at HQ."
            >
              {isEmptyMode || settlementTranches.length === 0 ? (
                <EmptyState
                  title="No settlement tranches"
                  description="Recorded settlement tranches appear here."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {settlementTranches.map((tr) => (
                    <div
                      key={tr.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2"
                    >
                      <div>
                        <span className="font-mono font-medium">{tr.ref}</span>
                        <span className="ml-2 font-medium">
                          {tr.pair} · {tr.method}
                        </span>
                        {tr.bankRef ? (
                          <span className="ml-2 text-muted-foreground">
                            Ref: {tr.bankRef}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <MoneyDisplay value={tr.amount} />
                        <Badge variant="outline">{tr.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </TabsContent>
        </Tabs>
      )}

      {/* Modal 1: Approve Vault-to-Bank / CIT */}
      <Dialog
        open={Boolean(citApproveTarget) && !citPinOpen}
        onOpenChange={(o) => !o && setCitApproveTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve Vault-to-Bank / CIT</DialogTitle>
            <DialogDescription>
              {citApproveTarget
                ? `Confirm ${citApproveTarget.ref} (${citApproveTarget.currency} ${citApproveTarget.amountStr}) at ${citApproveTarget.branchId}.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {citApproveTarget ? (
            <div className="space-y-3 py-2">
              <Label htmlFor="hq-cit-bank">Receiving Branch Bank Account</Label>
              <Select value={citBankId} onValueChange={setCitBankId}>
                <SelectTrigger id="hq-cit-bank">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {positions[citApproveTarget.branchId][
                    citApproveTarget.currency
                  ].bankAccounts.map((ba) => (
                    <SelectItem key={ba.id} value={ba.id}>
                      {ba.accountName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCitApproveTarget(null)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={() => setCitPinOpen(true)}>
              Proceed to HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={citPinOpen}
        onOpenChange={setCitPinOpen}
        variant="HQ PIN"
        title="HQ PIN — Approve Vault-to-Bank / CIT"
        reason={
          citApproveTarget
            ? `Approve ${citApproveTarget.ref} (${citApproveTarget.currency} ${citApproveTarget.amountStr}).`
            : ""
        }
        onVerified={() => {
          if (!citApproveTarget) return;
          const res = confirmCitToBank({
            branchId: citApproveTarget.branchId,
            currency: citApproveTarget.currency,
            citId: citApproveTarget.citId,
            bankAccountId: citBankId,
            staff: hqActor,
          });
          if (res.ok) {
            toast.success(`${citApproveTarget.ref} confirmed to branch bank`);
          } else {
            toast.error(res.error);
          }
          setCitApproveTarget(null);
        }}
      />

      {/* Modal 2: Investigate & Classify Faraq */}
      <Dialog
        open={Boolean(faraqTarget) && !faraqPinOpen}
        onOpenChange={(o) => !o && setFaraqTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-600" />
              Investigate &amp; Classify Faraq
            </DialogTitle>
            <DialogDescription>
              {faraqTarget
                ? `${faraqTarget.branchId} · ${faraqTarget.location} (${faraqTarget.currency} ${faraqTarget.diffStr})`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="hq-faraq-class">HQ Classification</Label>
              <Select value={faraqClass} onValueChange={setFaraqClass}>
                <SelectTrigger id="hq-faraq-class">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FARAQ_CLASSIFICATIONS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="hq-faraq-reason">Investigation Reason</Label>
              <Input
                id="hq-faraq-reason"
                value={faraqReason}
                onChange={(e) => setFaraqReason(e.target.value)}
                placeholder="Document audit finding..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setFaraqTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!faraqReason.trim()}
              onClick={() => setFaraqPinOpen(true)}
            >
              Proceed to HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={faraqPinOpen}
        onOpenChange={setFaraqPinOpen}
        variant="HQ PIN"
        title="HQ PIN — Classify Faraq"
        reason={
          faraqTarget
            ? `Classify ${faraqTarget.branchId} ${faraqTarget.kind} as ${faraqClass}`
            : ""
        }
        onVerified={() => {
          if (!faraqTarget) return;
          classifyFaraqHq(
            faraqTarget.branchId,
            faraqTarget.dayId,
            faraqTarget.itemId,
            faraqClass,
            faraqReason,
            hqActor,
          );
          toast.success(`Faraq classified as ${faraqClass}`);
          setFaraqTarget(null);
          setFaraqReason("");
        }}
      />

      {/* Confirmation: Lock Day & Rollover */}
      <ConfirmDialog
        open={lockConfirmOpen}
        onOpenChange={setLockConfirmOpen}
        title="Lock Day & Rollover"
        description={
          lockDayTarget
            ? `Approve ${lockDayTarget.branch} day ${lockDayTarget.openingDate} (${lockDayTarget.id}), lock it against further edits, and unblock the next Day-Start opening?`
            : ""
        }
        confirmLabel="Proceed to HQ PIN"
        onConfirm={() => {
          setLockConfirmOpen(false);
          setLockPinOpen(true);
        }}
      />

      <PinPrompt
        open={lockPinOpen}
        onOpenChange={setLockPinOpen}
        variant="HQ PIN"
        title="HQ PIN — Lock Day & Rollover"
        reason={
          lockDayTarget
            ? `Approve and lock ${lockDayTarget.id} (${lockDayTarget.branch}).`
            : ""
        }
        onVerified={() => {
          if (!lockDayTarget) return;
          resolveDayHq(lockDayTarget.branch, lockDayTarget.id, true, hqActor);
          toast.success(
            `${lockDayTarget.id} locked. ${lockDayTarget.branch} can now open the next day.`,
          );
          setLockDayTarget(null);
        }}
      />

      {/* Modal 3: Record Settlement Tranche */}
      <Dialog
        open={settleOpen && !settlePinOpen}
        onOpenChange={(o) => !o && setSettleOpen(false)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Inter-Location Settlement Tranche</DialogTitle>
            <DialogDescription>
              Settled per branch pair and per currency. No cross-currency netting.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="hq-settle-pair">Branch Pair</Label>
                <Select
                  value={settlePair}
                  onValueChange={(v) => {
                    const p = v as BranchPair;
                    setSettlePair(p);
                    setSettleCcy(
                      p === "UAE-Pakistan"
                        ? "AED"
                        : p === "UAE-KSA"
                          ? "SAR"
                          : "PKR",
                    );
                  }}
                >
                  <SelectTrigger id="hq-settle-pair">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UAE-Pakistan">UAE-Pakistan</SelectItem>
                    <SelectItem value="UAE-KSA">UAE-KSA</SelectItem>
                    <SelectItem value="KSA-Pakistan">KSA-Pakistan</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hq-settle-ccy">Currency</Label>
                <Select
                  value={settleCcy}
                  onValueChange={(v) => setSettleCcy(v as CurrencyCode)}
                >
                  <SelectTrigger id="hq-settle-ccy">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCY_CODES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="hq-settle-amt">Tranche Amount</Label>
              <Input
                id="hq-settle-amt"
                type="number"
                value={settleAmt}
                onChange={(e) => setSettleAmt(e.target.value)}
                placeholder="e.g. 10000"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="hq-settle-method">Method</Label>
                <Select
                  value={settleMethod}
                  onValueChange={(v) =>
                    setSettleMethod(
                      v as "Internal Bank Wire" | "Physical Treasury CIT",
                    )
                  }
                >
                  <SelectTrigger id="hq-settle-method">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Internal Bank Wire">
                      Internal Bank Wire
                    </SelectItem>
                    <SelectItem value="Physical Treasury CIT">
                      Physical Treasury CIT
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hq-settle-ref">Bank / CIT Ref (optional)</Label>
                <Input
                  id="hq-settle-ref"
                  value={settleBankRef}
                  onChange={(e) => setSettleBankRef(e.target.value)}
                  placeholder="e.g. ENBD-9912"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSettleOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!settleAmt || Number(settleAmt) <= 0}
              onClick={() => setSettlePinOpen(true)}
            >
              Proceed to HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={settlePinOpen}
        onOpenChange={setSettlePinOpen}
        variant="HQ PIN"
        title="HQ PIN — Record Settlement Tranche"
        reason={`Record ${settlePair} settlement tranche of ${settleCcy} ${settleAmt}.`}
        onVerified={() => {
          const [fromB, toB] =
            settlePair === "UAE-Pakistan"
              ? (["UAE", "Pakistan"] as const)
              : settlePair === "UAE-KSA"
                ? (["UAE", "KSA"] as const)
                : (["KSA", "Pakistan"] as const);
          const res = recordSettlementTranche({
            pair: settlePair,
            fromBranch: fromB,
            toBranch: toB,
            currency: settleCcy,
            amountStr: settleAmt,
            method: settleMethod,
            bankRef: settleBankRef,
            actor: hqActor,
          });
          if (res.ok && res.tranche) {
            toast.success(`Settlement tranche ${res.tranche.ref} recorded`);
            setSettleOpen(false);
          } else {
            toast.error(res.error ?? "Unable to record settlement tranche");
          }
        }}
      />

      {/* Modal 4: Damaged-Note Retail Pack Adjustment / Disclosure Policy */}
      <Dialog
        open={dmgOpen && !dmgPinOpen}
        onOpenChange={(o) => !o && setDmgOpen(false)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Damaged-Note Retail Pack Adjustment / Disclosure Policy
            </DialogTitle>
            <DialogDescription>
              Read-only policy: HQ always preserves Normal vs Damaged audit records (Case 32).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <div className="rounded border border-border bg-muted/30 p-3 space-y-1">
              <p className="font-semibold">Fixed Policy Guardrails</p>
              <p className="text-muted-foreground">
                100-note retail pack blending or bank redemption requires Main Admin / HQ PIN. Customer-facing disclosure follows HQ policy while internal ledger retains Damaged origin tag.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Branch</Label>
                <Select
                  value={dmgBranch}
                  onValueChange={(v) => setDmgBranch(v as BranchId)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BRANCH_IDS.map((b) => (
                      <SelectItem key={b} value={b}>
                        {b}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Currency</Label>
                <Select
                  value={dmgCcy}
                  onValueChange={(v) => setDmgCcy(v as CurrencyCode)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCY_CODES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Face Amount</Label>
                <Input
                  type="number"
                  value={dmgFace}
                  onChange={(e) => setDmgFace(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Carrying Value</Label>
                <Input
                  type="number"
                  value={dmgCarry}
                  onChange={(e) => setDmgCarry(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Retail / Redemption Policy Mode</Label>
              <Select
                value={dmgMode}
                onValueChange={(v) =>
                  setDmgMode(v as typeof dmgMode)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Bank Redemption">Bank Redemption</SelectItem>
                  <SelectItem value="Retail Pack Blending (Disclose)">
                    Retail Pack Blending (Disclose)
                  </SelectItem>
                  <SelectItem value="Retail Pack Blending (Blend without retail disclosure)">
                    Retail Pack Blending (Blend without retail disclosure)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Policy / Adjustment Notes</Label>
              <Input
                value={dmgNotes}
                onChange={(e) => setDmgNotes(e.target.value)}
                placeholder="Reason / pack batch note..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDmgOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!dmgNotes.trim()}
              onClick={() => setDmgPinOpen(true)}
            >
              Proceed to HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={dmgPinOpen}
        onOpenChange={setDmgPinOpen}
        variant="HQ PIN"
        title="HQ PIN — Damaged-Note Policy"
        reason={`Record ${dmgMode} for ${dmgBranch} (${dmgCcy} ${dmgFace}).`}
        onVerified={() => {
          const rec = recordDamagedPolicy({
            branch: dmgBranch,
            currency: dmgCcy,
            faceAmountStr: dmgFace,
            carryingAmountStr: dmgCarry,
            policyMode: dmgMode,
            notes: dmgNotes,
            actor: hqActor,
          });
          toast.success(`Damaged-note policy ${rec.ref} recorded`);
          setDmgOpen(false);
          setDmgNotes("");
        }}
      />
    </div>
  );
}
