import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import Decimal from "decimal.js";
import {
  AlertTriangle,
  CheckCircle2,
  History,
  Lock,
  Printer,
} from "lucide-react";
import { toast } from "sonner";
import {
  CurrencyTabs,
  DataTable,
  EmptyState,
  ErrorState,
  PageHeader,
  PinPrompt,
  SectionCard,
  StatusPill,
  TimelineDrawer,
  type TimelineEvent,
} from "@/components/sarafi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { BRANCH_IDS, BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { NOTE_DENOMINATIONS } from "@/config/denominations";
import { createMoney, formatMoney } from "@/lib/money";
import { deriveHawalaEffectiveStatus } from "@/mock/hawalas";
import {
  useBusinessDayStore,
  type BankMismatchItem,
  type BusinessDayRecord,
  type CitCarriedItem,
  type FaraqEntry,
  type LocationDenomCount,
  type OpeningCurrencySnapshot,
  type OpeningVarianceItem,
} from "@/stores/businessDayStore";
import { useCashStore } from "@/stores/cashStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useHawalaStore } from "@/stores/hawalaStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useRoleStore } from "@/stores/roleStore";
import { useWireStore } from "@/stores/wireStore";
import { ClosingPackDialog } from "./ClosingPackDialog";

interface OpeningRowInput {
  counted: string;
  verified: boolean;
  reason: string;
}

export function ClosingPage() {
  const [searchParams] = useSearchParams();
  const isEmptyMode = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";
  const isDevQuery = searchParams.get("dev") === "1";
  const isJamParam = searchParams.get("jam") === "1";
  const dayStartPendingParam = searchParams.get("daystart") === "pending";
  const branchParam = searchParams.get("branch") as BranchId | null;

  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const setActiveBranchId = useDevBranchStore((s) => s.setActiveBranchId);
  const role = useRoleStore((s) => s.role);
  const isManager = role === "Branch Manager";

  useEffect(() => {
    if (
      branchParam &&
      BRANCH_IDS.includes(branchParam) &&
      branchParam !== activeBranchId
    ) {
      setActiveBranchId(branchParam);
    }
  }, [branchParam, activeBranchId, setActiveBranchId]);

  const setPendingForDev = useBusinessDayStore((s) => s.setPendingForDev);
  useEffect(() => {
    if (dayStartPendingParam) {
      setPendingForDev(activeBranchId);
    }
  }, [dayStartPendingParam, activeBranchId, setPendingForDev]);

  const branch = BRANCH_REGISTRY[activeBranchId];

  // ~400ms loading skeleton
  const [loadedBranch, setLoadedBranch] = useState<BranchId | null>(null);
  const loading = loadedBranch !== activeBranchId;
  useEffect(() => {
    const timer = window.setTimeout(() => setLoadedBranch(activeBranchId), 400);
    return () => window.clearTimeout(timer);
  }, [activeBranchId]);

  const [errorDismissed, setErrorDismissed] = useState(false);
  const showError = isErrorParam && !errorDismissed;

  const positions = useCashStore((s) => s.positions[activeBranchId]);
  const currentDay = useBusinessDayStore(
    (s) => s.currentDayByBranch[activeBranchId],
  );
  const history = useBusinessDayStore(
    (s) => s.historyByBranch[activeBranchId],
  );
  const openDay = useBusinessDayStore((s) => s.openDay);
  const closeDay = useBusinessDayStore((s) => s.closeDay);
  const resolveDayHq = useBusinessDayStore((s) => s.resolveDayHq);

  const wireItems = useWireStore((s) => s.items);
  const hawalas = useHawalaStore((s) => s.hawalas);
  const printRetryQueue = useLedgerStore((s) => s.printRetryQueue);
  const setSimulatePrinterJam = useLedgerStore((s) => s.setSimulatePrinterJam);
  useEffect(() => {
    if (isJamParam) {
      setSimulatePrinterJam(true);
    }
  }, [isJamParam, setSimulatePrinterJam]);
  const reissueFromQueue = useLedgerStore((s) => s.reissueFromQueue);
  const escalateQueueToHq = useLedgerStore((s) => s.escalateQueueToHq);
  const markPackOriginalPrinted = useBusinessDayStore(
    (s) => s.markPackOriginalPrinted,
  );

  // Currency tabs
  const [openCcy, setOpenCcy] = useState<CurrencyCode>(branch.primaryCurrency);
  const [closeCcy, setCloseCcy] = useState<CurrencyCode>(branch.primaryCurrency);

  // S1 Opening Verification State (keyed by `${branch}:${ccy}:${locKey}`)
  const [openInputs, setOpenInputs] = useState<Record<string, OpeningRowInput>>(
    {},
  );
  const [openErr, setOpenErr] = useState<string | null>(null);
  const [openPinOpen, setOpenPinOpen] = useState(false);

  // S2 Denomination Grid & Bank Statement State
  // Keyed by `${ccy}:${locLabel}:${denom}` -> note count string
  const [denomCounts, setDenomCounts] = useState<Record<string, string>>({});
  const [bankStmtInputs, setBankStmtInputs] = useState<Record<string, string>>(
    {},
  );
  const [closePinOpen, setClosePinOpen] = useState(false);

  // S3 Modals
  const [packDayId, setPackDayId] = useState<string | null>(null);
  const [timelineTarget, setTimelineTarget] = useState<{
    title: string;
    events: TimelineEvent[];
  } | null>(null);
  const [reissueTargetId, setReissueTargetId] = useState<string | null>(null);
  const [reissueReason, setReissueReason] = useState("");
  const [reissuePinOpen, setReissuePinOpen] = useState(false);

  const packDay = useMemo(
    () => history.find((d) => d.id === packDayId) ?? null,
    [history, packDayId],
  );

  // Build opening rows for all 3 currencies
  const openingRowsByCcy = useMemo(() => {
    const map = {} as Record<
      CurrencyCode,
      {
        locations: Array<{ key: string; label: string; systemAmount: string }>;
        banks: Array<{ key: string; accountName: string; systemBalance: string }>;
      }
    >;
    for (const ccy of CURRENCY_CODES) {
      const cState = positions[ccy];
      const locs: Array<{ key: string; label: string; systemAmount: string }> =
        cState.drawers.map((d) => ({
          key: `${ccy}:loc:${d.id}`,
          label: d.tellerName,
          systemAmount: d.amount.amount,
        }));
      locs.push({
        key: `${ccy}:loc:main_safe`,
        label: "Main Safe",
        systemAmount: cState.mainSafe.amount,
      });
      let dmgSum = new Decimal(0);
      for (const b of cState.damagedBucket) {
        if (!b.isCounterfeit) dmgSum = dmgSum.add(new Decimal(b.amount.amount));
      }
      locs.push({
        key: `${ccy}:loc:damaged`,
        label: "Damaged / Restricted Bucket",
        systemAmount: dmgSum.toFixed(2),
      });
      for (const c of cState.cit.filter((x) => x.status === "In Transit")) {
        locs.push({
          key: `${ccy}:cit:${c.id}`,
          label: `Open CIT (${c.ref})`,
          systemAmount: c.amount.amount,
        });
      }
      const banks = cState.bankAccounts.map((b) => ({
        key: `${ccy}:bank:${b.id}`,
        accountName: b.accountName,
        systemBalance: b.usableBankBalance.amount,
      }));
      map[ccy] = { locations: locs, banks };
    }
    return map;
  }, [positions]);

  const getOpenRow = (key: string, defaultAmt: string): OpeningRowInput =>
    openInputs[key] ?? { counted: defaultAmt, verified: false, reason: "" };

  const setOpenRow = (
    key: string,
    defaultAmt: string,
    patch: Partial<OpeningRowInput>,
  ) => {
    setOpenInputs((prev) => ({
      ...prev,
      [key]: { ...getOpenRow(key, defaultAmt), ...patch },
    }));
  };

  const handleVerifyAllTab = (ccy: CurrencyCode) => {
    const { locations, banks } = openingRowsByCcy[ccy];
    setOpenInputs((prev) => {
      const next = { ...prev };
      for (const l of locations) {
        const cur = next[l.key] ?? {
          counted: l.systemAmount,
          verified: false,
          reason: "",
        };
        next[l.key] = { ...cur, verified: true };
      }
      for (const b of banks) {
        const cur = next[b.key] ?? {
          counted: b.systemBalance,
          verified: false,
          reason: "",
        };
        next[b.key] = { ...cur, verified: true };
      }
      return next;
    });
  };

  const handleOpenSubmit = () => {
    setOpenErr(null);
    if (currentDay?.status === "Open") {
      setOpenErr(`Complete Daily Closing for ${currentDay.openingDate} first.`);
      return;
    }
    for (const ccy of CURRENCY_CODES) {
      const { locations, banks } = openingRowsByCcy[ccy];
      for (const l of locations) {
        const row = getOpenRow(l.key, l.systemAmount);
        if (!row.verified) {
          setOpenErr(
            `Verify all ${ccy} locations and bank accounts before opening (${l.label} unchecked).`,
          );
          return;
        }
        let diff: Decimal;
        try {
          diff = new Decimal(row.counted || "0").sub(
            new Decimal(l.systemAmount),
          );
        } catch {
          setOpenErr(`Invalid counted amount for ${ccy} ${l.label}.`);
          return;
        }
        if (!diff.eq(0) && !row.reason.trim()) {
          setOpenErr(
            `Reason required for Opening variance on ${ccy} ${l.label}.`,
          );
          return;
        }
      }
      for (const b of banks) {
        const row = getOpenRow(b.key, b.systemBalance);
        if (!row.verified) {
          setOpenErr(
            `Verify all ${ccy} locations and bank accounts before opening (${b.accountName} unchecked).`,
          );
          return;
        }
        let diff: Decimal;
        try {
          diff = new Decimal(row.counted || "0").sub(
            new Decimal(b.systemBalance),
          );
        } catch {
          setOpenErr(`Invalid counted amount for ${ccy} ${b.accountName}.`);
          return;
        }
        if (!diff.eq(0) && !row.reason.trim()) {
          setOpenErr(
            `Reason required for Opening variance on ${ccy} ${b.accountName}.`,
          );
          return;
        }
      }
    }
    setOpenPinOpen(true);
  };

  const finalizeOpening = () => {
    const snapshot = {} as Record<CurrencyCode, OpeningCurrencySnapshot>;
    const variances: OpeningVarianceItem[] = [];

    for (const ccy of CURRENCY_CODES) {
      const { locations, banks } = openingRowsByCcy[ccy];
      snapshot[ccy] = {
        locations: locations.map((l) => {
          const row = getOpenRow(l.key, l.systemAmount);
          const counted = new Decimal(row.counted || "0").toFixed(2);
          const diff = new Decimal(counted).sub(new Decimal(l.systemAmount));
          if (!diff.eq(0)) {
            variances.push({
              id: `ov-${ccy}-${l.key}-${Date.now()}`,
              currency: ccy,
              location: l.label,
              systemAmount: createMoney(l.systemAmount, ccy),
              countedAmount: createMoney(counted, ccy),
              diff: createMoney(diff.toFixed(2), ccy),
              reason: row.reason.trim(),
              status: "Pending HQ Investigation",
            });
          }
          return {
            label: l.label,
            systemAmount: createMoney(l.systemAmount, ccy),
            countedAmount: createMoney(counted, ccy),
          };
        }),
        banks: banks.map((b) => {
          const row = getOpenRow(b.key, b.systemBalance);
          const counted = new Decimal(row.counted || "0").toFixed(2);
          const diff = new Decimal(counted).sub(new Decimal(b.systemBalance));
          if (!diff.eq(0)) {
            variances.push({
              id: `ov-${ccy}-${b.key}-${Date.now()}`,
              currency: ccy,
              location: b.accountName,
              systemAmount: createMoney(b.systemBalance, ccy),
              countedAmount: createMoney(counted, ccy),
              diff: createMoney(diff.toFixed(2), ccy),
              reason: row.reason.trim(),
              status: "Pending HQ Investigation",
            });
          }
          return {
            accountName: b.accountName,
            systemBalance: createMoney(b.systemBalance, ccy),
            countedBalance: createMoney(counted, ccy),
          };
        }),
      };
    }

    const res = openDay(activeBranchId, {
      managerName: "Amir Qureshi (Branch Manager)",
      snapshot,
      variances,
    });
    if (!res.ok) {
      setOpenErr(res.error);
      return;
    }
    toast.success("Day-Start Opening Sign-Off completed", {
      description:
        variances.length > 0
          ? `${variances.length} Opening variance(s) logged as Pending HQ Investigation.`
          : `${branch.label} business day opened.`,
    });
  };

  // S2 Denomination totals & Faraq computation
  const getDenomCount = (ccy: CurrencyCode, locKey: string, denom: number) =>
    Math.max(0, parseInt(denomCounts[`${ccy}:${locKey}:${denom}`] || "0", 10) || 0);

  const computeLocationCounted = (ccy: CurrencyCode, locKey: string): string => {
    let sum = new Decimal(0);
    for (const d of NOTE_DENOMINATIONS[ccy]) {
      const cnt = getDenomCount(ccy, locKey, d);
      sum = sum.add(new Decimal(d).mul(cnt));
    }
    return sum.toFixed(2);
  };

  const fillSystemExact = (
    ccy: CurrencyCode,
    locKey: string,
    targetStr: string,
  ) => {
    let rem = new Decimal(targetStr).toDecimalPlaces(0, Decimal.ROUND_DOWN);
    const patch: Record<string, string> = {};
    for (const d of NOTE_DENOMINATIONS[ccy]) {
      const cnt = rem.div(d).floor().toNumber();
      patch[`${ccy}:${locKey}:${d}`] = String(cnt);
      rem = rem.sub(new Decimal(cnt).mul(d));
    }
    setDenomCounts((prev) => ({ ...prev, ...patch }));
  };

  const closingPreview = useMemo(() => {
    const closingCounts = {} as Record<CurrencyCode, LocationDenomCount[]>;
    const faraqEntries: FaraqEntry[] = [];
    const bankMismatches: BankMismatchItem[] = [];
    const citCarried: CitCarriedItem[] = [];

    for (const ccy of CURRENCY_CODES) {
      const cState = positions[ccy];
      const locs = [
        ...cState.drawers.map((d) => ({
          key: d.id,
          label: d.tellerName,
          system: d.amount.amount,
        })),
        { key: "main_safe", label: "Main Safe", system: cState.mainSafe.amount },
      ];

      closingCounts[ccy] = locs.map((l) => {
        const denoms: Record<number, number> = {};
        let sum = new Decimal(0);
        for (const d of NOTE_DENOMINATIONS[ccy]) {
          const cnt =
            Math.max(
              0,
              parseInt(denomCounts[`${ccy}:${l.key}:${d}`] || "0", 10) || 0,
            );
          denoms[d] = cnt;
          sum = sum.add(new Decimal(d).mul(cnt));
        }
        const countedStr = sum.toFixed(2);
        const diff = new Decimal(countedStr).sub(new Decimal(l.system));
        if (!diff.eq(0)) {
          faraqEntries.push({
            id: `fq-${ccy}-${l.key}`,
            currency: ccy,
            location: l.label,
            systemAmount: createMoney(l.system, ccy),
            countedAmount: createMoney(countedStr, ccy),
            diff: createMoney(diff.toFixed(2), ccy),
            direction: diff.gt(0) ? "Over" : "Short",
            status: "Pending HQ Investigation",
          });
        }
        return {
          locationLabel: l.label,
          denominations: denoms,
          countedTotal: createMoney(countedStr, ccy),
          systemTotal: createMoney(l.system, ccy),
          diff: createMoney(diff.toFixed(2), ccy),
        };
      });

      for (const acc of cState.bankAccounts) {
        const stmtStr =
          bankStmtInputs[`${ccy}:${acc.id}`] ?? acc.usableBankBalance.amount;
        let stmtDec: Decimal;
        try {
          stmtDec = new Decimal(stmtStr || "0");
        } catch {
          stmtDec = new Decimal(acc.usableBankBalance.amount);
        }
        const diff = stmtDec.sub(new Decimal(acc.usableBankBalance.amount));
        if (!diff.eq(0)) {
          bankMismatches.push({
            id: `bm-${ccy}-${acc.id}`,
            currency: ccy,
            accountName: acc.accountName,
            systemBalance: acc.usableBankBalance,
            statementBalance: createMoney(stmtDec.toFixed(2), ccy),
            diff: createMoney(diff.toFixed(2), ccy),
          });
        }
      }

      for (const c of cState.cit.filter((x) => x.status === "In Transit")) {
        citCarried.push({ ref: c.ref, currency: ccy, amount: c.amount });
      }
    }

    return { closingCounts, faraqEntries, bankMismatches, citCarried };
  }, [positions, denomCounts, bankStmtInputs]);

  // "Before you close" warnings
  const warnings = useMemo(() => {
    const pendingWires = wireItems.filter(
      (w) =>
        w.branch === activeBranchId &&
        (w.status === "Pending Wire Dispatch" ||
          w.status === "Returned by Bank — Action Required"),
    ).length;
    const tranchesDueToday = hawalas.filter(
      (h) =>
        h.receivingBranch === activeBranchId &&
        h.tranches.some(
          (t) =>
            deriveHawalaEffectiveStatus(h, activeBranchId) === "Partially Paid" &&
            t.status === "Due Today",
        ),
    ).length;
    const unresolvedEarlierFaraq = history.filter((d) =>
      d.faraqEntries.some((f) => f.status === "Pending HQ Investigation"),
    ).length;

    return {
      pendingWires,
      tranchesDueToday,
      unconfirmedInterBranch: 0,
      unresolvedEarlierFaraq,
    };
  }, [wireItems, hawalas, history, activeBranchId]);

  const finalizeClosing = () => {
    const res = closeDay(activeBranchId, {
      managerName: "Amir Qureshi (Branch Manager)",
      ...closingPreview,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Daily Closing submitted (${res.closedDay.id})`, {
      description: "Print the mandatory A4 Closing Pack ORIGINAL.",
    });
    setPackDayId(res.closedDay.id);
  };

  const historyColumns: ColumnDef<BusinessDayRecord>[] = useMemo(
    () => [
      {
        accessorKey: "id",
        header: "Day ID",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-primary">
            {row.original.id}
          </span>
        ),
      },
      {
        accessorKey: "openingDate",
        header: "Opening Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold">
            {row.original.openingDate}
          </span>
        ),
      },
      {
        accessorKey: "openedAt",
        header: "Opened At",
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.openedAt}</span>
        ),
      },
      {
        accessorKey: "closedAt",
        header: "Closed At",
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.closedAt ?? "—"}
          </span>
        ),
      },
      {
        accessorKey: "durationLabel",
        header: "Duration",
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.durationLabel ?? "—"}
          </span>
        ),
      },
      {
        accessorKey: "openedBy",
        header: "Opened / Closed By",
        cell: ({ row }) => (
          <span className="text-xs">{row.original.closedBy ?? row.original.openedBy}</span>
        ),
      },
      {
        id: "faraq",
        header: "Faraq Summary",
        cell: ({ row }) => {
          const list = row.original.faraqEntries;
          if (list.length === 0) {
            return <span className="text-xs text-muted-foreground">None</span>;
          }
          return (
            <div className="space-y-0.5 text-[11px]">
              {list.map((f) => (
                <div key={f.id}>
                  <span className="font-mono font-medium">
                    {f.currency}: {f.direction.toLowerCase()} {f.diff.amount}
                  </span>
                </div>
              ))}
            </div>
          );
        },
      },
      {
        id: "mismatches",
        header: () => <div className="text-right">Bank Mismatches</div>,
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs">
            {row.original.bankMismatches.length}
          </div>
        ),
      },
      {
        id: "cit",
        header: () => <div className="text-right">CIT Carried</div>,
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs">
            {row.original.citCarried.length}
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => <StatusPill preset={row.original.status} />,
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const d = row.original;
          return (
            <div className="flex justify-end gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs gap-1"
                onClick={() => setPackDayId(d.id)}
              >
                <Printer className="h-3 w-3" />
                Closing Pack
              </Button>
              {isDevQuery && d.status === "Closed — awaiting HQ review" ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => {
                      resolveDayHq(
                        activeBranchId,
                        d.id,
                        true,
                        "HQ Admin (simulated)",
                      );
                      toast.success(`HQ approved ${d.id}`);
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
                      resolveDayHq(
                        activeBranchId,
                        d.id,
                        false,
                        "HQ Admin (simulated)",
                      );
                      toast.info(`HQ rejected ${d.id}`);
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
                    title: `Business Day — ${d.id}`,
                    events: d.timeline,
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
    [isDevQuery, activeBranchId, resolveDayHq],
  );

  const packRetryItems = useMemo(
    () =>
      printRetryQueue.filter(
        (q) =>
          q.branchId === activeBranchId &&
          q.templateTitle === "A4 Daily Closing Pack",
      ),
    [printRetryQueue, activeBranchId],
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="BR-06 — Day-Start Opening & Daily Closing"
          description="Loading business day state and closing history..."
        />
        <Skeleton className="h-28 w-full rounded-lg" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        title="BR-06 — Day-Start Opening & Daily Closing"
        description={`${branch.label} · Irregular business days (no fixed schedule; belongs to opening date across midnight; unopened dates are off days)`}
      />

      {!isManager ? (
        <div className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            Counter Teller view is read-only. Only the Branch Manager can complete Day-Start Opening and Daily Closing.
          </span>
        </div>
      ) : null}

      {/* S1 — MORNING DAY-START OPENING CONFIRMATION */}
      <SectionCard
        title="S1. Morning Day-Start Opening Confirmation"
        description="Verify physical cash locations and branch-owned bank balances across AED, PKR, and SAR before opening."
        actions={
          !currentDay ? (
            <CurrencyTabs value={openCcy} onValueChange={setOpenCcy} />
          ) : undefined
        }
      >
        {showError ? (
          <ErrorState
            title="Unable to load opening confirmation"
            description="Mock error state triggered via ?error=1."
            onRetry={() => setErrorDismissed(true)}
          />
        ) : isEmptyMode ? (
          <EmptyState
            title="No opening data"
            description="Empty mode active (?empty=1)."
          />
        ) : currentDay?.status === "Open" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50/70 px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                <span>
                  Business day opened at {currentDay.openedAt} ({branch.utcOffsetLabel}) by{" "}
                  {currentDay.openedBy}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <StatusPill preset="Open" />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setTimelineTarget({
                      title: `Timeline — ${currentDay.id}`,
                      events: currentDay.timeline,
                    })
                  }
                >
                  Timeline
                </Button>
              </div>
            </div>

            {currentDay.openingVariances.length > 0 ? (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 space-y-1.5 text-xs">
                <p className="font-semibold text-amber-950">
                  Opening Variances Logged (Pending HQ Investigation)
                </p>
                {currentDay.openingVariances.map((v) => (
                  <div key={v.id} className="flex justify-between gap-2">
                    <span>
                      {v.currency} · {v.location} — {v.reason}
                    </span>
                    <StatusPill preset="Pending HQ Investigation" />
                  </div>
                ))}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
              <span>
                Complete Daily Closing for {currentDay.openingDate} first before opening a new business day.
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setOpenErr(
                    `Complete Daily Closing for ${currentDay.openingDate} first.`,
                  )
                }
              >
                Open New Business Day
              </Button>
            </div>
            {openErr ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {openErr}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                All three currencies (AED, PKR, SAR) must be verified. Any difference is logged as an Opening variance (Pending HQ Investigation) without adjusting balances.
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleVerifyAllTab(openCcy)}
              >
                Verify All ({openCcy})
              </Button>
            </div>

            <div className="w-full overflow-x-auto rounded-md border border-border">
              <table className="w-full text-xs">
                <thead className="bg-muted/40 border-b border-border">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">
                      Location / Bank ({openCcy})
                    </th>
                    <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                      System Carried Forward
                    </th>
                    <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                      Counted / Verified
                    </th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">
                      Variance Reason (if diff)
                    </th>
                    <th className="px-3 py-2 text-center font-medium text-muted-foreground">
                      Verified
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {openingRowsByCcy[openCcy].locations.map((l) => {
                    const row = getOpenRow(l.key, l.systemAmount);
                    const hasDiff = !new Decimal(row.counted || "0").eq(
                      new Decimal(l.systemAmount),
                    );
                    return (
                      <tr key={l.key}>
                        <td className="px-3 py-2 font-medium">{l.label}</td>
                        <td className="px-3 py-2 text-right font-mono">
                          {openCcy} {l.systemAmount}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <Input
                            aria-label={`Counted ${openCcy} ${l.label}`}
                            type="number"
                            step="0.01"
                            value={row.counted}
                            disabled={!isManager}
                            onChange={(e) =>
                              setOpenRow(l.key, l.systemAmount, {
                                counted: e.target.value,
                              })
                            }
                            className="h-7 w-32 ml-auto text-right font-mono text-xs"
                          />
                        </td>
                        <td className="px-3 py-2">
                          {hasDiff ? (
                            <div className="space-y-1">
                              <Input
                                aria-label={`Variance reason ${openCcy} ${l.label}`}
                                placeholder="Reason for Opening variance..."
                                value={row.reason}
                                disabled={!isManager}
                                onChange={(e) =>
                                  setOpenRow(l.key, l.systemAmount, {
                                    reason: e.target.value,
                                  })
                                }
                                className="h-7 text-xs"
                              />
                              <StatusPill preset="Opening variance" />
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <Checkbox
                            aria-label={`Verify ${openCcy} ${l.label}`}
                            checked={row.verified}
                            disabled={!isManager}
                            onCheckedChange={(chk) =>
                              setOpenRow(l.key, l.systemAmount, {
                                verified: Boolean(chk),
                              })
                            }
                          />
                        </td>
                      </tr>
                    );
                  })}
                  {openingRowsByCcy[openCcy].banks.map((b) => {
                    const row = getOpenRow(b.key, b.systemBalance);
                    const hasDiff = !new Decimal(row.counted || "0").eq(
                      new Decimal(b.systemBalance),
                    );
                    return (
                      <tr key={b.key} className="bg-muted/10">
                        <td className="px-3 py-2 font-medium">
                          {b.accountName} (Bank)
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          {openCcy} {b.systemBalance}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <Input
                            aria-label={`Counted ${openCcy} ${b.accountName}`}
                            type="number"
                            step="0.01"
                            value={row.counted}
                            disabled={!isManager}
                            onChange={(e) =>
                              setOpenRow(b.key, b.systemBalance, {
                                counted: e.target.value,
                              })
                            }
                            className="h-7 w-32 ml-auto text-right font-mono text-xs"
                          />
                        </td>
                        <td className="px-3 py-2">
                          {hasDiff ? (
                            <div className="space-y-1">
                              <Input
                                aria-label={`Variance reason ${openCcy} ${b.accountName}`}
                                placeholder="Reason for Opening variance..."
                                value={row.reason}
                                disabled={!isManager}
                                onChange={(e) =>
                                  setOpenRow(b.key, b.systemBalance, {
                                    reason: e.target.value,
                                  })
                                }
                                className="h-7 text-xs"
                              />
                              <StatusPill preset="Opening variance" />
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <Checkbox
                            aria-label={`Verify ${openCcy} ${b.accountName}`}
                            checked={row.verified}
                            disabled={!isManager}
                            onCheckedChange={(chk) =>
                              setOpenRow(b.key, b.systemBalance, {
                                verified: Boolean(chk),
                              })
                            }
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {openErr ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {openErr}
              </p>
            ) : null}

            <div className="flex justify-end">
              {isManager ? (
                <Button type="button" onClick={handleOpenSubmit}>
                  Complete Day-Start Opening (Manager PIN)
                </Button>
              ) : (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span tabIndex={0}>
                      <Button type="button" disabled>
                        Complete Day-Start Opening (Manager PIN)
                      </Button>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>
                    Only the Branch Manager can complete this
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
          </div>
        )}
      </SectionCard>

      {/* S2 — EVENING DENOMINATION COUNT & BANK RECONCILIATION */}
      <SectionCard
        title="S2. Evening Denomination Count & Bank Balance Reconciliation"
        description="Count notes per location and reconcile closing bank statement balances. Faraq never adjusts balances automatically."
        actions={
          currentDay?.status === "Open" ? (
            <CurrencyTabs value={closeCcy} onValueChange={setCloseCcy} />
          ) : undefined
        }
      >
        {showError ? (
          <ErrorState
            title="Unable to load closing counts"
            description="Mock error state triggered via ?error=1."
            onRetry={() => setErrorDismissed(true)}
          />
        ) : isEmptyMode || currentDay?.status !== "Open" ? (
          <EmptyState
            title="No business day is open"
            description="Complete Day-Start Opening Confirmation in S1 before closing."
          />
        ) : (
          <div className="space-y-5">
            {/* Denomination Grids per Drawer & Main Safe */}
            <div className="space-y-4">
              {[
                ...positions[closeCcy].drawers.map((d) => ({
                  key: d.id,
                  label: d.tellerName,
                  system: d.amount.amount,
                })),
                {
                  key: "main_safe",
                  label: "Main Safe",
                  system: positions[closeCcy].mainSafe.amount,
                },
              ].map((loc) => {
                const counted = computeLocationCounted(closeCcy, loc.key);
                const diff = new Decimal(counted).sub(new Decimal(loc.system));
                return (
                  <div
                    key={loc.key}
                    className="rounded-lg border border-border p-3.5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3 text-xs">
                        <span className="font-semibold text-foreground">
                          {loc.label} ({closeCcy})
                        </span>
                        <span className="text-muted-foreground">
                          System:{" "}
                          <strong className="font-mono text-foreground">
                            {closeCcy} {loc.system}
                          </strong>
                        </span>
                        <span className="text-muted-foreground">
                          Counted:{" "}
                          <strong className="font-mono text-foreground">
                            {closeCcy} {counted}
                          </strong>
                        </span>
                        <Badge
                          variant={diff.eq(0) ? "outline" : "destructive"}
                          className="font-mono text-[11px]"
                        >
                          {diff.eq(0)
                            ? "Exact Match"
                            : `Faraq (${diff.gt(0) ? "Over" : "Short"}): ${closeCcy} ${diff.toFixed(2)}`}
                        </Badge>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                        disabled={!isManager}
                        onClick={() =>
                          fillSystemExact(closeCcy, loc.key, loc.system)
                        }
                      >
                        Match System
                      </Button>
                    </div>

                    <div className="w-full overflow-x-auto">
                      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 min-w-[480px]">
                        {NOTE_DENOMINATIONS[closeCcy].map((denom) => (
                          <div key={denom} className="space-y-1">
                            <label
                              htmlFor={`denom-${closeCcy}-${loc.key}-${denom}`}
                              className="block text-[11px] font-mono text-muted-foreground"
                            >
                              {closeCcy} {denom}
                            </label>
                            <Input
                              id={`denom-${closeCcy}-${loc.key}-${denom}`}
                              type="number"
                              min="0"
                              value={
                                denomCounts[`${closeCcy}:${loc.key}:${denom}`] ??
                                "0"
                              }
                              disabled={!isManager}
                              onChange={(e) =>
                                setDenomCounts((prev) => ({
                                  ...prev,
                                  [`${closeCcy}:${loc.key}:${denom}`]:
                                    e.target.value,
                                }))
                              }
                              className="h-7 text-xs font-mono"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Damaged Bucket & Open CIT (Carried forward cleanly) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="rounded-md border border-border p-3 space-y-1.5">
                <p className="font-semibold">
                  Damaged / Restricted Bucket ({closeCcy}) — Info Only
                </p>
                <p className="text-muted-foreground">
                  {positions[closeCcy].damagedBucket.length} quarantined item(s) carried separately.
                </p>
              </div>
              <div className="rounded-md border border-border p-3 space-y-1.5">
                <p className="font-semibold">
                  Open CIT Items ({closeCcy}) — Carried Forward Cleanly
                </p>
                {positions[closeCcy].cit.filter((c) => c.status === "In Transit")
                  .length === 0 ? (
                  <p className="text-muted-foreground">No open CIT items.</p>
                ) : (
                  positions[closeCcy].cit
                    .filter((c) => c.status === "In Transit")
                    .map((c) => (
                      <div key={c.id} className="flex justify-between font-mono">
                        <span>{c.ref} (carried cleanly)</span>
                        <span>{formatMoney(c.amount)}</span>
                      </div>
                    ))
                )}
              </div>
            </div>

            {/* Bank Balance Reconciliation */}
            <div className="space-y-2">
              <p className="text-xs font-semibold">
                Bank Balance Reconciliation ({closeCcy} — Separate from Cash)
              </p>
              <div className="w-full overflow-x-auto rounded-md border border-border">
                <table className="w-full text-xs">
                  <thead className="bg-muted/40 border-b border-border">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium text-muted-foreground">
                        Account
                      </th>
                      <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                        System Usable Balance
                      </th>
                      <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                        Closing Statement Balance
                      </th>
                      <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                        Status / Difference
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {positions[closeCcy].bankAccounts.map((acc) => {
                      const stmt =
                        bankStmtInputs[`${closeCcy}:${acc.id}`] ??
                        acc.usableBankBalance.amount;
                      let diff = new Decimal(0);
                      try {
                        diff = new Decimal(stmt || "0").sub(
                          new Decimal(acc.usableBankBalance.amount),
                        );
                      } catch {
                        diff = new Decimal(0);
                      }
                      return (
                        <tr key={acc.id}>
                          <td className="px-3 py-2 font-medium">
                            {acc.accountName}
                          </td>
                          <td className="px-3 py-2 text-right font-mono">
                            {formatMoney(acc.usableBankBalance)}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Input
                              aria-label={`Statement balance ${closeCcy} ${acc.accountName}`}
                              type="number"
                              step="0.01"
                              value={stmt}
                              disabled={!isManager}
                              onChange={(e) =>
                                setBankStmtInputs((prev) => ({
                                  ...prev,
                                  [`${closeCcy}:${acc.id}`]: e.target.value,
                                }))
                              }
                              className="h-7 w-36 ml-auto text-right font-mono text-xs"
                            />
                          </td>
                          <td className="px-3 py-2 text-right">
                            {diff.eq(0) ? (
                              <span className="text-emerald-700 font-medium">
                                Matched
                              </span>
                            ) : (
                              <span className="text-amber-800 font-medium font-mono">
                                Statement mismatch ({closeCcy} {diff.toFixed(2)})
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Faraq Summary */}
            {closingPreview.faraqEntries.length > 0 ? (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 space-y-1 text-xs">
                <p className="font-semibold text-amber-950">
                  Faraq Summary (Logged as Pending HQ Investigation — No Balance Auto-Adjust)
                </p>
                {closingPreview.faraqEntries.map((f) => (
                  <div key={f.id} className="flex justify-between">
                    <span>
                      {f.currency} · {f.location} ({f.direction})
                    </span>
                    <span className="font-mono font-semibold">
                      {formatMoney(f.diff)} — Pending HQ Investigation
                    </span>
                  </div>
                ))}
              </div>
            ) : null}

            {/* Before You Close Warnings */}
            <div className="rounded-md border border-border bg-muted/20 p-3.5 space-y-1.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                <AlertTriangle className="h-4 w-4 text-amber-700" />
                <span>Before you close (Warnings only — never block closing)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-muted-foreground">
                <span>Pending / Returned Wires: {warnings.pendingWires}</span>
                <span>Tranches Due Today: {warnings.tranchesDueToday}</span>
                <span>
                  Unconfirmed Inter-Branch: {warnings.unconfirmedInterBranch}
                </span>
                <span>
                  Unresolved Earlier Faraq: {warnings.unresolvedEarlierFaraq}
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              {isManager ? (
                <Button type="button" onClick={() => setClosePinOpen(true)}>
                  Complete Daily Closing (Manager PIN)
                </Button>
              ) : (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span tabIndex={0}>
                      <Button type="button" disabled>
                        Complete Daily Closing (Manager PIN)
                      </Button>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>
                    Only the Branch Manager can complete this
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
          </div>
        )}
      </SectionCard>

      {/* S3 — CLOSING HISTORY & A4 CLOSING PACK */}
      <SectionCard
        title="S3. Closing History & A4 Closing Pack Print"
        description="Closed days remain under their opening calendar date even if closed after local midnight. Off days have no row."
      >
        {showError ? (
          <ErrorState
            title="Unable to load closing history"
            description="Mock error state triggered via ?error=1."
            onRetry={() => setErrorDismissed(true)}
          />
        ) : isEmptyMode || history.length === 0 ? (
          <EmptyState
            title="No closing history"
            description="No closed business days recorded."
          />
        ) : (
          <div className="space-y-4">
            <div className="w-full max-w-full overflow-x-auto">
              <DataTable columns={historyColumns} data={history} />
            </div>

            {packRetryItems.length > 0 ? (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 space-y-2 text-xs">
                <p className="font-semibold text-amber-950">
                  A4 Closing Pack Print Retry Queue
                </p>
                {packRetryItems.map((q) => (
                  <div
                    key={q.id}
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span>
                      {q.ref} · {q.templateTitle} — <strong>{q.status}</strong>
                    </span>
                    {q.status === "Pending Retry" ? (
                      <div className="flex gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => setReissueTargetId(q.id)}
                        >
                          Reissue ORIGINAL (Manager PIN)
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            escalateQueueToHq(q.id);
                            toast.info("Escalated to HQ Backup Approver");
                          }}
                        >
                          Escalate to HQ Backup
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </SectionCard>

      <PinPrompt
        open={openPinOpen}
        onOpenChange={setOpenPinOpen}
        variant="Manager PIN"
        title="Authorize Day-Start Opening"
        reason="Manager PIN required to open business day and generate Start-of-Day Summary."
        onVerified={finalizeOpening}
      />

      <PinPrompt
        open={closePinOpen}
        onOpenChange={setClosePinOpen}
        variant="Manager PIN"
        title="Authorize Daily Closing"
        reason="Manager PIN required to close the business day and generate the A4 Closing Pack."
        onVerified={finalizeClosing}
      />

      <ClosingPackDialog day={packDay} onClose={() => setPackDayId(null)} />

      {/* Print Retry Reissue Reason + Manager PIN */}
      {reissueTargetId ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-border bg-card p-4 space-y-3 shadow-lg">
            <p className="text-sm font-semibold">
              Reissue A4 Closing Pack ORIGINAL
            </p>
            <Input
              aria-label="Reissue reason"
              placeholder="Mandatory reason for ORIGINAL reissue..."
              value={reissueReason}
              onChange={(e) => setReissueReason(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setReissueTargetId(null);
                  setReissueReason("");
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  if (!reissueReason.trim()) {
                    toast.error("Reason is required.");
                    return;
                  }
                  setReissuePinOpen(true);
                }}
              >
                Confirm (Manager PIN)
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <PinPrompt
        open={reissuePinOpen}
        onOpenChange={setReissuePinOpen}
        variant="Manager PIN"
        title="Authorize ORIGINAL Reissue"
        reason="Manager PIN required to reissue A4 Closing Pack ORIGINAL."
        onVerified={() => {
          if (reissueTargetId) {
            const item = printRetryQueue.find((q) => q.id === reissueTargetId);
            reissueFromQueue(reissueTargetId, reissueReason.trim());
            if (item) markPackOriginalPrinted(activeBranchId, item.ref);
            toast.success("ORIGINAL reissued from Print Retry Queue");
          }
          setReissueTargetId(null);
          setReissueReason("");
        }}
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
