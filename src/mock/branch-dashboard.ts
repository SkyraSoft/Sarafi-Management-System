import Decimal from "decimal.js";
import type { StatusPreset, TimeframeOption } from "@/components/sarafi";
import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { addMoney, createMoney, type Money } from "@/lib/money";

export type FlowDirection = "incoming" | "outgoing";

export interface FlowTransactionItem {
  id: string;
  time: string;
  reference: string;
  customer: string;
  type: string;
  amount: Money;
}

export interface FlowCardData {
  id: string;
  title: string;
  currency: CurrencyCode;
  direction: FlowDirection;
  total: Money;
  transactions: FlowTransactionItem[];
}

export interface QueueCardData {
  id: string;
  title: string;
  count: number;
  subtitle: string;
  to: "/branch/ledgers" | "/branch/transfers" | "/branch/faxes";
}

export interface DrawerCashLocation {
  id: string;
  tellerName: string;
  amount: Money;
}

export interface BranchBankAccountPosition {
  id: string;
  accountName: string;
  usableBankBalance: Money;
}

export interface CurrencyPosition {
  currency: CurrencyCode;
  drawers: DrawerCashLocation[];
  mainSafe: Money;
  damagedBucket: Money;
  cit: Money;
  usablePhysicalCash: Money;
  bankAccounts: BranchBankAccountPosition[];
}

export interface StartOfDayItem {
  id: string;
  reference: string;
  title: string;
  counterparty: string;
  amount: Money;
  status: StatusPreset;
  carriedFromOffDay?: boolean;
}

export interface UrgentAlertItem {
  id: string;
  category:
    | "Day-Start Opening Sign-Off"
    | "Overdue Loans/Dues"
    | "Liquidity Replenishment Needed"
    | "Overdue Blocks";
  title: string;
  detail: string;
  status: StatusPreset;
}

export interface BranchStartOfDayData {
  collectToday: StartOfDayItem[];
  payToday: StartOfDayItem[];
  customerFulfilmentDueToday: StartOfDayItem[];
  operationalFollowUpsDueToday: StartOfDayItem[];
  urgentAlerts: UrgentAlertItem[];
}

const TIMEFRAME_MULTIPLIER: Record<TimeframeOption, string> = {
  Today: "1",
  Yesterday: "0.85",
  "This Week": "4.2",
  "This Month": "16.5",
  "This Quarter": "42",
  "This Year": "125",
  "All Records": "210",
  "Custom Date": "0.65",
  "Custom Duration": "3.1",
};

interface BaseFlowSeed {
  incomingAED: string;
  outgoingAED: string;
  incomingPKR: string;
  outgoingPKR: string;
  incomingSAR: string;
  outgoingSAR: string;
}

const BRANCH_FLOW_SEEDS: Record<BranchId, BaseFlowSeed> = {
  UAE: {
    incomingAED: "145000.00",
    outgoingAED: "92500.00",
    incomingPKR: "850000.00",
    outgoingPKR: "420000.00",
    incomingSAR: "38000.00",
    outgoingSAR: "21500.00",
  },
  Pakistan: {
    incomingAED: "42000.00",
    outgoingAED: "19500.00",
    incomingPKR: "4650000.00",
    outgoingPKR: "3180000.00",
    incomingSAR: "27500.00",
    outgoingSAR: "14000.00",
  },
  KSA: {
    incomingAED: "55000.00",
    outgoingAED: "31000.00",
    incomingPKR: "1200000.00",
    outgoingPKR: "640000.00",
    incomingSAR: "198000.00",
    outgoingSAR: "134500.00",
  },
};

function scaleAmount(base: string, multiplier: string): string {
  return new Decimal(base).mul(new Decimal(multiplier)).toFixed(2);
}

function buildMockFlowTransactions(
  branchId: BranchId,
  currency: CurrencyCode,
  direction: FlowDirection,
  total: Money,
): FlowTransactionItem[] {
  const half = new Decimal(total.amount).div(2).toFixed(2);
  const third = new Decimal(total.amount).div(3).toFixed(2);
  const remainder = new Decimal(total.amount)
    .sub(new Decimal(half))
    .sub(new Decimal(third))
    .toFixed(2);

  const prefix = branchId === "UAE" ? "DXB" : branchId === "Pakistan" ? "LHE" : "RUH";
  const dirCode = direction === "incoming" ? "IN" : "OUT";
  const typeA = direction === "incoming" ? "Cash Deposit" : "Cash Withdrawal";
  const typeB = direction === "incoming" ? "Bank Wire In" : "Manual Bank Wire";
  const typeC = direction === "incoming" ? "Walk-In Swap In" : "Hawala Payout";

  return [
    {
      id: `${prefix}-${currency}-${dirCode}-1`,
      time: "09:25",
      reference: `${prefix}-${currency}-101`,
      customer: "Al-Mansoor Trading LLC",
      type: typeA,
      amount: createMoney(half, currency),
    },
    {
      id: `${prefix}-${currency}-${dirCode}-2`,
      time: "11:10",
      reference: `${prefix}-${currency}-102`,
      customer: "Tariq Mahmood",
      type: typeB,
      amount: createMoney(third, currency),
    },
    {
      id: `${prefix}-${currency}-${dirCode}-3`,
      time: "13:45",
      reference: `${prefix}-${currency}-103`,
      customer: "Noor Al-Fajr Est.",
      type: typeC,
      amount: createMoney(remainder, currency),
    },
  ];
}

export function getBranchFlowCards(
  branchId: BranchId,
  timeframe: TimeframeOption,
): FlowCardData[] {
  const seed = BRANCH_FLOW_SEEDS[branchId];
  const mult = TIMEFRAME_MULTIPLIER[timeframe];

  const defs: Array<{
    id: string;
    title: string;
    currency: CurrencyCode;
    direction: FlowDirection;
    base: string;
  }> = [
    {
      id: "in-aed",
      title: "Local Incoming AED",
      currency: "AED",
      direction: "incoming",
      base: seed.incomingAED,
    },
    {
      id: "out-aed",
      title: "Local Outgoing AED",
      currency: "AED",
      direction: "outgoing",
      base: seed.outgoingAED,
    },
    {
      id: "in-pkr",
      title: "Local Incoming PKR",
      currency: "PKR",
      direction: "incoming",
      base: seed.incomingPKR,
    },
    {
      id: "out-pkr",
      title: "Local Outgoing PKR",
      currency: "PKR",
      direction: "outgoing",
      base: seed.outgoingPKR,
    },
    {
      id: "in-sar",
      title: "Local Incoming SAR",
      currency: "SAR",
      direction: "incoming",
      base: seed.incomingSAR,
    },
    {
      id: "out-sar",
      title: "Local Outgoing SAR",
      currency: "SAR",
      direction: "outgoing",
      base: seed.outgoingSAR,
    },
  ];

  return defs.map((d) => {
    const total = createMoney(scaleAmount(d.base, mult), d.currency);
    return {
      id: d.id,
      title: d.title,
      currency: d.currency,
      direction: d.direction,
      total,
      transactions: buildMockFlowTransactions(branchId, d.currency, d.direction, total),
    };
  });
}

const BRANCH_QUEUES: Record<BranchId, QueueCardData[]> = {
  UAE: [
    {
      id: "q-tickets",
      title: "Today's Counter Tickets",
      count: 24,
      subtitle: "Deposits, withdrawals & swaps today",
      to: "/branch/ledgers",
    },
    {
      id: "q-payouts",
      title: "Pending & Hybrid Payouts",
      count: 5,
      subtitle: "Awaiting customer pickup or wire ref",
      to: "/branch/transfers",
    },
    {
      id: "q-scheduled",
      title: "Scheduled & Promised Tranches",
      count: 7,
      subtitle: "Due Today / Upcoming releases",
      to: "/branch/transfers",
    },
    {
      id: "q-chits",
      title: "Unlinked Incoming Chits",
      count: 3,
      subtitle: "Partner faxes pending leg link",
      to: "/branch/faxes",
    },
  ],
  Pakistan: [
    {
      id: "q-tickets",
      title: "Today's Counter Tickets",
      count: 38,
      subtitle: "Deposits, withdrawals & swaps today",
      to: "/branch/ledgers",
    },
    {
      id: "q-payouts",
      title: "Pending & Hybrid Payouts",
      count: 11,
      subtitle: "Cash + manual IBFT payouts queued",
      to: "/branch/transfers",
    },
    {
      id: "q-scheduled",
      title: "Scheduled & Promised Tranches",
      count: 9,
      subtitle: "Due Today / Upcoming tranches",
      to: "/branch/transfers",
    },
    {
      id: "q-chits",
      title: "Unlinked Incoming Chits",
      count: 4,
      subtitle: "Inbound chits awaiting link",
      to: "/branch/faxes",
    },
  ],
  KSA: [
    {
      id: "q-tickets",
      title: "Today's Counter Tickets",
      count: 19,
      subtitle: "Deposits, withdrawals & swaps today",
      to: "/branch/ledgers",
    },
    {
      id: "q-payouts",
      title: "Pending & Hybrid Payouts",
      count: 4,
      subtitle: "Ready for counter or bank wire",
      to: "/branch/transfers",
    },
    {
      id: "q-scheduled",
      title: "Scheduled & Promised Tranches",
      count: 6,
      subtitle: "Due Today / Upcoming releases",
      to: "/branch/transfers",
    },
    {
      id: "q-chits",
      title: "Unlinked Incoming Chits",
      count: 2,
      subtitle: "Partner faxes awaiting review",
      to: "/branch/faxes",
    },
  ],
};

export function getBranchQueues(branchId: BranchId): QueueCardData[] {
  return BRANCH_QUEUES[branchId];
}

function buildCurrencyPosition(
  currency: CurrencyCode,
  drawers: Array<{ id: string; tellerName: string; amount: string }>,
  mainSafeStr: string,
  damagedStr: string,
  citStr: string,
  banks: Array<{ id: string; accountName: string; balance: string }>,
): CurrencyPosition {
  const drawerItems = drawers.map((d) => ({
    id: d.id,
    tellerName: d.tellerName,
    amount: createMoney(d.amount, currency),
  }));
  const mainSafe = createMoney(mainSafeStr, currency);
  const damagedBucket = createMoney(damagedStr, currency);
  const cit = createMoney(citStr, currency);

  let usablePhysicalCash = mainSafe;
  for (const d of drawerItems) {
    usablePhysicalCash = addMoney(usablePhysicalCash, d.amount);
  }

  return {
    currency,
    drawers: drawerItems,
    mainSafe,
    damagedBucket,
    cit,
    usablePhysicalCash,
    bankAccounts: banks.map((b) => ({
      id: b.id,
      accountName: b.accountName,
      usableBankBalance: createMoney(b.balance, currency),
    })),
  };
}

const BRANCH_POSITIONS: Record<BranchId, Record<CurrencyCode, CurrencyPosition>> = {
  UAE: {
    AED: buildCurrencyPosition(
      "AED",
      [
        { id: "d-1", tellerName: "Drawer 1 (Counter A)", amount: "64500.00" },
        { id: "d-2", tellerName: "Drawer 2 (Counter B)", amount: "41200.00" },
      ],
      "385000.00",
      "4500.00",
      "50000.00",
      [
        { id: "b-1", accountName: "Branch Bank Account 1", balance: "620400.00" },
        { id: "b-2", accountName: "Branch Bank Account 2", balance: "195000.00" },
      ],
    ),
    PKR: buildCurrencyPosition(
      "PKR",
      [{ id: "d-1", tellerName: "Drawer 1 (Counter A)", amount: "950000.00" }],
      "2400000.00",
      "25000.00",
      "0.00",
      [{ id: "b-1", accountName: "Branch Bank Account 1", balance: "1150000.00" }],
    ),
    SAR: buildCurrencyPosition(
      "SAR",
      [{ id: "d-1", tellerName: "Drawer 1 (Counter A)", amount: "28000.00" }],
      "110000.00",
      "1200.00",
      "0.00",
      [{ id: "b-1", accountName: "Branch Bank Account 1", balance: "84500.00" }],
    ),
  },
  Pakistan: {
    AED: buildCurrencyPosition(
      "AED",
      [{ id: "d-1", tellerName: "Drawer 1 (Main Counter)", amount: "22500.00" }],
      "95000.00",
      "1500.00",
      "0.00",
      [{ id: "b-1", accountName: "Branch Bank Account 1", balance: "48000.00" }],
    ),
    PKR: buildCurrencyPosition(
      "PKR",
      [
        { id: "d-1", tellerName: "Drawer 1 (Counter A)", amount: "1850000.00" },
        { id: "d-2", tellerName: "Drawer 2 (Counter B)", amount: "1420000.00" },
      ],
      "12500000.00",
      "85000.00",
      "2000000.00",
      [
        { id: "b-1", accountName: "Branch Bank Account 1", balance: "9450000.00" },
        { id: "b-2", accountName: "Branch Bank Account 2", balance: "4120000.00" },
      ],
    ),
    SAR: buildCurrencyPosition(
      "SAR",
      [{ id: "d-1", tellerName: "Drawer 1 (Main Counter)", amount: "19400.00" }],
      "75000.00",
      "500.00",
      "0.00",
      [{ id: "b-1", accountName: "Branch Bank Account 1", balance: "31000.00" }],
    ),
  },
  KSA: {
    AED: buildCurrencyPosition(
      "AED",
      [{ id: "d-1", tellerName: "Drawer 1 (Counter A)", amount: "34000.00" }],
      "120000.00",
      "900.00",
      "0.00",
      [{ id: "b-1", accountName: "Branch Bank Account 1", balance: "76000.00" }],
    ),
    PKR: buildCurrencyPosition(
      "PKR",
      [{ id: "d-1", tellerName: "Drawer 1 (Counter A)", amount: "680000.00" }],
      "1900000.00",
      "12000.00",
      "0.00",
      [{ id: "b-1", accountName: "Branch Bank Account 1", balance: "890000.00" }],
    ),
    SAR: buildCurrencyPosition(
      "SAR",
      [
        { id: "d-1", tellerName: "Drawer 1 (Counter A)", amount: "78500.00" },
        { id: "d-2", tellerName: "Drawer 2 (Counter B)", amount: "54000.00" },
      ],
      "460000.00",
      "3200.00",
      "40000.00",
      [
        { id: "b-1", accountName: "Branch Bank Account 1", balance: "530000.00" },
        { id: "b-2", accountName: "Branch Bank Account 2", balance: "215000.00" },
      ],
    ),
  },
};

export function getBranchCashPositions(
  branchId: BranchId,
): Record<CurrencyCode, CurrencyPosition> {
  return BRANCH_POSITIONS[branchId];
}

const BRANCH_START_OF_DAY: Record<BranchId, BranchStartOfDayData> = {
  UAE: {
    collectToday: [
      {
        id: "col-1",
        reference: "LN-REC-4201",
        title: "Instalment #2 remaining due",
        counterparty: "Haji Abdullah",
        amount: createMoney("600.00", "AED"),
        status: "Due Today",
      },
      {
        id: "col-2",
        reference: "LN-REC-4189",
        title: "Due (carried from off day)",
        counterparty: "Al-Noor General Trading",
        amount: createMoney("12500.00", "AED"),
        status: "Due Today",
        carriedFromOffDay: true,
      },
      {
        id: "col-3",
        reference: "LN-REC-4210",
        title: "Short-term advance principal",
        counterparty: "Tariq Mahmood",
        amount: createMoney("180000.00", "PKR"),
        status: "Due Today",
      },
    ],
    payToday: [
      {
        id: "pay-1",
        reference: "LN-PAY-4302",
        title: "Lender repayment due today",
        counterparty: "Gulf Liquidity Partner",
        amount: createMoney("25000.00", "AED"),
        status: "Due Today",
      },
      {
        id: "pay-2",
        reference: "LN-PAY-4308",
        title: "SAR facility tranche due",
        counterparty: "Riyadh Desk Lender",
        amount: createMoney("15000.00", "SAR"),
        status: "Due Today",
      },
    ],
    customerFulfilmentDueToday: [
      {
        id: "ful-1",
        reference: "KW-3104",
        title: "Confirmed Katha withdrawal",
        counterparty: "Salman Enterprises",
        amount: createMoney("40000.00", "AED"),
        status: "Ready Now",
      },
      {
        id: "ful-2",
        reference: "FC-4409",
        title: "Confirmed Future Commitment delivery",
        counterparty: "Noor Al-Fajr Est.",
        amount: createMoney("22000.00", "SAR"),
        status: "Due Today",
      },
    ],
    operationalFollowUpsDueToday: [
      {
        id: "ops-1",
        reference: "BW-8821",
        title: "Pending manual bank wire dispatch",
        counterparty: "Branch Bank Account 1",
        amount: createMoney("25000.00", "AED"),
        status: "Pending",
      },
      {
        id: "ops-2",
        reference: "FRQ-109",
        title: "Unresolved Faraq from prior close",
        counterparty: "Main Safe Variance",
        amount: createMoney("15000.00", "PKR"),
        status: "Overdue",
      },
    ],
    urgentAlerts: [
      {
        id: "ua-1",
        category: "Overdue Loans/Dues",
        title: "LN-REC-4155 past calendar due date",
        detail: "Remaining AED 4,200.00 overdue by 2 calendar days (no penalty fee).",
        status: "Overdue",
      },
      {
        id: "ua-2",
        category: "Liquidity Replenishment Needed",
        title: "Liquidity Replenishment Needed (PKR)",
        detail: "Pending replenishment settlement for PKR 420,000.00 utilization.",
        status: "Pending",
      },
      {
        id: "ua-3",
        category: "Overdue Blocks",
        title: "Unconfirmed inter-branch transfer",
        detail: "HW-10039 awaiting Pakistan branch confirmation.",
        status: "Due Today",
      },
    ],
  },
  Pakistan: {
    collectToday: [
      {
        id: "col-1",
        reference: "LN-REC-5102",
        title: "Due (carried from off day)",
        counterparty: "Bilal Ahmed",
        amount: createMoney("250000.00", "PKR"),
        status: "Due Today",
        carriedFromOffDay: true,
      },
      {
        id: "col-2",
        reference: "LN-REC-5114",
        title: "Instalment #1 remaining due",
        counterparty: "Sanaullah Khan",
        amount: createMoney("8500.00", "AED"),
        status: "Due Today",
      },
    ],
    payToday: [
      {
        id: "pay-1",
        reference: "LN-PAY-4301",
        title: "Lender repayment due today",
        counterparty: "Lahore Trade Desk",
        amount: createMoney("650000.00", "PKR"),
        status: "Due Today",
      },
    ],
    customerFulfilmentDueToday: [
      {
        id: "ful-1",
        reference: "HW-10045-L2",
        title: "Promised tranche payout",
        counterparty: "Imran Qureshi",
        amount: createMoney("1200000.00", "PKR"),
        status: "Ready Now",
      },
      {
        id: "ful-2",
        reference: "FC-4401",
        title: "Confirmed Future Commitment delivery",
        counterparty: "Karachi Imports",
        amount: createMoney("10000.00", "AED"),
        status: "Due Today",
      },
    ],
    operationalFollowUpsDueToday: [
      {
        id: "ops-1",
        reference: "IBFT-9902",
        title: "Missing bank ref / statement match",
        counterparty: "Branch Bank Account 1",
        amount: createMoney("1200000.00", "PKR"),
        status: "Pending",
      },
      {
        id: "ops-2",
        reference: "BNC-304",
        title: "Bounced manual IBFT return",
        counterparty: "Branch Bank Account 2",
        amount: createMoney("310000.00", "PKR"),
        status: "Overdue",
      },
    ],
    urgentAlerts: [
      {
        id: "ua-1",
        category: "Overdue Loans/Dues",
        title: "LN-REC-5088 past calendar due date",
        detail: "PKR 140,000.00 overdue by 1 calendar day.",
        status: "Overdue",
      },
      {
        id: "ua-2",
        category: "Liquidity Replenishment Needed",
        title: "Liquidity Replenishment Needed (AED)",
        detail: "AED 12,000.00 utilization awaiting replenishment.",
        status: "Pending",
      },
    ],
  },
  KSA: {
    collectToday: [
      {
        id: "col-1",
        reference: "LN-REC-5501",
        title: "Due (carried from off day)",
        counterparty: "Riyadh Horizon Est.",
        amount: createMoney("5000.00", "SAR"),
        status: "Due Today",
        carriedFromOffDay: true,
      },
      {
        id: "col-2",
        reference: "LN-REC-5518",
        title: "Instalment #3 remaining due",
        counterparty: "Faisal Al-Harbi",
        amount: createMoney("14000.00", "SAR"),
        status: "Due Today",
      },
    ],
    payToday: [
      {
        id: "pay-1",
        reference: "LN-PAY-5601",
        title: "Lender repayment due today",
        counterparty: "Jeddah Partner Desk",
        amount: createMoney("30000.00", "SAR"),
        status: "Due Today",
      },
    ],
    customerFulfilmentDueToday: [
      {
        id: "ful-1",
        reference: "KW-5201",
        title: "Confirmed Katha withdrawal",
        counterparty: "Al-Qassim Trading",
        amount: createMoney("45000.00", "SAR"),
        status: "Ready Now",
      },
    ],
    operationalFollowUpsDueToday: [
      {
        id: "ops-1",
        reference: "BW-5904",
        title: "Pending manual SAR bank wire",
        counterparty: "Branch Bank Account 1",
        amount: createMoney("18500.00", "SAR"),
        status: "Pending",
      },
    ],
    urgentAlerts: [
      {
        id: "ua-1",
        category: "Liquidity Replenishment Needed",
        title: "Liquidity Replenishment Needed (SAR)",
        detail: "SAR 20,000.00 utilization awaiting replenishment.",
        status: "Pending",
      },
      {
        id: "ua-2",
        category: "Overdue Blocks",
        title: "Unconfirmed inter-branch transfer",
        detail: "HW-55012 awaiting receiving branch confirmation.",
        status: "Due Today",
      },
    ],
  },
};

export function getBranchStartOfDay(branchId: BranchId): BranchStartOfDayData {
  return BRANCH_START_OF_DAY[branchId];
}
