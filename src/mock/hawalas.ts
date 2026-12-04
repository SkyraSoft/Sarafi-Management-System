import type { TimelineEvent } from "@/components/sarafi";
import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { createMoney, subMoney, type Money } from "@/lib/money";
import { getBranchTodayIso } from "./loans";
import type { DirectedCurrencyPair } from "./rates";

export type HawalaStatus =
  | "Ready Now"
  | "Scheduled"
  | "Due Today"
  | "Partially Paid"
  | "Hybrid in Progress"
  | "Paid"
  | "Cancelled & Refunded"
  | "Partially Settled / Remainder Refunded"
  | "Cancelled";

export type HawalaMode = "Immediate" | "Scheduled";
export type HawalaFundingSource = "Sender's Katha pocket" | "Cash at Counter";
export type ScheduledFxMode =
  | "Immediate Conversion"
  | "Unconverted Native Holding";

export interface HawalaBeneficiary {
  name: string;
  phone: string;
  payoutMethod: "Cash Pickup" | "Bank IBAN";
  cityOrIban: string;
  savedBeneficiaryId?: string;
}

export interface PromisedTranche {
  id: string;
  trancheNumber: number;
  amount: Money;
  promisedDate: string;
  status: "Promised" | "Due Today" | "Paid";
}

export interface HybridSplitInfo {
  cashSlicePaid: Money;
  bankSliceAmount: Money;
  iban: string;
}

export interface HawalaRecord {
  id: string;
  ref: string;
  originBranch: BranchId;
  receivingBranch: BranchId;
  senderCustomerId: string;
  senderName: string;
  beneficiary: HawalaBeneficiary;
  sourceCurrency: CurrencyCode;
  sourceAmount: Money;
  payoutCurrency: CurrencyCode;
  payoutAmount: Money;
  pair?: DirectedCurrencyPair;
  rateUsed?: string;
  guardrailOverride?: boolean;
  overrideReason?: string;
  mode: HawalaMode;
  fundingSource?: HawalaFundingSource;
  scheduledFxMode?: ScheduledFxMode;
  scheduledPayoutDate?: string;
  pickupCode: string;
  status: HawalaStatus;
  amountsPaidSoFar: Money;
  tranches: PromisedTranche[];
  hybridInfo?: HybridSplitInfo;
  timeline: TimelineEvent[];
  createdBy: string;
  createdAt: string;
}

export function getHawalaRemaining(h: HawalaRecord): Money {
  const rem = subMoney(h.payoutAmount, h.amountsPaidSoFar);
  return Number(rem.amount) < 0 ? createMoney("0.00", h.payoutCurrency) : rem;
}

export function deriveHawalaEffectiveStatus(
  h: HawalaRecord,
  receivingBranch: BranchId,
): HawalaStatus {
  if (h.status === "Scheduled" && h.scheduledPayoutDate) {
    const today = getBranchTodayIso(receivingBranch);
    if (h.scheduledPayoutDate <= today) return "Due Today";
  }
  return h.status;
}

function offsetDateIso(branchId: BranchId, deltaDays: number): string {
  const todayStr = getBranchTodayIso(branchId);
  const [y, m, d] = todayStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function makeSeed(
  num: number,
  origin: BranchId,
  receiving: BranchId,
  senderId: string,
  senderName: string,
  benName: string,
  benMethod: "Cash Pickup" | "Bank IBAN",
  cityOrIban: string,
  srcCcy: CurrencyCode,
  srcAmt: string,
  payCcy: CurrencyCode,
  payAmt: string,
  mode: HawalaMode,
  status: HawalaStatus,
  pickupCode: string,
  opts?: {
    scheduledDate?: string;
    paidSoFar?: string;
    tranches?: PromisedTranche[];
    hybridInfo?: HybridSplitInfo;
    pair?: DirectedCurrencyPair;
    rate?: string;
  },
): HawalaRecord {
  const prefix = origin === "UAE" ? "UAE" : origin === "Pakistan" ? "PAK" : "KSA";
  const ref = `HW-${prefix}-${num}`;
  return {
    id: `hw-${prefix}-${num}`,
    ref,
    originBranch: origin,
    receivingBranch: receiving,
    senderCustomerId: senderId,
    senderName,
    beneficiary: {
      name: benName,
      phone: "+971501119900",
      payoutMethod: benMethod,
      cityOrIban,
    },
    sourceCurrency: srcCcy,
    sourceAmount: createMoney(srcAmt, srcCcy),
    payoutCurrency: payCcy,
    payoutAmount: createMoney(payAmt, payCcy),
    pair: opts?.pair,
    rateUsed: opts?.rate,
    mode,
    scheduledPayoutDate: opts?.scheduledDate,
    pickupCode,
    status,
    amountsPaidSoFar: createMoney(opts?.paidSoFar ?? "0.00", payCcy),
    tranches: opts?.tranches ?? [],
    hybridInfo: opts?.hybridInfo,
    timeline: [
      {
        id: `${ref}-tl-1`,
        timestamp: "Today 09:30",
        actor: `Teller (${origin})`,
        title: `Hawala ${ref} created`,
        detail: `${origin} -> ${receiving} · ${payCcy} ${payAmt}`,
        status: "Completed",
      },
    ],
    createdBy: `Teller (${origin})`,
    createdAt: "Today 09:30",
  };
}

export function buildInitialHawalas(): HawalaRecord[] {
  const uaeToday = getBranchTodayIso("UAE");
  const pakToday = getBranchTodayIso("Pakistan");
  const ksaToday = getBranchTodayIso("KSA");

  return [
    // ---------------- INBOUND TO PAKISTAN (10 items) ----------------
    makeSeed(201, "UAE", "Pakistan", "C-UAE-101", "Haji Abdullah Al-Mansoor", "Usman Tariq", "Cash Pickup", "Lahore", "AED", "10000.00", "PKR", "770000.00", "Immediate", "Ready Now", "112233", { pair: "AED->PKR", rate: "77.00" }),
    makeSeed(202, "KSA", "Pakistan", "C-KSA-101", "Riyadh Horizon Est.", "Kamran Raza", "Cash Pickup", "Karachi", "SAR", "10000.00", "PKR", "754000.00", "Immediate", "Ready Now", "223344", { pair: "SAR->PKR", rate: "75.40" }),
    makeSeed(203, "UAE", "Pakistan", "C-UAE-102", "Salman Enterprises LLC", "Bilal Shah", "Cash Pickup", "Islamabad", "PKR", "400000.00", "PKR", "400000.00", "Immediate", "Ready Now", "334455"),
    makeSeed(204, "UAE", "Pakistan", "C-UAE-101", "Haji Abdullah Al-Mansoor", "Tariq Javed", "Cash Pickup", "Multan", "AED", "5000.00", "PKR", "385000.00", "Scheduled", "Scheduled", "445566", { scheduledDate: pakToday, pair: "AED->PKR", rate: "77.00" }),
    makeSeed(205, "KSA", "Pakistan", "C-KSA-102", "Al-Qassim Trading Co.", "Asif Ali", "Cash Pickup", "Faisalabad", "SAR", "4000.00", "PKR", "301600.00", "Scheduled", "Scheduled", "556677", { scheduledDate: pakToday, pair: "SAR->PKR", rate: "75.40" }),
    makeSeed(206, "UAE", "Pakistan", "C-UAE-102", "Salman Enterprises LLC", "Zainab Bibi", "Cash Pickup", "Peshawar", "AED", "3000.00", "PKR", "231000.00", "Scheduled", "Scheduled", "667788", { scheduledDate: offsetDateIso("Pakistan", 4), pair: "AED->PKR", rate: "77.00" }),
    makeSeed(207, "KSA", "Pakistan", "C-KSA-103", "Faisal Al-Harbi", "Noman Malik", "Cash Pickup", "Rawalpindi", "SAR", "2000.00", "PKR", "150800.00", "Scheduled", "Scheduled", "778899", { scheduledDate: offsetDateIso("Pakistan", 6), pair: "SAR->PKR", rate: "75.40" }),
    makeSeed(208, "UAE", "Pakistan", "C-UAE-101", "Haji Abdullah Al-Mansoor", "Hamza Butt", "Cash Pickup", "Lahore", "AED", "8000.00", "PKR", "616000.00", "Immediate", "Partially Paid", "889900", {
      paidSoFar: "216000.00",
      pair: "AED->PKR",
      rate: "77.00",
      tranches: [
        { id: "tr-208-1", trancheNumber: 1, amount: createMoney("200000.00", "PKR"), promisedDate: pakToday, status: "Due Today" },
        { id: "tr-208-2", trancheNumber: 2, amount: createMoney("200000.00", "PKR"), promisedDate: offsetDateIso("Pakistan", 3), status: "Promised" },
      ],
    }),
    makeSeed(210, "KSA", "Pakistan", "C-KSA-101", "Riyadh Horizon Est.", "Sajid Khan", "Cash Pickup", "Quetta", "SAR", "6000.00", "PKR", "452400.00", "Immediate", "Partially Paid", "990011", {
      paidSoFar: "152400.00",
      pair: "SAR->PKR",
      rate: "75.40",
      tranches: [
        { id: "tr-210-1", trancheNumber: 1, amount: createMoney("150000.00", "PKR"), promisedDate: pakToday, status: "Due Today" },
        { id: "tr-210-2", trancheNumber: 2, amount: createMoney("150000.00", "PKR"), promisedDate: offsetDateIso("Pakistan", 5), status: "Promised" },
      ],
    }),
    makeSeed(209, "UAE", "Pakistan", "C-UAE-101", "Haji Abdullah Al-Mansoor", "Tariq Mehmood", "Bank IBAN", "PK36MEZN0002810104556789", "AED", "19480.52", "PKR", "1500000.00", "Immediate", "Hybrid in Progress", "102030", {
      paidSoFar: "300000.00",
      pair: "AED->PKR",
      rate: "77.00",
      hybridInfo: {
        cashSlicePaid: createMoney("300000.00", "PKR"),
        bankSliceAmount: createMoney("1200000.00", "PKR"),
        iban: "PK36MEZN0002810104556789",
      },
    }),

    // ---------------- INBOUND TO UAE (9 items: 3 Ready, 2 Due Today, 2 Upcoming, 2 Partial) ----------------
    makeSeed(301, "Pakistan", "UAE", "C-PAK-101", "Imran Qureshi", "Rashid Al-Maktoum", "Cash Pickup", "Dubai", "AED", "12000.00", "AED", "12000.00", "Immediate", "Ready Now", "121212"),
    makeSeed(302, "KSA", "UAE", "C-KSA-101", "Riyadh Horizon Est.", "Omar Al-Hashimi", "Cash Pickup", "Abu Dhabi", "SAR", "10000.00", "AED", "9780.00", "Immediate", "Ready Now", "232323", { pair: "SAR->AED", rate: "0.9780" }),
    makeSeed(303, "Pakistan", "UAE", "C-PAK-102", "Karachi Imports Ltd.", "Khalid Al-Dhaheri", "Cash Pickup", "Sharjah", "PKR", "1000000.00", "AED", "12800.00", "Immediate", "Ready Now", "343434", { pair: "PKR->AED", rate: "0.0128" }),
    makeSeed(304, "KSA", "UAE", "C-KSA-102", "Al-Qassim Trading Co.", "Amina Al-Ketbi", "Cash Pickup", "Dubai", "SAR", "5000.00", "AED", "4890.00", "Scheduled", "Scheduled", "454545", { scheduledDate: uaeToday, pair: "SAR->AED", rate: "0.9780" }),
    makeSeed(305, "Pakistan", "UAE", "C-PAK-103", "Bilal Ahmed", "Saif Al-Nuaimi", "Cash Pickup", "Ajman", "PKR", "500000.00", "AED", "6400.00", "Scheduled", "Scheduled", "565656", { scheduledDate: uaeToday, pair: "PKR->AED", rate: "0.0128" }),
    makeSeed(306, "KSA", "UAE", "C-KSA-103", "Faisal Al-Harbi", "Mariam Al-Mazrouei", "Cash Pickup", "Dubai", "AED", "4000.00", "AED", "4000.00", "Scheduled", "Scheduled", "676767", { scheduledDate: offsetDateIso("UAE", 3) }),
    makeSeed(307, "Pakistan", "UAE", "C-PAK-101", "Imran Qureshi", "Noor Al-Fajr", "Cash Pickup", "Abu Dhabi", "PKR", "750000.00", "AED", "9600.00", "Scheduled", "Scheduled", "787878", { scheduledDate: offsetDateIso("UAE", 5), pair: "PKR->AED", rate: "0.0128" }),
    makeSeed(308, "KSA", "UAE", "C-KSA-101", "Riyadh Horizon Est.", "Haji Abdullah", "Cash Pickup", "Dubai", "SAR", "20000.00", "AED", "19560.00", "Immediate", "Partially Paid", "898989", {
      paidSoFar: "9560.00",
      pair: "SAR->AED",
      rate: "0.9780",
      tranches: [
        { id: "tr-308-1", trancheNumber: 1, amount: createMoney("5000.00", "AED"), promisedDate: uaeToday, status: "Due Today" },
        { id: "tr-308-2", trancheNumber: 2, amount: createMoney("5000.00", "AED"), promisedDate: offsetDateIso("UAE", 4), status: "Promised" },
      ],
    }),
    makeSeed(309, "Pakistan", "UAE", "C-PAK-102", "Karachi Imports Ltd.", "Salman Trading", "Cash Pickup", "Dubai", "AED", "15000.00", "AED", "15000.00", "Immediate", "Partially Paid", "909090", {
      paidSoFar: "5000.00",
      tranches: [
        { id: "tr-309-1", trancheNumber: 1, amount: createMoney("5000.00", "AED"), promisedDate: uaeToday, status: "Due Today" },
        { id: "tr-309-2", trancheNumber: 2, amount: createMoney("5000.00", "AED"), promisedDate: offsetDateIso("UAE", 6), status: "Promised" },
      ],
    }),

    // ---------------- SAME-BRANCH LOCAL TEST SEED (UAE -> UAE, Katha-funded) ----------------
    makeSeed(199, "UAE", "UAE", "C-UAE-101", "Haji Abdullah Al-Mansoor", "Hamdan Al-Nuaimi", "Cash Pickup", "Dubai", "AED", "5000.00", "AED", "5000.00", "Immediate", "Ready Now", "199199"),

    // ---------------- INBOUND TO KSA (9 items: 3 Ready, 2 Due Today, 2 Upcoming, 2 Partial) ----------------
    makeSeed(401, "UAE", "KSA", "C-UAE-101", "Haji Abdullah Al-Mansoor", "Faisal Al-Harbi", "Cash Pickup", "Riyadh", "AED", "15000.00", "SAR", "15315.00", "Immediate", "Ready Now", "135790", { pair: "AED->SAR", rate: "1.0210" }),
    makeSeed(402, "Pakistan", "KSA", "C-PAK-101", "Imran Qureshi", "Turki Al-Qahtani", "Cash Pickup", "Jeddah", "SAR", "8000.00", "SAR", "8000.00", "Immediate", "Ready Now", "246801"),
    makeSeed(403, "UAE", "KSA", "C-UAE-102", "Salman Enterprises LLC", "Nasser Al-Otaibi", "Cash Pickup", "Dammam", "AED", "10000.00", "SAR", "10210.00", "Immediate", "Ready Now", "357913", { pair: "AED->SAR", rate: "1.0210" }),
    makeSeed(404, "UAE", "KSA", "C-UAE-104", "Noor Al-Fajr Est.", "Bandar Al-Zahrani", "Cash Pickup", "Riyadh", "SAR", "6000.00", "SAR", "6000.00", "Scheduled", "Scheduled", "468024", { scheduledDate: ksaToday }),
    makeSeed(405, "Pakistan", "KSA", "C-PAK-102", "Karachi Imports Ltd.", "Saud Al-Shammari", "Cash Pickup", "Makkah", "PKR", "600000.00", "SAR", "7860.00", "Scheduled", "Scheduled", "579135", { scheduledDate: ksaToday, pair: "PKR->SAR", rate: "0.0131" }),
    makeSeed(406, "UAE", "KSA", "C-UAE-101", "Haji Abdullah Al-Mansoor", "Majed Al-Ghamdi", "Cash Pickup", "Jeddah", "AED", "4000.00", "SAR", "4084.00", "Scheduled", "Scheduled", "680246", { scheduledDate: offsetDateIso("KSA", 3), pair: "AED->SAR", rate: "1.0210" }),
    makeSeed(407, "Pakistan", "KSA", "C-PAK-103", "Bilal Ahmed", "Waleed Al-Mutairi", "Cash Pickup", "Riyadh", "PKR", "400000.00", "SAR", "5240.00", "Scheduled", "Scheduled", "791357", { scheduledDate: offsetDateIso("KSA", 5), pair: "PKR->SAR", rate: "0.0131" }),
    makeSeed(408, "UAE", "KSA", "C-UAE-102", "Salman Enterprises LLC", "Fahad Al-Anazi", "Cash Pickup", "Riyadh", "AED", "20000.00", "SAR", "20420.00", "Immediate", "Partially Paid", "802468", {
      paidSoFar: "10420.00",
      pair: "AED->SAR",
      rate: "1.0210",
      tranches: [
        { id: "tr-408-1", trancheNumber: 1, amount: createMoney("5000.00", "SAR"), promisedDate: ksaToday, status: "Due Today" },
        { id: "tr-408-2", trancheNumber: 2, amount: createMoney("5000.00", "SAR"), promisedDate: offsetDateIso("KSA", 4), status: "Promised" },
      ],
    }),
    makeSeed(409, "Pakistan", "KSA", "C-PAK-101", "Imran Qureshi", "Yasser Al-Juhani", "Cash Pickup", "Jeddah", "SAR", "12000.00", "SAR", "12000.00", "Immediate", "Partially Paid", "913579", {
      paidSoFar: "4000.00",
      tranches: [
        { id: "tr-409-1", trancheNumber: 1, amount: createMoney("4000.00", "SAR"), promisedDate: ksaToday, status: "Due Today" },
        { id: "tr-409-2", trancheNumber: 2, amount: createMoney("4000.00", "SAR"), promisedDate: offsetDateIso("KSA", 7), status: "Promised" },
      ],
    }),

    // ---------------- HISTORICAL PAID OUTGOING ITEMS ----------------
    makeSeed(199, "UAE", "Pakistan", "C-UAE-101", "Haji Abdullah Al-Mansoor", "Usman Tariq", "Cash Pickup", "Lahore", "AED", "5000.00", "PKR", "385000.00", "Immediate", "Paid", "111000", { paidSoFar: "385000.00", pair: "AED->PKR", rate: "77.00" }),
    makeSeed(299, "Pakistan", "UAE", "C-PAK-101", "Imran Qureshi", "Rashid Al-Maktoum", "Cash Pickup", "Dubai", "AED", "3000.00", "AED", "3000.00", "Immediate", "Paid", "222000", { paidSoFar: "3000.00" }),
    makeSeed(399, "KSA", "UAE", "C-KSA-101", "Riyadh Horizon Est.", "Omar Al-Hashimi", "Cash Pickup", "Abu Dhabi", "SAR", "4000.00", "AED", "3912.00", "Immediate", "Paid", "333000", { paidSoFar: "3912.00", pair: "SAR->AED", rate: "0.9780" }),
  ];
}
