import type { TimelineEvent } from "@/components/sarafi";
import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { createMoney, type Money } from "@/lib/money";
import type { ConcreteCashPosting } from "@/stores/cashStore";
import type { IdentityDocType } from "./customers";
import type { DirectedCurrencyPair } from "./rates";

export type LedgerTxnType =
  | "Cash Deposit"
  | "Cash Withdrawal"
  | "Walk-In Swap"
  | "Katha-to-Katha Transfer"
  | "Loan Disbursement"
  | "Loan Repayment"
  | "FX Conversion"
  | "Quota Draw"
  | "Hawala Cash Funding"
  | "Hawala Cash Refund"
  | "Reversal";

export type NoteCondition = "Normal" | "Damaged" | "Mixed Bundle";
export type HoldingMode = "Native Holding" | "Immediate Conversion";
export type LogicalFundingSource = "Source 1" | "Source 2" | "Source 3";

export interface ThirdPartyDepositor {
  fullName: string;
  idType: IdentityDocType;
  idOtherDescription?: string;
  maskedIdNumber: string;
}

export interface WalkInParty {
  fullName: string;
  contactOrWhatsapp: string;
  idType: IdentityDocType;
  idOtherDescription?: string;
  maskedIdNumber: string;
}

export interface LedgerTransaction {
  id: string;
  ref: string;
  type: LedgerTxnType;
  branch: BranchId;
  createdAtMs: number;
  createdAtLabel: string;
  createdBy: string;
  customerId?: string;
  customerName?: string;
  receiverCustomerId?: string;
  receiverCustomerName?: string;
  walkInParty?: WalkInParty;
  /** Primary / input currency amount */
  primaryAmount: Money;
  /** Secondary / converted or payout currency amount when FX differs */
  secondaryAmount?: Money;
  /** Net agreed amount credited (e.g. Damaged / Mixed Bundle or Immediate Conversion) */
  creditedAmount?: Money;
  creditedCustomerId?: string;
  debitedAmount?: Money;
  debitedCustomerId?: string;
  pair?: DirectedCurrencyPair;
  rateUsed?: string;
  guardrailOverride?: boolean;
  overrideReason?: string;
  noteCondition: NoteCondition;
  depositorMode?: "Own" | "Third-Party";
  thirdPartyDepositor?: ThirdPartyDepositor;
  holdingMode?: HoldingMode;
  logicalFundingSource?: LogicalFundingSource;
  narration: string;
  status: "Completed" | "Reversed";
  linkRef?: string;
  contraOfRef?: string;
  reversalPendingHq?: boolean;
  postings?: ConcreteCashPosting[];
  timeline: TimelineEvent[];
}

export interface PrintAuditEntry {
  id: string;
  ref: string;
  templateTitle: string;
  mode: "ORIGINAL" | "COPY / REPRINT";
  timestamp: string;
  reason?: string;
}

export interface PrintRetryItem {
  id: string;
  ref: string;
  branchId: BranchId;
  templateTitle: string;
  requestedBy: string;
  requestedAt: string;
  status: "Pending Retry" | "Reissued" | "Escalated to HQ Backup Approver";
  reason?: string;
}

function fmtTimeOffset(msAgo: number): string {
  const d = new Date(Date.now() - msAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

function makeSeedTimeline(ref: string, actor: string, time: string, summary: string): TimelineEvent[] {
  return [
    {
      id: `${ref}-tl-1`,
      timestamp: time,
      actor,
      title: "Transaction authorized",
      detail: `${summary} Authorized via Staff PIN.`,
      status: "Completed",
    },
  ];
}

function buildBranchSeedTransactions(
  branch: BranchId,
  prefix: string,
  primaryCurrency: CurrencyCode,
  c1Id: string,
  c1Name: string,
  c2Id: string,
  c2Name: string,
  c3Id: string,
  c3Name: string,
): LedgerTransaction[] {
  const now = Date.now();
  const pAmt = (n: string) =>
    primaryCurrency === "PKR"
      ? createMoney(`${Number(n) * 50}.00`, "PKR")
      : createMoney(`${n}.00`, primaryCurrency);

  const items: Array<{
    idx: number;
    msAgo: number;
    type: LedgerTxnType;
    customerId?: string;
    customerName?: string;
    receiverId?: string;
    receiverName?: string;
    walkIn?: WalkInParty;
    primary: Money;
    secondary?: Money;
    credited?: Money;
    creditedId?: string;
    debited?: Money;
    debitedId?: string;
    pair?: DirectedCurrencyPair;
    rate?: string;
    override?: boolean;
    noteCondition: NoteCondition;
    depositorMode?: "Own" | "Third-Party";
    thirdParty?: ThirdPartyDepositor;
    holdingMode?: HoldingMode;
    fundingSource?: LogicalFundingSource;
    narration: string;
  }> = [
    // 2 rows within 5-minute edit window (120s and 180s ago)
    {
      idx: 1025,
      msAgo: 120_000,
      type: "Cash Deposit",
      customerId: c1Id,
      customerName: c1Name,
      primary: pAmt("15000"),
      credited: pAmt("15000"),
      creditedId: c1Id,
      noteCondition: "Normal",
      depositorMode: "Own",
      holdingMode: "Native Holding",
      narration: "Counter cash deposit for trade settlement",
    },
    {
      idx: 1024,
      msAgo: 180_000,
      type: "Katha-to-Katha Transfer",
      customerId: c1Id,
      customerName: c1Name,
      receiverId: c2Id,
      receiverName: c2Name,
      primary: pAmt("5000"),
      debited: pAmt("5000"),
      debitedId: c1Id,
      credited: pAmt("5000"),
      creditedId: c2Id,
      noteCondition: "Normal",
      narration: "Invoice #884 settlement",
    },
    // Locked rows (> 5 min ago)
    {
      idx: 1023,
      msAgo: 900_000,
      type: "Cash Deposit",
      customerId: c1Id,
      customerName: c1Name,
      primary: pAmt("25000"),
      credited: pAmt("25000"),
      creditedId: c1Id,
      noteCondition: "Normal",
      depositorMode: "Third-Party",
      thirdParty: {
        fullName: "Imran Driver",
        idType: "CNIC",
        maskedIdNumber: "•••• 991-3",
      },
      holdingMode: "Native Holding",
      narration: "Third-party representative deposit",
    },
    {
      idx: 1022,
      msAgo: 1_800_000,
      type: "Cash Withdrawal",
      customerId: c1Id,
      customerName: c1Name,
      primary: pAmt("10000"),
      debited: pAmt("10000"),
      debitedId: c1Id,
      noteCondition: "Normal",
      fundingSource: "Source 1",
      narration: "Same-currency counter cash payout",
    },
    {
      idx: 1021,
      msAgo: 3_600_000,
      type: "Walk-In Swap",
      walkIn: {
        fullName: "Zaid Al-Mansoori",
        contactOrWhatsapp: "+971504441122",
        idType: "Passport",
        maskedIdNumber: "•••• 2109",
      },
      primary: createMoney("2000.00", "AED"),
      secondary: createMoney("154000.00", "PKR"),
      pair: "AED->PKR",
      rate: "77.00",
      noteCondition: "Normal",
      narration: "Walk-in counter spot exchange",
    },
    {
      idx: 1020,
      msAgo: 5_400_000,
      type: "Cash Deposit",
      customerId: c2Id,
      customerName: c2Name,
      primary: createMoney("10000.00", "AED"),
      credited: createMoney("9800.00", "AED"),
      creditedId: c2Id,
      noteCondition: "Damaged",
      depositorMode: "Own",
      holdingMode: "Native Holding",
      narration: "Soiled AED notes accepted at 2% agreed discount",
    },
    {
      idx: 1019,
      msAgo: 7_200_000,
      type: "Cash Deposit",
      customerId: c3Id,
      customerName: c3Name,
      primary: createMoney("12000.00", "SAR"),
      credited: createMoney("11850.00", "SAR"),
      creditedId: c3Id,
      noteCondition: "Mixed Bundle",
      depositorMode: "Own",
      holdingMode: "Native Holding",
      narration: "Mixed normal + damaged SAR bundle",
    },
    {
      idx: 1018,
      msAgo: 10_800_000,
      type: "Cash Deposit",
      customerId: c1Id,
      customerName: c1Name,
      primary: createMoney("5000.00", "AED"),
      secondary: createMoney("385000.00", "PKR"),
      credited: createMoney("385000.00", "PKR"),
      creditedId: c1Id,
      pair: "AED->PKR",
      rate: "77.00",
      noteCondition: "Normal",
      depositorMode: "Own",
      holdingMode: "Immediate Conversion",
      narration: "Immediate conversion deposit AED -> PKR",
    },
    {
      idx: 1017,
      msAgo: 14_400_000,
      type: "Cash Withdrawal",
      customerId: c1Id,
      customerName: c1Name,
      primary: createMoney("5000.00", "AED"),
      secondary: createMoney("5105.00", "SAR"),
      debited: createMoney("5000.00", "AED"),
      debitedId: c1Id,
      pair: "AED->SAR",
      rate: "1.0210",
      noteCondition: "Normal",
      fundingSource: "Source 2",
      narration: "Cross-FX counter withdrawal AED -> SAR",
    },
    {
      idx: 1016,
      msAgo: 18_000_000,
      type: "Walk-In Swap",
      walkIn: {
        fullName: "Hassan Raza",
        contactOrWhatsapp: "+923001112233",
        idType: "CNIC",
        maskedIdNumber: "•••• 891-3",
      },
      primary: createMoney("10000.00", "SAR"),
      secondary: createMoney("9780.00", "AED"),
      pair: "SAR->AED",
      rate: "0.9780",
      noteCondition: "Normal",
      narration: "Walk-in SAR -> AED exchange",
    },
  ];

  // Add 15 more historical transactions (total 25 per branch)
  for (let i = 15; i >= 1; i -= 1) {
    const dayMs = i * 86_400_000 + 21_600_000;
    const mod = i % 4;
    if (mod === 0) {
      items.push({
        idx: 1000 + i,
        msAgo: dayMs,
        type: "Cash Deposit",
        customerId: c1Id,
        customerName: c1Name,
        primary: pAmt(String(2000 + i * 250)),
        credited: pAmt(String(2000 + i * 250)),
        creditedId: c1Id,
        noteCondition: "Normal",
        depositorMode: "Own",
        holdingMode: "Native Holding",
        narration: `Routine deposit #${i}`,
      });
    } else if (mod === 1) {
      items.push({
        idx: 1000 + i,
        msAgo: dayMs,
        type: "Cash Withdrawal",
        customerId: c2Id,
        customerName: c2Name,
        primary: pAmt(String(1500 + i * 150)),
        debited: pAmt(String(1500 + i * 150)),
        debitedId: c2Id,
        noteCondition: "Normal",
        fundingSource: "Source 1",
        narration: `Routine counter withdrawal #${i}`,
      });
    } else if (mod === 2) {
      items.push({
        idx: 1000 + i,
        msAgo: dayMs,
        type: "Walk-In Swap",
        walkIn: {
          fullName: `Guest Trader ${i}`,
          contactOrWhatsapp: `+971500000${String(i).padStart(2, "0")}`,
          idType: "Passport",
          maskedIdNumber: `•••• ${1100 + i}`,
        },
        primary: createMoney(`${1000 + i * 100}.00`, "AED"),
        secondary: createMoney(`${(1000 + i * 100) * 77}.00`, "PKR"),
        pair: "AED->PKR",
        rate: "77.00",
        noteCondition: "Normal",
        narration: `Walk-in swap #${i}`,
      });
    } else {
      items.push({
        idx: 1000 + i,
        msAgo: dayMs,
        type: "Katha-to-Katha Transfer",
        customerId: c2Id,
        customerName: c2Name,
        receiverId: c1Id,
        receiverName: c1Name,
        primary: pAmt(String(1200 + i * 100)),
        debited: pAmt(String(1200 + i * 100)),
        debitedId: c2Id,
        credited: pAmt(String(1200 + i * 100)),
        creditedId: c1Id,
        noteCondition: "Normal",
        narration: `Peer settlement #${i}`,
      });
    }
  }

  return items.map((it) => {
    const ref = `TXN-${prefix}-${it.idx}`;
    const timeLabel = fmtTimeOffset(it.msAgo);
    return {
      id: `${prefix}-${it.idx}`,
      ref,
      type: it.type,
      branch,
      createdAtMs: now - it.msAgo,
      createdAtLabel: timeLabel,
      createdBy: `Teller (${branch})`,
      customerId: it.customerId,
      customerName: it.customerName,
      receiverCustomerId: it.receiverId,
      receiverCustomerName: it.receiverName,
      walkInParty: it.walkIn,
      primaryAmount: it.primary,
      secondaryAmount: it.secondary,
      creditedAmount: it.credited,
      creditedCustomerId: it.creditedId,
      debitedAmount: it.debited,
      debitedCustomerId: it.debitedId,
      pair: it.pair,
      rateUsed: it.rate,
      guardrailOverride: it.override,
      noteCondition: it.noteCondition,
      depositorMode: it.depositorMode,
      thirdPartyDepositor: it.thirdParty,
      holdingMode: it.holdingMode,
      logicalFundingSource: it.fundingSource,
      narration: it.narration,
      status: "Completed",
      timeline: makeSeedTimeline(ref, `Teller (${branch})`, timeLabel, it.narration),
    };
  });
}

export const INITIAL_LEDGERS_BY_BRANCH: Record<BranchId, LedgerTransaction[]> = {
  UAE: buildBranchSeedTransactions(
    "UAE",
    "UAE",
    "AED",
    "C-UAE-101",
    "Haji Abdullah Al-Mansoor",
    "C-UAE-102",
    "Salman Enterprises LLC",
    "C-UAE-104",
    "Noor Al-Fajr Est.",
  ),
  Pakistan: buildBranchSeedTransactions(
    "Pakistan",
    "PAK",
    "PKR",
    "C-PAK-101",
    "Imran Qureshi",
    "C-PAK-102",
    "Karachi Imports Ltd.",
    "C-PAK-103",
    "Bilal Ahmed",
  ),
  KSA: buildBranchSeedTransactions(
    "KSA",
    "KSA",
    "SAR",
    "C-KSA-101",
    "Riyadh Horizon Est.",
    "C-KSA-102",
    "Al-Qassim Trading Co.",
    "C-KSA-103",
    "Faisal Al-Harbi",
  ),
};

export const INITIAL_PRINT_RETRY_QUEUE: PrintRetryItem[] = [
  {
    id: "prq-1",
    ref: "TXN-UAE-1020",
    branchId: "UAE",
    templateTitle: "Damaged Note Deposit Receipt",
    requestedBy: "Teller (UAE)",
    requestedAt: "Today 11:42",
    status: "Pending Retry",
  },
];
