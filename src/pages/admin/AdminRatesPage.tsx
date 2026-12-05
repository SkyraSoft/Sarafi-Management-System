import { useEffect, useMemo, useState } from "react";
import Decimal from "decimal.js";
import { Download, Edit3, ShieldCheck } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  EmptyState,
  ErrorState,
  PageHeader,
  PinPrompt,
  SectionCard,
  TimeframeFilter,
  type TimeframeValue,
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
import { Skeleton } from "@/components/ui/skeleton";
import { BRANCH_IDS, type BranchId } from "@/config/branches";
import type { DirectedCurrencyPair } from "@/mock/rates";
import { useHqRoleStore } from "@/stores/hqRoleStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import {
  checkRateAgainstRef,
  computeGuardrailBounds,
  DIRECTED_PAIRS,
  useRatesStore,
} from "@/stores/ratesStore";
import { useSecurityLogStore } from "@/stores/securityLogStore";

export function AdminRatesPage() {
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

  const rates = useRatesStore((s) => s.rates);
  const lastUpdatedAt = useRatesStore((s) => s.lastUpdatedAt);
  const guardrailPct = useRatesStore((s) => s.guardrailPct);
  const updateReferenceRate = useRatesStore((s) => s.updateReferenceRate);
  const setGuardrailPct = useRatesStore((s) => s.setGuardrailPct);
  const transactionsByBranch = useLedgerStore((s) => s.transactionsByBranch);
  const recordEvent = useSecurityLogStore((s) => s.recordEvent);

  const [timeframe, setTimeframe] = useState<TimeframeValue>({
    preset: "All Records",
  });

  // Edit rate modal
  const [editPair, setEditPair] = useState<DirectedCurrencyPair | null>(null);
  const [editRateVal, setEditRateVal] = useState("");
  const [editPinOpen, setEditPinOpen] = useState(false);

  // Edit guardrail modal
  const [guardrailOpen, setGuardrailOpen] = useState(false);
  const [guardrailInput, setGuardrailInput] = useState(String(guardrailPct));
  const [guardrailPinOpen, setGuardrailPinOpen] = useState(false);

  // Audit log filters
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [pairFilter, setPairFilter] = useState<string>("all");
  const [overrideOnly, setOverrideOnly] = useState(false);

  const auditRows = useMemo(() => {
    if (isEmptyMode) return [];
    const rows: Array<{
      id: string;
      ref: string;
      branch: BranchId;
      pair: DirectedCurrencyPair;
      refRateShown: string;
      executedRate: string;
      deviationPct: number;
      isOverride: boolean;
      staff: string;
      time: string;
    }> = [];

    for (const b of BRANCH_IDS) {
      if (locationFilter !== "All Locations" && b !== locationFilter) continue;
      if (branchFilter !== "all" && b !== branchFilter) continue;
      for (const t of transactionsByBranch[b] ?? []) {
        if (!t.pair || !t.rateUsed) continue;
        if (pairFilter !== "all" && t.pair !== pairFilter) continue;
        const refNow = rates[t.pair];
        const chk = checkRateAgainstRef(refNow, t.rateUsed, guardrailPct);
        const isOverride =
          !chk.withinGuardrail ||
          t.timeline.some((ev) =>
            `${ev.title} ${ev.detail}`.toLowerCase().includes("override"),
          );
        if (overrideOnly && !isOverride) continue;
        rows.push({
          id: t.id,
          ref: t.ref,
          branch: t.branch,
          pair: t.pair,
          refRateShown: refNow,
          executedRate: t.rateUsed,
          deviationPct: chk.variancePct,
          isOverride,
          staff: t.createdBy,
          time: t.createdAtLabel,
        });
      }
    }
    return rows;
  }, [
    isEmptyMode,
    locationFilter,
    branchFilter,
    pairFilter,
    overrideOnly,
    transactionsByBranch,
    rates,
    guardrailPct,
  ]);

  const handleExportCsv = () => {
    const headers = [
      "Ref",
      "Branch",
      "Pair",
      "ReferenceRate(Current)",
      "ExecutedRate",
      "DeviationPct",
      "Override",
      "Staff",
      "Time",
    ];
    const lines = [
      headers.join(","),
      ...auditRows.map((r) =>
        [
          r.ref,
          r.branch,
          r.pair,
          r.refRateShown,
          r.executedRate,
          `${r.deviationPct}%`,
          r.isOverride ? "Override" : "Within Guardrail",
          `"${r.staff}"`,
          `"${r.time}"`,
        ].join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "hq-spot-rate-audit.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Spot rate audit CSV exported");
  };

  if (isErrorMode) {
    return (
      <div className="space-y-6" data-testid="hq-rates-page">
        <PageHeader
          title="HQ-13 · Exchange Rates & Guardrails"
          description="Daily indicative reference rates, spot guardrails, and execution audit log."
        />
        <ErrorState
          title="Unable to load HQ Exchange Rates & Guardrails"
          description="Simulated network error (?error=1)."
          onRetry={() => window.location.assign("/admin/rates")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="hq-rates-page">
      <PageHeader
        title="HQ-13 · Exchange Rates & Guardrails"
        description="Indicative reference rates for all 6 directed pairs (Never forced on counter), spot variance guardrails, and execution audit log."
        actions={<TimeframeFilter value={timeframe} onChange={setTimeframe} />}
      />

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Section 1: Daily Indicative Reference Rates */}
          <SectionCard
            title="1. Daily Indicative Reference Rates (6 Directed Pairs)"
            description="Never forced on counter. Saving updates live rates across BR-09 and all branch conversion flows immediately."
          >
            {isEmptyMode ? (
              <EmptyState
                title="No reference rates"
                description="Directed currency pairs appear here."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2 pr-3">Directed Pair</th>
                      <th className="py-2 pr-3 text-right">Indicative Rate</th>
                      <th className="py-2 pr-3 text-right">
                        Guardrail Range (±{guardrailPct}%)
                      </th>
                      <th className="py-2 pr-3">Last Updated</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DIRECTED_PAIRS.map((pair) => {
                      const r = rates[pair];
                      const bounds = computeGuardrailBounds(r, guardrailPct);
                      return (
                        <tr
                          key={pair}
                          data-testid={`hq13-rate-row-${pair}`}
                          className="border-b last:border-0"
                        >
                          <td className="py-2 pr-3 font-mono font-semibold">
                            {pair}
                          </td>
                          <td
                            className="py-2 pr-3 text-right font-mono font-bold"
                            data-testid={`hq13-rate-val-${pair}`}
                          >
                            {r}
                          </td>
                          <td className="py-2 pr-3 text-right font-mono text-muted-foreground">
                            {bounds.min} – {bounds.max}
                          </td>
                          <td className="py-2 pr-3 text-muted-foreground">
                            {lastUpdatedAt[pair]}
                          </td>
                          <td className="py-2 text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs gap-1"
                              data-testid={`hq13-edit-${pair}`}
                              onClick={() => {
                                setEditRateVal(r);
                                setEditPair(pair);
                              }}
                            >
                              <Edit3 className="h-3 w-3" />
                              Update
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          {/* Section 2: Spot Rate Variance Guardrails */}
          <SectionCard
            title="2. Spot Rate Variance Guardrails"
            description="Applies to all new conversions; a guardrail change never alters past transactions."
            actions={
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setGuardrailInput(String(guardrailPct));
                  setGuardrailOpen(true);
                }}
                data-testid="hq13-edit-guardrail-btn"
              >
                Configure Guardrail (±%)
              </Button>
            }
          >
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <span>
                Active Global Guardrail:{" "}
                <strong data-testid="hq13-guardrail-pct">
                  ±{guardrailPct}%
                </strong>{" "}
                around indicative reference rate (deviations beyond require Manager PIN override).
              </span>
            </div>
          </SectionCard>

          {/* Section 3: Spot Rate Execution Audit Log */}
          <SectionCard
            title="3. Spot Rate Execution Audit Log (All Branches)"
            description="Reference rate column shows current reference rate when a historical snapshot was not stored on the transaction."
            actions={
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="gap-1.5"
                onClick={handleExportCsv}
                disabled={auditRows.length === 0}
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </Button>
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
              <Select value={branchFilter} onValueChange={setBranchFilter}>
                <SelectTrigger aria-label="Audit branch filter">
                  <SelectValue placeholder="All Branches" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Branches</SelectItem>
                  {BRANCH_IDS.map((b) => (
                    <SelectItem key={b} value={b}>
                      {b}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={pairFilter} onValueChange={setPairFilter}>
                <SelectTrigger aria-label="Audit pair filter">
                  <SelectValue placeholder="All Pairs" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Pairs</SelectItem>
                  {DIRECTED_PAIRS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <label className="flex items-center gap-2 text-xs px-2">
                <Checkbox
                  checked={overrideOnly}
                  onCheckedChange={(v) => setOverrideOnly(Boolean(v))}
                />
                Override Only
              </label>
            </div>

            {auditRows.length === 0 ? (
              <EmptyState
                title="No FX execution records"
                description="Spot conversions across branches appear here."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2 pr-3">Ref</th>
                      <th className="py-2 pr-3">Branch</th>
                      <th className="py-2 pr-3">Pair</th>
                      <th className="py-2 pr-3 text-right">Ref Rate (Live)</th>
                      <th className="py-2 pr-3 text-right">Executed</th>
                      <th className="py-2 pr-3 text-right">Dev %</th>
                      <th className="py-2 pr-3">Guardrail</th>
                      <th className="py-2">Staff · Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditRows.map((r) => (
                      <tr key={r.id} className="border-b last:border-0">
                        <td className="py-2 pr-3 font-mono font-medium">
                          {r.ref}
                        </td>
                        <td className="py-2 pr-3">{r.branch}</td>
                        <td className="py-2 pr-3 font-mono">{r.pair}</td>
                        <td className="py-2 pr-3 text-right font-mono">
                          {r.refRateShown}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono font-semibold">
                          {r.executedRate}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono">
                          {r.deviationPct}%
                        </td>
                        <td className="py-2 pr-3">
                          <Badge
                            variant={r.isOverride ? "destructive" : "secondary"}
                          >
                            {r.isOverride ? "Override" : "Within"}
                          </Badge>
                        </td>
                        <td className="py-2 text-muted-foreground">
                          {r.staff} · {r.time}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* Modal 1: Update Indicative Rate */}
      <Dialog
        open={Boolean(editPair) && !editPinOpen}
        onOpenChange={(o) => !o && setEditPair(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Indicative Rate — {editPair}</DialogTitle>
            <DialogDescription>
              Never forced on counter. Updates BR-09 and all branch conversion modals immediately.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="hq13-rate-input">New Indicative Rate</Label>
            <Input
              id="hq13-rate-input"
              type="number"
              step="0.0001"
              value={editRateVal}
              onChange={(e) => setEditRateVal(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditPair(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!editRateVal || new Decimal(editRateVal || "0").lte(0)}
              onClick={() => setEditPinOpen(true)}
            >
              Proceed to HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={editPinOpen}
        onOpenChange={setEditPinOpen}
        variant="HQ PIN"
        title="HQ PIN — Update Indicative Rate"
        reason={`Update ${editPair} indicative rate to ${editRateVal}.`}
        onVerified={() => {
          if (!editPair) return;
          const ts = new Date().toISOString().slice(0, 16).replace("T", " ");
          updateReferenceRate(editPair, editRateVal, ts);
          recordEvent({
            eventType: "HQ Approval",
            actor: hqActor,
            branchOrScope: "HQ",
            detail: `Updated indicative rate ${editPair} -> ${editRateVal}`,
          });
          toast.success(`${editPair} indicative rate updated to ${editRateVal}`);
          setEditPair(null);
        }}
      />

      {/* Modal 2: Configure Spot Guardrail */}
      <Dialog
        open={guardrailOpen && !guardrailPinOpen}
        onOpenChange={(o) => !o && setGuardrailOpen(false)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Configure Spot Rate Variance Guardrail</DialogTitle>
            <DialogDescription>
              Sets the ±% threshold before Manager PIN override is required. Never alters past transactions.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="hq13-guardrail-input">Guardrail Tolerance (±%)</Label>
            <Input
              id="hq13-guardrail-input"
              type="number"
              step="0.1"
              value={guardrailInput}
              onChange={(e) => setGuardrailInput(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setGuardrailOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!guardrailInput || Number(guardrailInput) <= 0}
              onClick={() => setGuardrailPinOpen(true)}
            >
              Proceed to HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={guardrailPinOpen}
        onOpenChange={setGuardrailPinOpen}
        variant="HQ PIN"
        title="HQ PIN — Update Spot Guardrail"
        reason={`Update spot rate guardrail to ±${guardrailInput}%.`}
        onVerified={() => {
          const pct = Number(guardrailInput);
          setGuardrailPct(pct);
          recordEvent({
            eventType: "HQ Approval",
            actor: hqActor,
            branchOrScope: "HQ",
            detail: `Updated spot rate guardrail to ±${pct}%`,
          });
          toast.success(`Spot guardrail updated to ±${pct}%`);
          setGuardrailOpen(false);
        }}
      />
    </div>
  );
}
