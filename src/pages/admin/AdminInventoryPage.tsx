import { useEffect, useMemo, useState } from "react";
import Decimal from "decimal.js";
import { Calculator, Layers, TrendingUp } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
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
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import type { Source2ExposureRecord } from "@/mock/hq-treasury";
import { useHqFinanceStore } from "@/stores/hqFinanceStore";
import { useHqRoleStore } from "@/stores/hqRoleStore";

export function AdminInventoryPage() {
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

  const hqRole = useHqRoleStore((s) => s.role);
  const hqActor = `${hqRole} (HQ)`;
  const [timeframe, setTimeframe] = useState<TimeframeValue>({ preset: "All Records" });
  const [activeTab, setActiveTab] = useState("acquisitions");

  const source1Pools = useHqFinanceStore((s) => s.source1Pools);
  const acquisitions = useHqFinanceStore((s) => s.acquisitions);
  const source2Exposures = useHqFinanceStore((s) => s.source2Exposures);
  const valuations = useHqFinanceStore((s) => s.valuations);
  const recordCurrencyAcquisition = useHqFinanceStore(
    (s) => s.recordCurrencyAcquisition,
  );
  const settleSource2Replenishment = useHqFinanceStore(
    (s) => s.settleSource2Replenishment,
  );
  const postPeriodEndValuation = useHqFinanceStore(
    (s) => s.postPeriodEndValuation,
  );

  // Acquisition modal
  const [acqOpen, setAcqOpen] = useState(searchParams.get("quick") === "acq");
  useEffect(() => {
    if (searchParams.get("quick") === "acq") setAcqOpen(true);
  }, [searchParams]);
  const [acqCcy, setAcqCcy] = useState<CurrencyCode>("PKR");
  const [acqAmt, setAcqAmt] = useState("");
  const [acqCost, setAcqCost] = useState("");
  const [acqSupplier, setAcqSupplier] = useState("");
  const [acqPinOpen, setAcqPinOpen] = useState(false);

  const previewWac = useMemo(() => {
    try {
      const pool = source1Pools[acqCcy];
      const q = new Decimal(acqAmt || "0");
      const c = new Decimal(acqCost || "0");
      if (q.lte(0) || c.lte(0)) return null;
      const newQ = new Decimal(pool.quantity.amount).add(q);
      const newC = new Decimal(pool.totalCostBasis.amount).add(c);
      return pool.wacFormulaMode === "qty_over_cost"
        ? newQ.div(newC).toFixed(4)
        : newC.div(newQ).toFixed(4);
    } catch {
      return null;
    }
  }, [source1Pools, acqCcy, acqAmt, acqCost]);

  // Source 2 replenishment modal
  const [s2Target, setS2Target] = useState<Source2ExposureRecord | null>(null);
  const [s2Cost, setS2Cost] = useState("");
  const [s2PinOpen, setS2PinOpen] = useState(false);

  // Period-end valuation modal (HQ Finance PIN)
  const [valOpen, setValOpen] = useState(false);
  const [valCcy, setValCcy] = useState<CurrencyCode>("PKR");
  const [valRate, setValRate] = useState("77.20");
  const [valPinOpen, setValPinOpen] = useState(false);

  if (isErrorMode) {
    return (
      <div className="space-y-6" data-testid="hq-inventory-page">
        <PageHeader
          title="HQ-10 · Treasury, Currency Inventory (WAC) & Funding Exposure"
          description="HQ Exclusive · Source 1 Moving WAC, Source 2 replenishment exposure, and period-end unrealized valuation."
        />
        <ErrorState
          title="Unable to load HQ Treasury & WAC Inventory"
          description="Simulated network error (?error=1)."
          onRetry={() => window.location.assign("/admin/inventory")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="hq-inventory-page">
      <PageHeader
        title="HQ-10 · Treasury, Currency Inventory (WAC) & Funding Exposure"
        description="HQ Exclusive · Source 1 Moving WAC pools (AED, PKR, SAR tracked separately), Source 2 replenishment exposure, and separate Unrealized Valuation."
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
            <TabsTrigger value="acquisitions">
              Currency Acquisitions (Source 1 WAC)
            </TabsTrigger>
            <TabsTrigger value="source2">
              Customer-Funded Liquidity &amp; Replenishment (Source 2)
            </TabsTrigger>
            <TabsTrigger value="valuation">Period-End Valuation</TabsTrigger>
          </TabsList>

          {/* TAB 1: Source 1 Moving WAC */}
          <TabsContent value="acquisitions" className="space-y-4 pt-3">
            <SectionCard
              title="1. Source 1 Business-Owned Currency Pools & Moving WAC"
              description="Moving Weighted Average Cost applies strictly to Source 1 owned stock. AED, PKR, and SAR are tracked independently."
              actions={
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setAcqAmt("");
                    setAcqCost("");
                    setAcqSupplier("");
                    setAcqOpen(true);
                  }}
                  data-testid="hq-record-acq-btn"
                >
                  Record Currency Acquisition
                </Button>
              }
            >
              {isEmptyMode ? (
                <EmptyState
                  title="No Source 1 inventory pools"
                  description="Currency inventory pools appear here."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {CURRENCY_CODES.map((ccy) => {
                    const pool = source1Pools[ccy];
                    return (
                      <Card key={ccy} data-testid={`wac-pool-${ccy}`}>
                        <CardContent className="p-4 space-y-2">
                          <div className="flex items-center justify-between">
                            <CurrencyChip currency={ccy} />
                            <Badge variant="secondary">Source 1 Only</Badge>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">
                              Owned Pool Quantity
                            </p>
                            <p className="text-lg font-bold">
                              <MoneyDisplay value={pool.quantity} />
                            </p>
                          </div>
                          <div className="flex justify-between text-xs border-t pt-2">
                            <span className="text-muted-foreground">
                              Moving WAC ({pool.wacUnitLabel})
                            </span>
                            <span
                              className="font-mono font-bold text-primary"
                              data-testid={`wac-value-${ccy}`}
                            >
                              {pool.movingWac}
                            </span>
                          </div>
                          <div className="flex justify-between text-[11px] text-muted-foreground">
                            <span>Cost Basis</span>
                            <span className="font-mono">
                              {pool.totalCostBasis.currency}{" "}
                              {pool.totalCostBasis.amount}
                            </span>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="2. Moving WAC Formula Reference (Case 23)"
              description="New Moving WAC = (Prev Pool + Acquired) / (Prev Cost + Paid Cost) for PKR/AED; (Prev Cost + Paid Cost) / (Prev Pool + Acquired) for PKR per AED/SAR."
            >
              <p className="text-xs text-muted-foreground flex items-center gap-2">
                <Calculator className="h-4 w-4 text-primary shrink-0" />
                Source 3 (LoanPayable) and Source 2 (Customer Native Holdings) never enter Source 1 Moving WAC (OD-11).
              </p>
            </SectionCard>

            <SectionCard
              title="3. CurrencyCostLayer Acquisitions Log"
              description="Wholesale currency acquisitions updating Source 1 Moving WAC."
            >
              {isEmptyMode || acquisitions.length === 0 ? (
                <EmptyState
                  title="No acquisitions recorded"
                  description="Currency acquisitions appear here."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {acquisitions.map((a) => (
                    <div
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2"
                    >
                      <div>
                        <span className="font-mono font-medium">{a.ref}</span>
                        <span className="ml-2 font-medium">{a.supplier}</span>
                        <span className="ml-2 text-muted-foreground">
                          Paid {a.paidAmount.currency} {a.paidAmount.amount} (@{" "}
                          {a.executionRate})
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <MoneyDisplay value={a.acquiredAmount} />
                        <Badge variant="outline">
                          WAC: {a.resultingWac}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </TabsContent>

          {/* TAB 2: Source 2 Replenishment Exposure */}
          <TabsContent value="source2" className="space-y-4 pt-3">
            <SectionCard
              title="1. Source 2 Exposure Summary (Separate from Source 3 LoanPayable)"
              description="Economic result stays Provisional until actual replenishment cost is settled. Margin currencies: Proposed default, OD-11 open."
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <Card>
                  <CardContent className="p-3">
                    <p className="text-muted-foreground">Provisional Items</p>
                    <p className="text-xl font-bold mt-1">
                      {isEmptyMode
                        ? 0
                        : source2Exposures.filter(
                            (e) => e.status === "Provisional",
                          ).length}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3">
                    <p className="text-muted-foreground">
                      Realized / Favorable
                    </p>
                    <p className="text-xl font-bold mt-1 text-emerald-700">
                      {isEmptyMode
                        ? 0
                        : source2Exposures.filter(
                            (e) => e.status === "Realized",
                          ).length}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3">
                    <p className="text-muted-foreground">Adverse Outcomes</p>
                    <p className="text-xl font-bold mt-1 text-red-700">
                      {isEmptyMode
                        ? 0
                        : source2Exposures.filter((e) => e.status === "Adverse")
                            .length}
                    </p>
                  </CardContent>
                </Card>
              </div>
            </SectionCard>

            <SectionCard
              title="2. Pair Margin Currency Basis"
              description="AED/PKR in PKR, SAR/PKR in PKR, AED/SAR in SAR (Proposed default, OD-11 open)."
            >
              <p className="text-xs text-muted-foreground flex items-center gap-2">
                <Layers className="h-4 w-4 text-primary shrink-0" />
                Customer-held native funds utilized for liquidity keep customer liability intact and never enter Source 1 WAC at zero cost.
              </p>
            </SectionCard>

            <SectionCard
              title="3. CustomerFundUtilization & Replenishment Exposure"
              description="Settle open Source 2 replenishment exposures to transition Provisional -> Realized or Adverse."
            >
              {isEmptyMode || source2Exposures.length === 0 ? (
                <EmptyState
                  title="No Source 2 exposures"
                  description="Customer-funded utilization exposures appear here."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {source2Exposures.map((ex) => (
                    <div
                      key={ex.id}
                      data-testid={`s2-row-${ex.ref}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2"
                    >
                      <div>
                        <span className="font-mono font-medium">{ex.ref}</span>
                        <span className="ml-2 font-medium">{ex.pair}</span>
                        <span className="ml-2 text-muted-foreground">
                          Utilized: {ex.utilizedAmount.currency}{" "}
                          {ex.utilizedAmount.amount} · Consideration:{" "}
                          {ex.replenishmentConsideration.currency}{" "}
                          {ex.replenishmentConsideration.amount}
                        </span>
                        {ex.economicOutcome ? (
                          <span className="ml-2 font-semibold">
                            · Outcome: {ex.economicOutcome.currency}{" "}
                            {ex.economicOutcome.amount}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            ex.status === "Provisional"
                              ? "outline"
                              : ex.status === "Realized"
                                ? "secondary"
                                : "destructive"
                          }
                        >
                          {ex.status}
                        </Badge>
                        {ex.status === "Provisional" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            onClick={() => {
                              setS2Cost("");
                              setS2Target(ex);
                            }}
                          >
                            Settle Replenishment
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </TabsContent>

          {/* TAB 3: Period-End Valuation */}
          <TabsContent value="valuation" className="space-y-4 pt-3">
            <SectionCard
              title="1. Period-End Revaluation & OD-11 Policy"
              description="Case 25: Unrealized FX Gain/Loss is posted per currency/pair and never mixed with Realized Margin."
              actions={
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setValOpen(true)}
                  data-testid="hq-post-valuation-btn"
                >
                  Post Period-End Valuation Adjustment
                </Button>
              }
            >
              <p className="text-xs text-muted-foreground flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary shrink-0" />
                Proposed default, OD-11 open · Requires <strong>HQ Finance</strong> role &amp; <strong>HQ Finance PIN</strong> (1234).
              </p>
            </SectionCard>

            <SectionCard
              title="2. Active Carrying WAC Basis"
              description="Valuation applies strictly to Source 1 business-owned stock per currency."
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {CURRENCY_CODES.map((ccy) => (
                  <div
                    key={ccy}
                    className="rounded border border-border p-3 flex items-center justify-between"
                  >
                    <span className="font-medium">{ccy} Pool</span>
                    <span className="font-mono">
                      WAC {source1Pools[ccy].movingWac}
                    </span>
                  </div>
                ))}
              </div>
            </SectionCard>

            <SectionCard
              title="3. UnrealizedValuationAdjustment Register"
              description="Separate unrealized valuation entries per currency — never combined across currencies."
            >
              {isEmptyMode || valuations.length === 0 ? (
                <EmptyState
                  title="No valuation adjustments"
                  description="Period-end unrealized valuation adjustments appear here."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {valuations.map((v) => (
                    <div
                      key={v.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2"
                    >
                      <div>
                        <span className="font-mono font-medium">{v.ref}</span>
                        <span className="ml-2 font-medium">
                          {v.currency} ({v.pairLabel})
                        </span>
                        <span className="ml-2 text-muted-foreground">
                          WAC {v.carryingWac} → Closing {v.closingRate} ·{" "}
                          {v.od11Note}
                        </span>
                      </div>
                      <MoneyDisplay value={v.unrealizedAdjustment} />
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </TabsContent>
        </Tabs>
      )}

      {/* Modal 1: Record Currency Acquisition (HQ PIN) */}
      <Dialog
        open={acqOpen && !acqPinOpen}
        onOpenChange={(o) => !o && setAcqOpen(false)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Currency Acquisition (Source 1)</DialogTitle>
            <DialogDescription>
              Updates Source 1 CurrencyCostLayer &amp; Moving WAC using the documented formula (Case 23).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <div className="space-y-1">
              <Label htmlFor="hq-acq-ccy">Acquired Currency</Label>
              <Select
                value={acqCcy}
                onValueChange={(v) => setAcqCcy(v as CurrencyCode)}
              >
                <SelectTrigger id="hq-acq-ccy">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCY_CODES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c} (Cost in {source1Pools[c].costCurrency})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="hq-acq-amt">Acquired Amount ({acqCcy})</Label>
                <Input
                  id="hq-acq-amt"
                  type="number"
                  value={acqAmt}
                  onChange={(e) => setAcqAmt(e.target.value)}
                  placeholder="e.g. 10000000"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="hq-acq-cost">
                  Paid Cost ({source1Pools[acqCcy].costCurrency})
                </Label>
                <Input
                  id="hq-acq-cost"
                  type="number"
                  value={acqCost}
                  onChange={(e) => setAcqCost(e.target.value)}
                  placeholder="e.g. 130718.95"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="hq-acq-sup">Supplier / Counterparty</Label>
              <Input
                id="hq-acq-sup"
                value={acqSupplier}
                onChange={(e) => setAcqSupplier(e.target.value)}
                placeholder="e.g. Gulf Treasury Desk"
              />
            </div>
            {previewWac ? (
              <div className="rounded border border-teal-200 bg-teal-50/50 p-2.5 flex justify-between">
                <span>Preview New Moving WAC:</span>
                <span className="font-mono font-bold" data-testid="preview-wac">
                  {previewWac}
                </span>
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAcqOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!previewWac}
              onClick={() => setAcqPinOpen(true)}
            >
              Proceed to HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={acqPinOpen}
        onOpenChange={setAcqPinOpen}
        variant="HQ PIN"
        title="HQ PIN — Record Currency Acquisition"
        reason={`Acquire ${acqCcy} ${acqAmt} for ${source1Pools[acqCcy].costCurrency} ${acqCost}. New Moving WAC: ${previewWac ?? "—"}.`}
        onVerified={() => {
          const rec = recordCurrencyAcquisition({
            currency: acqCcy,
            acquiredAmountStr: acqAmt,
            paidAmountStr: acqCost,
            supplier: acqSupplier,
            actor: hqActor,
          });
          toast.success(`${rec.ref} posted — Moving WAC ${rec.resultingWac}`);
          setAcqOpen(false);
        }}
      />

      {/* Modal 2: Settle Source 2 Replenishment (HQ PIN) */}
      <Dialog
        open={Boolean(s2Target) && !s2PinOpen}
        onOpenChange={(o) => !o && setS2Target(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Settle Source 2 Replenishment</DialogTitle>
            <DialogDescription>
              {s2Target
                ? `${s2Target.ref} (${s2Target.pair}) · Consideration: ${s2Target.replenishmentConsideration.currency} ${s2Target.replenishmentConsideration.amount}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {s2Target ? (
            <div className="space-y-3 py-2">
              <Label htmlFor="hq-s2-cost">
                Actual Replenishment Cost ({s2Target.marginCurrency})
              </Label>
              <Input
                id="hq-s2-cost"
                type="number"
                value={s2Cost}
                onChange={(e) => setS2Cost(e.target.value)}
                placeholder="e.g. 38000"
              />
            </div>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setS2Target(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!s2Cost || Number(s2Cost) <= 0}
              onClick={() => setS2PinOpen(true)}
            >
              Proceed to HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={s2PinOpen}
        onOpenChange={setS2PinOpen}
        variant="HQ PIN"
        title="HQ PIN — Settle Source 2 Replenishment"
        reason={
          s2Target
            ? `Settle ${s2Target.ref} at cost ${s2Target.marginCurrency} ${s2Cost}.`
            : ""
        }
        onVerified={() => {
          if (!s2Target) return;
          const res = settleSource2Replenishment({
            exposureId: s2Target.id,
            replenishmentCostStr: s2Cost,
            actor: hqActor,
          });
          if (res) {
            toast.success(`${res.ref} settled (${res.status})`);
          }
          setS2Target(null);
        }}
      />

      {/* Modal 3: Post Period-End Valuation Adjustment (HQ Finance PIN!) */}
      <Dialog
        open={valOpen && !valPinOpen}
        onOpenChange={(o) => !o && setValOpen(false)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Post Period-End Valuation Adjustment</DialogTitle>
            <DialogDescription>
              Posts UnrealizedValuationAdjustment per currency (Proposed default, OD-11 open). Requires HQ Finance PIN.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label htmlFor="hq-val-ccy">Source 1 Pool Currency</Label>
              <Select
                value={valCcy}
                onValueChange={(v) => setValCcy(v as CurrencyCode)}
              >
                <SelectTrigger id="hq-val-ccy">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCY_CODES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c} (Carrying WAC: {source1Pools[c].movingWac})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="hq-val-rate">Period-End Closing Rate</Label>
              <Input
                id="hq-val-rate"
                type="number"
                step="0.0001"
                value={valRate}
                onChange={(e) => setValRate(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setValOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!valRate || Number(valRate) <= 0}
              onClick={() => setValPinOpen(true)}
            >
              Proceed to HQ Finance PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={valPinOpen}
        onOpenChange={setValPinOpen}
        variant="HQ Finance PIN"
        title="HQ Finance PIN — Period-End Valuation"
        reason={`Post UnrealizedValuationAdjustment for ${valCcy} at closing rate ${valRate} (Proposed default, OD-11 open).`}
        onVerified={() => {
          const rec = postPeriodEndValuation({
            currency: valCcy,
            closingRateStr: valRate,
            actor: hqActor,
          });
          toast.success(`${rec.ref} posted (${rec.unrealizedAdjustment.currency} ${rec.unrealizedAdjustment.amount})`);
          setValOpen(false);
        }}
      />
    </div>
  );
}
