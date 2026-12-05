import { create } from "zustand";
import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import {
  buildInitialBusinessDays,
  type BankMismatchItem,
  type BusinessDayRecord,
  type CitCarriedItem,
  type FaraqEntry,
  type LocationDenomCount,
  type OpeningCurrencySnapshot,
  type OpeningVarianceItem,
} from "@/mock/business-days";
import { getBranchNowLabel, getBranchTodayIso } from "@/mock/loans";

export type {
  BankMismatchItem,
  BusinessDayRecord,
  CitCarriedItem,
  FaraqEntry,
  LocationDenomCount,
  OpeningCurrencySnapshot,
  OpeningVarianceItem,
};

function formatDuration(startMs: number, endMs: number): string {
  const mins = Math.max(1, Math.round((endMs - startMs) / 60_000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

interface BusinessDayState {
  currentDayByBranch: Record<BranchId, BusinessDayRecord | null>;
  historyByBranch: Record<BranchId, BusinessDayRecord[]>;

  openDay: (
    branchId: BranchId,
    payload: {
      managerName: string;
      snapshot: Record<CurrencyCode, OpeningCurrencySnapshot>;
      variances: OpeningVarianceItem[];
    },
  ) =>
    | { ok: true; day: BusinessDayRecord }
    | { ok: false; error: string };

  closeDay: (
    branchId: BranchId,
    payload: {
      managerName: string;
      closingCounts: Record<CurrencyCode, LocationDenomCount[]>;
      faraqEntries: FaraqEntry[];
      bankMismatches: BankMismatchItem[];
      citCarried: CitCarriedItem[];
    },
  ) =>
    | { ok: true; closedDay: BusinessDayRecord }
    | { ok: false; error: string };

  markPackOriginalPrinted: (branchId: BranchId, dayId: string) => void;
  classifyFaraqHq: (
    branchId: BranchId,
    dayId: string,
    itemId: string,
    classification: string,
    reason: string,
    actor: string,
  ) => void;
  resolveDayHq: (
    branchId: BranchId,
    dayId: string,
    approved: boolean,
    actor: string,
  ) => void;
  setPendingForDev: (branchId: BranchId) => void;
  forceOpenForDev: (branchId: BranchId) => void;
}

const INITIAL = buildInitialBusinessDays();

export const useBusinessDayStore = create<BusinessDayState>((set, get) => ({
  currentDayByBranch: INITIAL.currentDayByBranch,
  historyByBranch: INITIAL.historyByBranch,

  openDay: (branchId, { managerName, snapshot, variances }) => {
    const existingOpen = get().currentDayByBranch[branchId];
    if (existingOpen && existingOpen.status === "Open") {
      return {
        ok: false,
        error: `Complete Daily Closing for ${existingOpen.openingDate} first.`,
      };
    }

    const prefix =
      branchId === "UAE" ? "UAE" : branchId === "Pakistan" ? "PAK" : "KSA";
    const seq = 108 + get().historyByBranch[branchId].length;
    const id = `BD-${prefix}-${seq}`;
    const openedAt = getBranchNowLabel(branchId);
    const openingDate = getBranchTodayIso(branchId);
    const openedAtMs = Date.now();

    const created: BusinessDayRecord = {
      id,
      branch: branchId,
      openingDate,
      openedAt,
      openedAtMs,
      openedBy: managerName,
      status: "Open",
      packOriginalPrinted: false,
      summaryGenerated: true,
      openingVariances: variances,
      faraqEntries: [],
      bankMismatches: [],
      citCarried: [],
      openingSnapshot: snapshot,
      timeline: [
        {
          id: `${id}-open-${openedAtMs}`,
          timestamp: openedAt,
          actor: managerName,
          title: "Day-Start Opening Sign-Off Completed",
          detail:
            variances.length > 0
              ? `Opened with ${variances.length} Opening variance(s) logged as Pending HQ Investigation. Start-of-Day Summary generated once.`
              : "All physical & bank positions verified. Start-of-Day Summary generated once.",
          status: variances.length > 0 ? "Pending" : "Completed",
        },
      ],
    };

    set((state) => ({
      currentDayByBranch: {
        ...state.currentDayByBranch,
        [branchId]: created,
      },
    }));

    return { ok: true, day: created };
  },

  closeDay: (
    branchId,
    { managerName, closingCounts, faraqEntries, bankMismatches, citCarried },
  ) => {
    const cur = get().currentDayByBranch[branchId];
    if (!cur || cur.status !== "Open") {
      return { ok: false, error: "No business day is currently open." };
    }

    const closedAt = getBranchNowLabel(branchId);
    const closedAtMs = Date.now();
    const durationLabel = formatDuration(cur.openedAtMs, closedAtMs);

    const closedDay: BusinessDayRecord = {
      ...cur,
      closedAt,
      closedAtMs,
      closedBy: managerName,
      durationLabel,
      status: "Closed — Closing Pack print pending",
      closingCounts,
      faraqEntries,
      bankMismatches,
      citCarried,
      timeline: [
        ...cur.timeline,
        {
          id: `${cur.id}-close-${closedAtMs}`,
          timestamp: closedAt,
          actor: managerName,
          title: "Daily Closing Submitted (Manager PIN)",
          detail: `${faraqEntries.length} Faraq, ${bankMismatches.length} bank mismatch(es), ${citCarried.length} CIT carried. A4 Closing Pack ORIGINAL print pending.`,
          status: "Pending",
        },
      ],
    };

    set((state) => ({
      currentDayByBranch: {
        ...state.currentDayByBranch,
        [branchId]: null,
      },
      historyByBranch: {
        ...state.historyByBranch,
        [branchId]: [closedDay, ...state.historyByBranch[branchId]],
      },
    }));

    return { ok: true, closedDay };
  },

  markPackOriginalPrinted: (branchId, dayId) => {
    const ts = getBranchNowLabel(branchId);
    set((state) => ({
      historyByBranch: {
        ...state.historyByBranch,
        [branchId]: state.historyByBranch[branchId].map((d) => {
          if (d.id !== dayId) return d;
          const nextStatus =
            d.status === "Closed — Closing Pack print pending"
              ? "Closed — awaiting HQ review"
              : d.status;
          return {
            ...d,
            packOriginalPrinted: true,
            status: nextStatus,
            timeline: [
              ...d.timeline,
              {
                id: `${d.id}-pack-${Date.now()}`,
                timestamp: ts,
                actor: d.closedBy ?? "Branch Manager",
                title: "A4 Closing Pack ORIGINAL Printed",
                detail: "Day submitted for HQ review.",
                status: "Completed",
              },
            ],
          };
        }),
      },
    }));
  },

  classifyFaraqHq: (branchId, dayId, itemId, classification, reason, actor) => {
    const ts = getBranchNowLabel(branchId);
    const updateDays = (days: BusinessDayRecord[]) =>
      days.map((d) => {
        if (d.id !== dayId) return d;
        return {
          ...d,
          faraqEntries: d.faraqEntries.map((f) =>
            f.id === itemId
              ? {
                  ...f,
                  status: "Resolved" as const,
                  classification,
                  hqReason: reason.trim(),
                  resolvedBy: actor,
                }
              : f,
          ),
          openingVariances: d.openingVariances.map((v) =>
            v.id === itemId
              ? {
                  ...v,
                  status: "Resolved" as const,
                  classification,
                  hqReason: reason.trim(),
                  resolvedBy: actor,
                }
              : v,
          ),
          timeline: [
            ...d.timeline,
            {
              id: `${d.id}-faraq-${Date.now()}`,
              timestamp: ts,
              actor,
              title: `Faraq / Variance Classified: ${classification}`,
              detail: `${reason.trim()} (Audited classification — physical cash balance unchanged).`,
              status: "Completed" as const,
            },
          ],
        };
      });
    set((state) => {
      const cur = state.currentDayByBranch[branchId];
      return {
        currentDayByBranch: {
          ...state.currentDayByBranch,
          [branchId]: cur && cur.id === dayId ? updateDays([cur])[0] : cur,
        },
        historyByBranch: {
          ...state.historyByBranch,
          [branchId]: updateDays(state.historyByBranch[branchId]),
        },
      };
    });
  },

  resolveDayHq: (branchId, dayId, approved, actor) => {
    const ts = getBranchNowLabel(branchId);
    set((state) => ({
      historyByBranch: {
        ...state.historyByBranch,
        [branchId]: state.historyByBranch[branchId].map((d) => {
          if (d.id !== dayId) return d;
          return {
            ...d,
            status: "Closed",
            lockedByHq: approved,
            lockedBy: approved ? actor : d.lockedBy,
            faraqEntries: d.faraqEntries.map((f) => ({
              ...f,
              status: approved ? "Resolved" : f.status,
            })),
            timeline: [
              ...d.timeline,
              {
                id: `${d.id}-hq-${Date.now()}`,
                timestamp: ts,
                actor,
                title: "HQ decision (simulated)",
                detail: approved
                  ? "Daily closing and Faraq investigation approved by HQ."
                  : "HQ flagged closing for follow-up.",
                status: approved ? "Completed" : "Pending",
              },
            ],
          };
        }),
      },
    }));
  },

  setPendingForDev: (branchId) => {
    set((state) => ({
      currentDayByBranch: {
        ...state.currentDayByBranch,
        [branchId]: null,
      },
    }));
  },

  forceOpenForDev: (branchId) => {
    const existing = get().currentDayByBranch[branchId];
    if (existing && existing.status === "Open") return;
    const prefix =
      branchId === "UAE" ? "UAE" : branchId === "Pakistan" ? "PAK" : "KSA";
    const seq = 108 + get().historyByBranch[branchId].length;
    const openedAt = getBranchNowLabel(branchId);
    const openingDate = getBranchTodayIso(branchId);
    set((state) => ({
      currentDayByBranch: {
        ...state.currentDayByBranch,
        [branchId]: {
          id: `BD-${prefix}-${seq}`,
          branch: branchId,
          openingDate,
          openedAt,
          openedAtMs: Date.now(),
          openedBy: "Amir Qureshi (Branch Manager)",
          status: "Open",
          packOriginalPrinted: false,
          summaryGenerated: true,
          openingVariances: [],
          faraqEntries: [],
          bankMismatches: [],
          citCarried: [],
          timeline: [
            {
              id: `bd-${prefix}-${seq}-dev`,
              timestamp: openedAt,
              actor: "Amir Qureshi (Branch Manager)",
              title: "Day-Start Opening Sign-Off Completed",
              detail: "Opened via dev/dashboard sign-off.",
              status: "Completed",
            },
          ],
        },
      },
    }));
  },
}));
