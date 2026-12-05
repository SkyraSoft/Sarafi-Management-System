import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import Decimal from "decimal.js";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  DataTable,
  FormField,
  PageHeader,
  SectionCard,
  StatusPill,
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
import { BRANCH_REGISTRY } from "@/config/branches";
import { getBranchNowLabel } from "@/mock/loans";
import type { DirectedCurrencyPair } from "@/mock/rates";
import { useDevBranchStore } from "@/stores/devBranchStore";
import {
  checkRateAgainstRef,
  computeGuardrailBounds,
  DIRECTED_PAIRS,
  useRatesStore,
} from "@/stores/ratesStore";

interface RateTableRow {
  pair: DirectedCurrencyPair;
  referenceRate: string;
  lastUpdated: string;
  guardrailPct: number;
  minAllowed: string;
  maxAllowed: string;
}

export function RatesPage() {
  const [searchParams] = useSearchParams();
  const isDevQuery = searchParams.get("dev") === "1";

  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const branch = BRANCH_REGISTRY[activeBranchId];

  const rates = useRatesStore((s) => s.rates);
  const lastUpdatedAt = useRatesStore((s) => s.lastUpdatedAt);
  const guardrailPct = useRatesStore((s) => s.guardrailPct);
  const updateReferenceRate = useRatesStore((s) => s.updateReferenceRate);

  // S2: Check a quoted rate tool
  const [checkPair, setCheckPair] = useState<DirectedCurrencyPair>("AED->PKR");
  const [quotedRate, setQuotedRate] = useState(rates["AED->PKR"]);

  // ?dev=1 Simulate HQ rate update
  const [devPair, setDevPair] = useState<DirectedCurrencyPair>("AED->PKR");
  const [devNewRate, setDevNewRate] = useState("78.50");

  const rows = useMemo<RateTableRow[]>(
    () =>
      DIRECTED_PAIRS.map((pair) => {
        const ref = rates[pair];
        const bounds = computeGuardrailBounds(ref, guardrailPct);
        return {
          pair,
          referenceRate: ref,
          lastUpdated: lastUpdatedAt[pair],
          guardrailPct,
          minAllowed: bounds.min,
          maxAllowed: bounds.max,
        };
      }),
    [rates, lastUpdatedAt, guardrailPct],
  );

  const checkResult = useMemo(() => {
    if (!quotedRate.trim()) return null;
    return checkRateAgainstRef(rates[checkPair], quotedRate, guardrailPct);
  }, [rates, checkPair, quotedRate, guardrailPct]);

  const checkBounds = useMemo(
    () => computeGuardrailBounds(rates[checkPair], guardrailPct),
    [rates, checkPair, guardrailPct],
  );

  const handleSimulateHqRateUpdate = () => {
    try {
      const d = new Decimal(devNewRate);
      if (!d.isFinite() || d.lte(0)) {
        toast.error("Enter a valid positive rate.");
        return;
      }
      const ts = getBranchNowLabel(activeBranchId);
      updateReferenceRate(devPair, devNewRate.trim(), ts);
      toast.success("HQ indicative reference rate updated (simulated)", {
        description: `${devPair} set to ${devNewRate.trim()} at ${ts}.`,
      });
    } catch {
      toast.error("Invalid rate format.");
    }
  };

  const columns: ColumnDef<RateTableRow, unknown>[] = [
    {
      id: "pair",
      header: "Directed Pair",
      cell: ({ row }) => (
        <span className="font-mono text-xs font-semibold">
          {row.original.pair}
        </span>
      ),
    },
    {
      id: "referenceRate",
      header: () => (
        <span className="block text-right">HQ Indicative Reference Rate</span>
      ),
      cell: ({ row }) => (
        <span className="block text-right font-mono text-sm font-semibold tabular-nums">
          {row.original.referenceRate}
        </span>
      ),
    },
    {
      id: "lastUpdated",
      header: "Last Updated",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {row.original.lastUpdated}
        </span>
      ),
    },
    {
      id: "guardrail",
      header: () => <span className="block text-right">Guardrail</span>,
      cell: ({ row }) => (
        <span className="block text-right text-xs tabular-nums">
          ±{row.original.guardrailPct}%
        </span>
      ),
    },
    {
      id: "allowedRange",
      header: () => (
        <span className="block text-right">Allowed Spot Range (4 dec.)</span>
      ),
      cell: ({ row }) => (
        <span className="block text-right font-mono text-xs tabular-nums text-muted-foreground">
          {row.original.minAllowed} – {row.original.maxAllowed}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="BR-09 · Indicative Reference Rates"
        description={`${branch.label} (${branch.utcOffsetLabel}) · Read-only HQ reference rates and branch spot guardrails for all six directed pairs`}
        breadcrumbs={[
          { label: "Branch", to: "/branch/dashboard" },
          { label: "Indicative Reference Rates" },
        ]}
      />

      {/* S1: Read-Only Reference Rates Table */}
      <SectionCard
        title="1. HQ Indicative Reference Rates (Read-Only)"
        description="Spot rates are set at the branch for each pair within these limits. A rate outside the range needs the Manager PIN."
      >
        <DataTable<RateTableRow, unknown> columns={columns} data={rows} />

        {isDevQuery ? (
          <div className="mt-4 rounded-lg border border-dashed border-sky-300 bg-sky-50/60 p-3 space-y-2">
            <p className="text-xs font-semibold text-sky-900">
              Dev Simulation (?dev=1): Simulate HQ Rate Update
            </p>
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-40">
                <Select
                  value={devPair}
                  onValueChange={(v) => setDevPair(v as DirectedCurrencyPair)}
                >
                  <SelectTrigger aria-label="Dev pair">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DIRECTED_PAIRS.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="w-36">
                <Input
                  type="number"
                  step="0.0001"
                  value={devNewRate}
                  onChange={(e) => setDevNewRate(e.target.value)}
                  aria-label="Dev new reference rate"
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="gap-1.5"
                onClick={handleSimulateHqRateUpdate}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Simulate HQ rate update
              </Button>
            </div>
          </div>
        ) : null}
      </SectionCard>

      {/* S2: Branch Spot Guardrail Limits & Check Tool */}
      <SectionCard
        title="2. Branch Spot Guardrail Limits & Rate Checker"
        description={`Branch spot rates within ±${guardrailPct}% of the HQ indicative reference rate require Staff PIN only. Quotes outside this band require Manager PIN override.`}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <FormField label="Directed Currency Pair">
            <Select
              value={checkPair}
              onValueChange={(v) => {
                const next = v as DirectedCurrencyPair;
                setCheckPair(next);
                setQuotedRate(rates[next]);
              }}
            >
              <SelectTrigger aria-label="Check pair">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DIRECTED_PAIRS.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField
            label="Quoted Spot Rate"
            hint={`Allowed: ${checkBounds.min} – ${checkBounds.max}`}
          >
            <Input
              type="number"
              step="0.0001"
              value={quotedRate}
              onChange={(e) => setQuotedRate(e.target.value)}
              aria-label="Check a quoted rate"
            />
          </FormField>

          <div className="pb-1">
            {checkResult && checkResult.valid ? (
              checkResult.withinGuardrail ? (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                  <div>
                    <p className="font-semibold">
                      Within guardrail ({checkResult.variancePct}% variance)
                    </p>
                    <p className="text-emerald-800">Staff PIN sufficient</p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                  <div>
                    <p className="font-semibold">
                      Outside guardrail ({checkResult.variancePct}% variance)
                    </p>
                    <p className="text-amber-800">
                      Needs Manager PIN override
                    </p>
                  </div>
                </div>
              )
            ) : (
              <StatusPill label="Enter a valid positive rate" variant="neutral" />
            )}
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
