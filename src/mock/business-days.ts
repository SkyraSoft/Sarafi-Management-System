import type { TimelineEvent } from "@/components/sarafi";
import { BRANCH_IDS, type BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { createMoney, type Money } from "@/lib/money";
import { getBranchTodayIso, offsetDateIso } from "./loans";

export type BusinessDayStatus =
  | "Open"
  | "Closed — Closing Pack print pending"
  | "Closed — awaiting HQ review"
  | "Closed";

export interface OpeningVarianceItem {
  id: string;
  currency: CurrencyCode;
  location: string;
  systemAmount: Money;
  countedAmount: Money;
  diff: Money;
  reason: string;
  status: "Pending HQ Investigation" | "Resolved";
  classification?: string;
  hqReason?: string;
  resolvedBy?: string;
}

export interface FaraqEntry {
  id: string;
  currency: CurrencyCode;
  location: string;
  systemAmount: Money;
  countedAmount: Money;
  diff: Money;
  direction: "Over" | "Short";
  status: "Pending HQ Investigation" | "Resolved";
  classification?: string;
  hqReason?: string;
  resolvedBy?: string;
}

export interface BankMismatchItem {
  id: string;
  currency: CurrencyCode;
  accountName: string;
  systemBalance: Money;
  statementBalance: Money;
  diff: Money;
}

export interface CitCarriedItem {
  ref: string;
  currency: CurrencyCode;
  amount: Money;
}

export interface OpeningCurrencySnapshot {
  locations: Array<{
    label: string;
    systemAmount: Money;
    countedAmount: Money;
  }>;
  banks: Array<{
    accountName: string;
    systemBalance: Money;
    countedBalance: Money;
  }>;
}

export interface LocationDenomCount {
  locationLabel: string;
  denominations: Record<number, number>;
  countedTotal: Money;
  systemTotal: Money;
  diff: Money;
}

export interface BusinessDayRecord {
  id: string;
  branch: BranchId;
  openingDate: string;
  openedAt: string;
  openedAtMs: number;
  openedBy: string;
  closedAt?: string;
  closedAtMs?: number;
  closedBy?: string;
  durationLabel?: string;
  status: BusinessDayStatus;
  packOriginalPrinted: boolean;
  summaryGenerated: boolean;
  openingVariances: OpeningVarianceItem[];
  faraqEntries: FaraqEntry[];
  bankMismatches: BankMismatchItem[];
  citCarried: CitCarriedItem[];
  openingSnapshot?: Record<CurrencyCode, OpeningCurrencySnapshot>;
  closingCounts?: Record<CurrencyCode, LocationDenomCount[]>;
  lockedByHq?: boolean;
  lockedBy?: string;
  timeline: TimelineEvent[];
}

function buildBranchHistory(branch: BranchId): BusinessDayRecord[] {
  const prefix = branch === "UAE" ? "UAE" : branch === "Pakistan" ? "PAK" : "KSA";
  const primary: CurrencyCode =
    branch === "UAE" ? "AED" : branch === "Pakistan" ? "PKR" : "SAR";
  const now = Date.now();

  // Irregular calendar-date offsets: -1, -3 (opened 20:00, closed 02:30 next calendar date),
  // -4 (Faraq), -6 (open CIT carried), -8, -10 (off-day gaps on -2, -5, -7, -9).
  const d1 = offsetDateIso(branch, -1);
  const d2 = offsetDateIso(branch, -2);
  const d3 = offsetDateIso(branch, -3);
  const d4 = offsetDateIso(branch, -4);
  const d6 = offsetDateIso(branch, -6);
  const d8 = offsetDateIso(branch, -8);
  const d10 = offsetDateIso(branch, -10);

  return [
    {
      id: `BD-${prefix}-106`,
      branch,
      openingDate: d1,
      openedAt: `${d1} 07:10`,
      openedAtMs: now - 86_400_000,
      openedBy: "Amir Qureshi (Branch Manager)",
      closedAt: `${d1} 15:40`,
      closedAtMs: now - 55_800_000,
      closedBy: "Amir Qureshi (Branch Manager)",
      durationLabel: "8h 30m",
      status: "Closed",
      packOriginalPrinted: true,
      summaryGenerated: true,
      openingVariances: [],
      faraqEntries: [],
      bankMismatches: [],
      citCarried: [],
      timeline: [
        {
          id: `bd-${prefix}-106-1`,
          timestamp: `${d1} 07:10`,
          actor: "Amir Qureshi",
          title: "Day-Start Opening Sign-Off",
          detail: "All physical and bank balances verified.",
          status: "Completed",
        },
        {
          id: `bd-${prefix}-106-2`,
          timestamp: `${d1} 15:40`,
          actor: "Amir Qureshi",
          title: "Daily Closing & A4 Pack Printed (ORIGINAL)",
          detail: "Closed cleanly with zero Faraq.",
          status: "Completed",
        },
      ],
    },
    {
      id: `BD-${prefix}-105`,
      branch,
      openingDate: d3,
      openedAt: `${d3} 20:00`,
      openedAtMs: now - 3 * 86_400_000,
      openedBy: "Amir Qureshi (Branch Manager)",
      closedAt: `${d2} 02:30`,
      closedAtMs: now - 3 * 86_400_000 + 23_400_000,
      closedBy: "Amir Qureshi (Branch Manager)",
      durationLabel: "6h 30m",
      status: "Closed",
      packOriginalPrinted: true,
      summaryGenerated: true,
      openingVariances: [],
      faraqEntries: [],
      bankMismatches: [],
      citCarried: [],
      timeline: [
        {
          id: `bd-${prefix}-105-1`,
          timestamp: `${d3} 20:00`,
          actor: "Amir Qureshi",
          title: "Late Evening Business Day Opened",
          detail: `Remains under opening date ${d3} across local midnight.`,
          status: "Completed",
        },
        {
          id: `bd-${prefix}-105-2`,
          timestamp: `${d2} 02:30`,
          actor: "Amir Qureshi",
          title: "Closed After Midnight",
          detail: `Closed at ${d2} 02:30; recorded under opening date ${d3}.`,
          status: "Completed",
        },
      ],
    },
    {
      id: `BD-${prefix}-104`,
      branch,
      openingDate: d4,
      openedAt: `${d4} 11:00`,
      openedAtMs: now - 4 * 86_400_000,
      openedBy: "Amir Qureshi (Branch Manager)",
      closedAt: `${d4} 19:20`,
      closedAtMs: now - 4 * 86_400_000 + 30_000_000,
      closedBy: "Amir Qureshi (Branch Manager)",
      durationLabel: "8h 20m",
      status: "Closed — awaiting HQ review",
      packOriginalPrinted: true,
      summaryGenerated: true,
      openingVariances: [],
      faraqEntries: [
        {
          id: `fq-${prefix}-104`,
          currency: primary,
          location: "Drawer 1 (Counter A)",
          systemAmount: createMoney("10000.00", primary),
          countedAmount: createMoney("9900.00", primary),
          diff: createMoney("-100.00", primary),
          direction: "Short",
          status: "Pending HQ Investigation",
        },
      ],
      bankMismatches: [],
      citCarried: [],
      timeline: [
        {
          id: `bd-${prefix}-104-1`,
          timestamp: `${d4} 19:20`,
          actor: "Amir Qureshi",
          title: "Daily Closing with Faraq",
          detail: `${primary} short 100.00 logged as Pending HQ Investigation.`,
          status: "Pending",
        },
      ],
    },
    {
      id: `BD-${prefix}-103`,
      branch,
      openingDate: d6,
      openedAt: `${d6} 08:45`,
      openedAtMs: now - 6 * 86_400_000,
      openedBy: "Amir Qureshi (Branch Manager)",
      closedAt: `${d6} 17:15`,
      closedAtMs: now - 6 * 86_400_000 + 30_600_000,
      closedBy: "Amir Qureshi (Branch Manager)",
      durationLabel: "8h 30m",
      status: "Closed",
      packOriginalPrinted: true,
      summaryGenerated: true,
      openingVariances: [],
      faraqEntries: [],
      bankMismatches: [],
      citCarried: [
        {
          ref: `CIT-${prefix}-${primary}-312`,
          currency: primary,
          amount: createMoney(primary === "PKR" ? "2000000.00" : "50000.00", primary),
        },
      ],
      timeline: [
        {
          id: `bd-${prefix}-103-1`,
          timestamp: `${d6} 17:15`,
          actor: "Amir Qureshi",
          title: "Closed with Open CIT Carried",
          detail: "Open CIT item carried forward cleanly without variance.",
          status: "Completed",
        },
      ],
    },
    {
      id: `BD-${prefix}-102`,
      branch,
      openingDate: d8,
      openedAt: `${d8} 09:30`,
      openedAtMs: now - 8 * 86_400_000,
      openedBy: "Amir Qureshi (Branch Manager)",
      closedAt: `${d8} 18:05`,
      closedAtMs: now - 8 * 86_400_000 + 30_900_000,
      closedBy: "Amir Qureshi (Branch Manager)",
      durationLabel: "8h 35m",
      status: "Closed",
      packOriginalPrinted: true,
      summaryGenerated: true,
      openingVariances: [],
      faraqEntries: [],
      bankMismatches: [
        {
          id: `bm-${prefix}-102`,
          currency: primary,
          accountName: "Branch Bank Account 1",
          systemBalance: createMoney("50000.00", primary),
          statementBalance: createMoney("49750.00", primary),
          diff: createMoney("-250.00", primary),
        },
      ],
      citCarried: [],
      timeline: [
        {
          id: `bd-${prefix}-102-1`,
          timestamp: `${d8} 18:05`,
          actor: "Amir Qureshi",
          title: "Closed with Statement Mismatch",
          detail: "Bank statement mismatch logged (-250.00) without adjusting system balance.",
          status: "Completed",
        },
      ],
    },
    {
      id: `BD-${prefix}-101`,
      branch,
      openingDate: d10,
      openedAt: `${d10} 10:15`,
      openedAtMs: now - 10 * 86_400_000,
      openedBy: "Amir Qureshi (Branch Manager)",
      closedAt: `${d10} 16:45`,
      closedAtMs: now - 10 * 86_400_000 + 23_400_000,
      closedBy: "Amir Qureshi (Branch Manager)",
      durationLabel: "6h 30m",
      status: "Closed",
      packOriginalPrinted: true,
      summaryGenerated: true,
      openingVariances: [],
      faraqEntries: [],
      bankMismatches: [],
      citCarried: [],
      timeline: [
        {
          id: `bd-${prefix}-101-1`,
          timestamp: `${d10} 16:45`,
          actor: "Amir Qureshi",
          title: "Daily Closing Completed",
          detail: "Closed cleanly.",
          status: "Completed",
        },
      ],
    },
  ];
}

export function buildInitialBusinessDays(): {
  currentDayByBranch: Record<BranchId, BusinessDayRecord | null>;
  historyByBranch: Record<BranchId, BusinessDayRecord[]>;
} {
  const historyByBranch = {} as Record<BranchId, BusinessDayRecord[]>;
  const currentDayByBranch = {} as Record<BranchId, BusinessDayRecord | null>;
  const now = Date.now();

  for (const b of BRANCH_IDS) {
    historyByBranch[b] = buildBranchHistory(b);
    const todayIso = getBranchTodayIso(b);
    const prefix = b === "UAE" ? "UAE" : b === "Pakistan" ? "PAK" : "KSA";

    if (b === "Pakistan") {
      // Pakistan starts pending Day-Start Opening Sign-Off
      currentDayByBranch[b] = null;
    } else {
      const openedAt = `${todayIso} 08:15`;
      currentDayByBranch[b] = {
        id: `BD-${prefix}-107`,
        branch: b,
        openingDate: todayIso,
        openedAt,
        openedAtMs: now - 300_000,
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
            id: `bd-${prefix}-107-open`,
            timestamp: openedAt,
            actor: "Amir Qureshi (Branch Manager)",
            title: "Day-Start Opening Sign-Off Completed",
            detail: "Start-of-Day Summary generated once for this business day.",
            status: "Completed",
          },
        ],
      };
    }
  }

  return { currentDayByBranch, historyByBranch };
}
