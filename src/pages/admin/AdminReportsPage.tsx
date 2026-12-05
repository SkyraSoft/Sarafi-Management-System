import { useEffect, useMemo, useState } from "react";
import Decimal from "decimal.js";
import { Download, Printer } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  EmptyState,
  ErrorState,
  PageHeader,
  PrintDialog,
  SectionCard,
  TimeframeFilter,
  type TimeframeValue,
} from "@/components/sarafi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { BRANCH_IDS } from "@/config/branches";
import { CURRENCY_CODES } from "@/config/currencies";
import { SEEDED_PAIR_PNL, convertPairNetToPkr } from "@/mock/hq-finance";
import { useBusinessDayStore } from "@/stores/businessDayStore";
import { computeUsablePhysicalCash, useCashStore } from "@/stores/cashStore";
import { useCommitmentsStore } from "@/stores/commitmentsStore";
import { useCustomersStore } from "@/stores/customersStore";
import { useHqFinanceStore } from "@/stores/hqFinanceStore";
import { useHqRoleStore } from "@/stores/hqRoleStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useLoansStore } from "@/stores/loansStore";
import { useRatesStore } from "@/stores/ratesStore";

type ReportTabId =
  | "pnl"
  | "valuation"
  | "cash_flow"
  | "liability"
  | "loans"
  | "quotas"
  | "commitments"
  | "source2"
  | "partners"
  | "settlement"
  | "faraq"
  | "kyc"
  | "audit";

const REPORT_TABS: Array<{ id: ReportTabId; label: string }> = [
  { id: "pnl", label: "Per-Pair Business P&L" },
  { id: "valuation", label: "Separate Unrealized Valuation" },
  { id: "cash_flow", label: "Operational Cash & Bank Flow" },
  { id: "liability", label: "Customer Liability Aging" },
  { id: "loans", label: "Loans Receivable & Payable Aging" },
  { id: "quotas", label: "Quota Utilization & Derived CreditExposure" },
  { id: "commitments", label: "Future Commitments & Sourcing" },
  { id: "source2", label: "Customer-Funded Replenishment Exposure" },
  { id: "partners", label: "Partner Exposure" },
  { id: "settlement", label: "Inter-Location Settlement" },
  { id: "faraq", label: "Faraq Variances" },
  { id: "kyc", label: "KYC/Document Audit" },
  { id: "audit", label: "Staff, Notification Failure & Reprint Audit" },
];

export function AdminReportsPage() {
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
  const [activeTab, setActiveTab] = useState<ReportTabId>("pnl");
  const [showPkrSummary, setShowPkrSummary] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);

  const rates = useRatesStore((s) => s.rates);
  const valuations = useHqFinanceStore((s) => s.valuations);
  const source2Exposures = useHqFinanceStore((s) => s.source2Exposures);
  const partners = useHqFinanceStore((s) => s.partners);
  const interLocationPositions = useHqFinanceStore(
    (s) => s.interLocationPositions,
  );
  const positions = useCashStore((s) => s.positions);
  const loanPayables = useCashStore((s) => s.loanPayables);
  const customersByBranch = useCustomersStore((s) => s.customersByBranch);
  const loansByBranch = useLoansStore((s) => s.loansByBranch);
  const commitments = useCommitmentsStore((s) => s.commitments);
  const historyByBranch = useBusinessDayStore((s) => s.historyByBranch);
  const printAuditLog = useLedgerStore((s) => s.printAuditLog);

  const showPkrSwitch = activeTab === "pnl" || activeTab === "valuation";

  const reportData = useMemo<{
    headers: string[];
    rows: string[][];
    provenance: string;
  }>(() => {
    if (isEmptyMode) {
      return { headers: ["Item"], rows: [], provenance: "Empty (?empty=1)" };
    }
    const activeBranches =
      locationFilter === "All Locations"
        ? BRANCH_IDS
        : BRANCH_IDS.filter((b) => b === locationFilter);

    switch (activeTab) {
      case "pnl": {
        const headers = [
          "Pair",
          "Margin Currency",
          "Realized Margin",
          "Committed Margin",
          "Estimated Margin",
          "Basis",
        ];
        const rows = SEEDED_PAIR_PNL.map((p) => [
          p.pair,
          p.marginCurrency,
          `${p.marginCurrency} ${p.netRealized.amount}`,
          `${p.marginCurrency} ${p.committed.amount}`,
          `${p.marginCurrency} ${p.estimated.amount}`,
          "Proposed default, OD-11 open (Seeded)",
        ]);
        return {
          headers,
          rows,
          provenance: "Seeded per-pair P&L cards (AED/PKR, AED/SAR, SAR/PKR)",
        };
      }
      case "valuation": {
        return {
          headers: [
            "Ref",
            "Currency",
            "Pair",
            "Carrying WAC",
            "Closing Rate",
            "Unrealized Adjustment",
            "Policy",
          ],
          rows: valuations.map((v) => [
            v.ref,
            v.currency,
            v.pairLabel,
            v.carryingWac,
            v.closingRate,
            `${v.unrealizedAdjustment.currency} ${v.unrealizedAdjustment.amount}`,
            v.od11Note,
          ]),
          provenance: "Derived from HQ-10 Source 1 valuation adjustments",
        };
      }
      case "cash_flow": {
        const rows: string[][] = [];
        for (const b of activeBranches) {
          for (const c of CURRENCY_CODES) {
            const st = positions[b][c];
            const cash = computeUsablePhysicalCash(st);
            const bank = st.bankAccounts
              .reduce((acc, ba) => acc.add(ba.usableBankBalance.amount), new Decimal(0))
              .toFixed(2);
            rows.push([b, c, `${c} ${cash.amount}`, `${c} ${bank}`]);
          }
        }
        return {
          headers: ["Branch", "Currency", "Usable Physical Cash", "Usable Bank Balance"],
          rows,
          provenance: "Derived live from cashStore",
        };
      }
      case "liability": {
        const rows: string[][] = [];
        for (const b of activeBranches) {
          for (const c of CURRENCY_CODES) {
            const sum = (customersByBranch[b] ?? []).reduce(
              (acc, cust) =>
                acc
                  .add(cust.pockets[c].available.amount)
                  .add(cust.pockets[c].reserved.amount),
              new Decimal(0),
            );
            rows.push([b, c, `${c} ${sum.toFixed(2)}`, "Current (0-30d)"]);
          }
        }
        return {
          headers: ["Branch", "Currency", "Total Customer Liability", "Aging Bucket"],
          rows,
          provenance: "Derived live from customersStore",
        };
      }
      case "loans": {
        const rows = [
          ...activeBranches.flatMap((b) =>
            (loansByBranch[b] ?? []).map((l) => [
              l.ref,
              "LoanReceivable",
              l.originBranch,
              `${l.remainingPrincipal.currency} ${l.remainingPrincipal.amount}`,
              l.revisedDueDate ?? l.originalDueDate,
              l.statusOverride ?? (new Decimal(l.remainingPrincipal.amount).gt(0) ? "Active" : "Repaid"),
            ]),
          ),
          ...loanPayables
            .filter(
              (lp) =>
                locationFilter === "All Locations" || lp.branch === locationFilter,
            )
            .map((lp) => [
              lp.ref,
              "LoanPayable (Source 3)",
              lp.branch,
              `${lp.outstandingAmount.currency} ${lp.outstandingAmount.amount}`,
              lp.dueDate,
              lp.status,
            ]),
        ];
        return {
          headers: ["Ref", "Type", "Branch", "Outstanding", "Due Date", "Status"],
          rows,
          provenance: "Derived live from loansStore & cashStore",
        };
      }
      case "quotas": {
        const rows: string[][] = [];
        for (const b of activeBranches) {
          for (const cust of customersByBranch[b] ?? []) {
            if (!cust.creditQuota) continue;
            for (const q of cust.creditQuota) {
              rows.push([
                cust.id,
                cust.fullName,
                b,
                `${q.approved.currency} ${q.approved.amount}`,
                `${q.used.currency} ${q.used.amount}`,
                `${q.reserved.currency} ${q.reserved.amount}`,
              ]);
            }
          }
        }
        return {
          headers: ["Customer ID", "Name", "Branch", "Limit", "Used", "Reserved"],
          rows,
          provenance: "Derived live from customersStore quotas",
        };
      }
      case "commitments": {
        return {
          headers: ["Ref", "Branch", "Customer", "Requested", "Provisional Rate", "Status"],
          rows: commitments
            .filter(
              (c) =>
                locationFilter === "All Locations" || c.branch === locationFilter,
            )
            .map((c) => [
              c.ref,
              c.branch,
              c.customerName,
              `${c.requestedAmount.currency} ${c.requestedAmount.amount}`,
              c.provisionalRate,
              c.status,
            ]),
          provenance: "Derived live from commitmentsStore",
        };
      }
      case "source2": {
        return {
          headers: ["Ref", "Pair", "Utilized", "Replenishment Consideration", "Status"],
          rows: source2Exposures.map((s) => [
            s.ref,
            s.pair,
            `${s.utilizedAmount.currency} ${s.utilizedAmount.amount}`,
            `${s.replenishmentConsideration.currency} ${s.replenishmentConsideration.amount}`,
            s.status,
          ]),
          provenance: "Seeded + updated via HQ-10 Source 2 Replenishment",
        };
      }
      case "partners": {
        return {
          headers: ["Code", "Partner", "Region", "Currency", "Status"],
          rows: partners
            .filter(
              (p) =>
                locationFilter === "All Locations" || p.region === locationFilter,
            )
            .map((p) => [p.code, p.name, p.region, p.settlementCurrency, p.status]),
          provenance: "Seeded + updated via HQ-12 Partner Directory",
        };
      }
      case "settlement": {
        return {
          headers: ["Pair", "From", "To", "Currency", "Outstanding"],
          rows: interLocationPositions.map((p) => [
            p.pair,
            p.fromBranch,
            p.toBranch,
            p.currency,
            `${p.outstandingAmount.currency} ${p.outstandingAmount.amount}`,
          ]),
          provenance: "Seeded + updated via HQ-09 Settlement Tranches",
        };
      }
      case "faraq": {
        const rows: string[][] = [];
        for (const b of activeBranches) {
          for (const d of historyByBranch[b] ?? []) {
            for (const f of d.faraqEntries) {
              rows.push([
                b,
                d.openingDate,
                f.location,
                `${f.currency} ${f.direction} ${f.diff.amount}`,
                f.status,
                f.classification ?? "Pending",
              ]);
            }
          }
        }
        return {
          headers: ["Branch", "Date", "Location", "Variance", "Status", "Classification"],
          rows,
          provenance: "Derived live from businessDayStore",
        };
      }
      case "kyc": {
        const rows: string[][] = [];
        for (const b of activeBranches) {
          for (const cust of customersByBranch[b] ?? []) {
            rows.push([
              cust.id,
              cust.fullName,
              b,
              cust.statuses.join(", "),
              String(cust.kycDocuments?.length ?? 0),
            ]);
          }
        }
        return {
          headers: ["Customer ID", "Name", "Branch", "KYC Status", "Docs Count"],
          rows,
          provenance: "Derived live from customersStore",
        };
      }
      case "audit": {
        return {
          headers: ["Ref", "Template", "Mode", "Timestamp", "Reason"],
          rows: printAuditLog.map((p) => [
            p.ref,
            p.templateTitle,
            p.mode,
            p.timestamp,
            p.reason ?? "—",
          ]),
          provenance: "Derived live from ledgerStore printAuditLog",
        };
      }
    }
  }, [
    isEmptyMode,
    locationFilter,
    activeTab,
    valuations,
    positions,
    customersByBranch,
    loansByBranch,
    loanPayables,
    commitments,
    source2Exposures,
    partners,
    interLocationPositions,
    historyByBranch,
    printAuditLog,
  ]);

  const optionalPkrTotal = useMemo(() => {
    if (!showPkrSummary) return null;
    const sarToPkr = rates["SAR->PKR"];
    if (activeTab === "pnl") {
      let sum = new Decimal(0);
      for (const p of SEEDED_PAIR_PNL) {
        const conv = convertPairNetToPkr(p, sarToPkr);
        sum = sum.add(conv.amount);
      }
      return `PKR ${sum.toFixed(2)}`;
    }
    if (activeTab === "valuation") {
      let sum = new Decimal(0);
      for (const v of valuations) {
        const amt = new Decimal(v.unrealizedAdjustment.amount);
        const conv =
          v.marginCurrency === "PKR" ? amt : amt.mul(new Decimal(sarToPkr));
        sum = sum.add(conv);
      }
      return `PKR ${sum.toFixed(2)}`;
    }
    return null;
  }, [showPkrSummary, activeTab, rates, valuations]);

  const handleExportCsv = () => {
    const csvLines = [
      reportData.headers.join(","),
      ...reportData.rows.map((r) =>
        r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
      ),
    ];
    const blob = new Blob([csvLines.join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hq-report-${activeTab}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${activeTab} CSV`);
  };

  if (isErrorMode) {
    return (
      <div className="space-y-6" data-testid="hq-reports-page">
        <PageHeader
          title="HQ-15 · Financial Reports & Business P&L"
          description="HQ Exclusive · Per-pair Business P&L and separate AED, PKR, SAR operational reports."
        />
        <ErrorState
          title="Unable to load HQ Financial Reports"
          description="Simulated network error (?error=1)."
          onRetry={() => window.location.assign("/admin/reports")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="hq-reports-page">
      <PageHeader
        title="HQ-15 · Financial Reports & Business P&L"
        description="HQ Exclusive · Per-pair Business P&L (AED/PKR, AED/SAR, SAR/PKR) and separate AED, PKR, SAR reports with zero cross-currency totals."
        actions={
          <div className="flex items-center gap-2">
            <TimeframeFilter value={timeframe} onChange={setTimeframe} />
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={handleExportCsv}
              data-testid="hq15-export-csv"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => setPrintOpen(true)}
              data-testid="hq15-print-a4"
            >
              <Printer className="h-3.5 w-3.5" />
              Print A4
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Section 1: Report Selector Tabs */}
          <SectionCard title="1. Report Selector">
            <div
              role="tablist"
              aria-label="Report Selector"
              className="inline-flex flex-wrap h-auto gap-1 justify-start rounded-lg bg-muted p-1 text-muted-foreground"
            >
              {REPORT_TABS.map((t) => {
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-state={active ? "active" : "inactive"}
                    onClick={() => setActiveTab(t.id)}
                    className={cn(
                      "inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                      active
                        ? "bg-background text-foreground shadow"
                        : "hover:text-foreground",
                    )}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </SectionCard>

          {/* Section 2: Report Data Table */}
          <SectionCard
            title={`2. ${REPORT_TABS.find((t) => t.id === activeTab)?.label ?? "Report"}`}
            description={reportData.provenance}
            actions={
              showPkrSwitch ? (
                <label className="flex items-center gap-2 text-xs">
                  <Checkbox
                    id="hq15-pkr-switch"
                    checked={showPkrSummary}
                    onCheckedChange={(v) => setShowPkrSummary(Boolean(v))}
                  />
                  Optional HQ-Only PKR Summary (OD-11)
                </label>
              ) : null
            }
          >
            {optionalPkrTotal ? (
              <div
                data-testid="hq15-pkr-summary"
                className="mb-3 rounded border border-teal-200 bg-teal-50/50 px-3 py-2 text-xs flex items-center justify-between"
              >
                <span>
                  Optional HQ-Only PKR Converted Summary (Live Reference Rates · OD-11):
                </span>
                <Badge variant="secondary" className="font-mono font-bold">
                  {optionalPkrTotal}
                </Badge>
              </div>
            ) : null}

            {reportData.rows.length === 0 ? (
              <EmptyState
                title="No report rows"
                description="No records match the current report and filter."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      {reportData.headers.map((h) => (
                        <th key={h} className="py-2 pr-3">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.rows.map((row, idx) => (
                      <tr key={idx} className="border-b last:border-0">
                        {row.map((cell, ci) => (
                          <td key={ci} className="py-2 pr-3">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      <PrintDialog
        open={printOpen}
        onOpenChange={setPrintOpen}
        title={REPORT_TABS.find((t) => t.id === activeTab)?.label ?? "HQ Report"}
        referenceCode={`RPT-${activeTab.toUpperCase()}`}
        branchLabel="Main HQ (All Locations)"
        watermark="NONE"
      >
        <div className="space-y-2 text-xs">
          <p>
            <strong>Scope:</strong> {locationFilter} · <strong>Rows:</strong>{" "}
            {reportData.rows.length}
          </p>
          {optionalPkrTotal ? (
            <p>
              <strong>HQ-Only PKR Summary:</strong> {optionalPkrTotal}
            </p>
          ) : null}
        </div>
      </PrintDialog>
    </div>
  );
}
