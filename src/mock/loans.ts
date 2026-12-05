import type { TimelineEvent } from "@/components/sarafi";
import { BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { createMoney, type Money } from "@/lib/money";

export type LoanKind = "Loan Receivable" | "Due Item";
export type LoanStatus =
  | "Active"
  | "Due Today"
  | "Overdue"
  | "Extension Pending HQ"
  | "Repaid";

export type RepaymentStatus = "Posted" | "Reversed" | "Reallocated";

export interface LoanRepayment {
  id: string;
  receiptRef: string;
  date: string;
  createdAtMs: number;
  amount: Money;
  paidInAmount?: Money;
  fxLinkRef?: string;
  receivedBranch: BranchId;
  status: RepaymentStatus;
  internalClearing: string;
  reason?: string;
}

export interface LoanRecord {
  id: string;
  ref: string;
  kind: LoanKind;
  customerId: string;
  customerName: string;
  currency: CurrencyCode;
  originalPrincipal: Money;
  remainingPrincipal: Money;
  originalDueDate: string;
  revisedDueDate?: string;
  originBranch: BranchId;
  statusOverride?: "Extension Pending HQ";
  agreementPrinted: boolean;
  repayments: LoanRepayment[];
  timeline: TimelineEvent[];
}

export interface PendingHqRequest {
  id: string;
  type:
    | "Extension"
    | "Repayment Reversal"
    | "Repayment Reallocation"
    | "Quota Draw"
    | "VIP Overdraft"
    | "Local Reversal";
  branchId: BranchId;
  targetRef: string;
  summary: string;
  status: "Pending HQ approval" | "HQ Approved" | "HQ Rejected";
  createdAt: string;
  payload: Record<string, string>;
}

export function getBranchTodayIso(branchId: BranchId): string {
  const tz = BRANCH_REGISTRY[branchId].ianaTimezone;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function getBranchNowLabel(branchId: BranchId, date = new Date()): string {
  const tz = BRANCH_REGISTRY[branchId].ianaTimezone;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const hh = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")} ${hh}:${get("minute")}`;
}

export function offsetDateIso(branchId: BranchId, deltaDays: number): string {
  const todayStr = getBranchTodayIso(branchId);
  const [y, m, d] = todayStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function deriveLoanStatus(
  loan: LoanRecord,
  branchId: BranchId,
): LoanStatus {
  if (Number(loan.remainingPrincipal.amount) <= 0) return "Repaid";
  if (loan.statusOverride === "Extension Pending HQ") {
    return "Extension Pending HQ";
  }
  const effectiveDue = loan.revisedDueDate ?? loan.originalDueDate;
  const today = getBranchTodayIso(branchId);
  if (effectiveDue < today) return "Overdue";
  if (effectiveDue === today) return "Due Today";
  return "Active";
}

function makeLoanTimeline(ref: string, detail: string): TimelineEvent[] {
  return [
    {
      id: `${ref}-tl-1`,
      timestamp: "Seeded",
      actor: "Branch Staff",
      title: "Record created",
      detail,
      status: "Completed",
    },
  ];
}

function buildBranchLoans(
  branch: BranchId,
  prefix: string,
  c1: { id: string; name: string },
  c2: { id: string; name: string },
  c3: { id: string; name: string },
  c4: { id: string; name: string },
  otherB1: BranchId,
  otherB2: BranchId,
): LoanRecord[] {
  const today = getBranchTodayIso(branch);
  const yesterday = offsetDateIso(branch, -1);
  const twoDaysAgo = offsetDateIso(branch, -2);
  const inFiveDays = offsetDateIso(branch, 5);
  const inTwelveDays = offsetDateIso(branch, 12);
  const now = Date.now();

  return [
    {
      id: `ln-${prefix}-1`,
      ref: `LR-${prefix}-101`,
      kind: "Loan Receivable",
      customerId: c1.id,
      customerName: c1.name,
      currency: "AED",
      originalPrincipal: createMoney("1800.00", "AED"),
      remainingPrincipal: createMoney("600.00", "AED"),
      originalDueDate: twoDaysAgo,
      revisedDueDate: today,
      originBranch: branch,
      agreementPrinted: true,
      repayments: [
        {
          id: `rep-${prefix}-1a`,
          receiptRef: `RCP-${prefix}-101`,
          date: today,
          createdAtMs: now,
          amount: createMoney("600.00", "AED"),
          receivedBranch: branch,
          status: "Posted",
          internalClearing: "Local",
        },
        {
          id: `rep-${prefix}-1b`,
          receiptRef: `RCP-${prefix}-098`,
          date: yesterday,
          createdAtMs: now - 86_400_000,
          amount: createMoney("600.00", "AED"),
          receivedBranch: branch,
          status: "Posted",
          internalClearing: "Local",
        },
      ],
      timeline: makeLoanTimeline(
        `LR-${prefix}-101`,
        "Interest-free loan with 2 partial repayments and revised due date.",
      ),
    },
    {
      id: `ln-${prefix}-2`,
      ref: `LR-${prefix}-102`,
      kind: "Loan Receivable",
      customerId: c1.id,
      customerName: c1.name,
      currency: "AED",
      originalPrincipal: createMoney("5000.00", "AED"),
      remainingPrincipal: createMoney("4200.00", "AED"),
      originalDueDate: twoDaysAgo,
      originBranch: branch,
      agreementPrinted: true,
      repayments: [
        {
          id: `rep-${prefix}-2a`,
          receiptRef: `RCP-${prefix}-099`,
          date: yesterday,
          createdAtMs: now - 86_400_000,
          amount: createMoney("800.00", "AED"),
          receivedBranch: branch,
          status: "Posted",
          internalClearing: "Local",
        },
      ],
      timeline: makeLoanTimeline(
        `LR-${prefix}-102`,
        "Overdue loan receivable (zero interest/penalty).",
      ),
    },
    {
      id: `ln-${prefix}-3`,
      ref: `LR-${prefix}-103`,
      kind: "Loan Receivable",
      customerId: c2.id,
      customerName: c2.name,
      currency: "PKR",
      originalPrincipal: createMoney("300000.00", "PKR"),
      remainingPrincipal: createMoney("180000.00", "PKR"),
      originalDueDate: inFiveDays,
      originBranch: branch,
      agreementPrinted: true,
      repayments: [
        {
          id: `rep-${prefix}-3a`,
          receiptRef: `RCP-${prefix}-100`,
          date: yesterday,
          createdAtMs: now - 86_400_000,
          amount: createMoney("120000.00", "PKR"),
          receivedBranch: branch,
          status: "Posted",
          internalClearing: "Local",
        },
      ],
      timeline: makeLoanTimeline(
        `LR-${prefix}-103`,
        "Active PKR loan receivable.",
      ),
    },
    {
      id: `ln-${prefix}-4`,
      ref: `LR-${prefix}-104`,
      kind: "Loan Receivable",
      customerId: c3.id,
      customerName: c3.name,
      currency: "SAR",
      originalPrincipal: createMoney("12000.00", "SAR"),
      remainingPrincipal: createMoney("12000.00", "SAR"),
      originalDueDate: inTwelveDays,
      originBranch: otherB1,
      agreementPrinted: true,
      repayments: [],
      timeline: makeLoanTimeline(
        `LR-${prefix}-104`,
        `Originated at ${otherB1} branch.`,
      ),
    },
    {
      id: `ln-${prefix}-5`,
      ref: `LR-${prefix}-105`,
      kind: "Due Item",
      customerId: c4.id,
      customerName: c4.name,
      currency: "AED",
      originalPrincipal: createMoney("1000.00", "AED"),
      remainingPrincipal: createMoney("1000.00", "AED"),
      originalDueDate: today,
      originBranch: branch,
      agreementPrinted: true,
      repayments: [],
      timeline: makeLoanTimeline(
        `LR-${prefix}-105`,
        "Illustrative AED 1,000 due item (Case 54 reference).",
      ),
    },
    {
      id: `ln-${prefix}-6`,
      ref: `LR-${prefix}-106`,
      kind: "Due Item",
      customerId: c2.id,
      customerName: c2.name,
      currency: "SAR",
      originalPrincipal: createMoney("8500.00", "SAR"),
      remainingPrincipal: createMoney("8500.00", "SAR"),
      originalDueDate: yesterday,
      originBranch: otherB2,
      statusOverride: "Extension Pending HQ",
      agreementPrinted: true,
      repayments: [],
      timeline: makeLoanTimeline(
        `LR-${prefix}-106`,
        `Originated at ${otherB2}; due-date extension pending HQ approval.`,
      ),
    },
    {
      id: `ln-${prefix}-7`,
      ref: `LR-${prefix}-107`,
      kind: "Loan Receivable",
      customerId: c3.id,
      customerName: c3.name,
      currency: "PKR",
      originalPrincipal: createMoney("250000.00", "PKR"),
      remainingPrincipal: createMoney("0.00", "PKR"),
      originalDueDate: yesterday,
      originBranch: branch,
      agreementPrinted: true,
      repayments: [
        {
          id: `rep-${prefix}-7a`,
          receiptRef: `RCP-${prefix}-095`,
          date: yesterday,
          createdAtMs: now - 86_400_000,
          amount: createMoney("250000.00", "PKR"),
          receivedBranch: branch,
          status: "Posted",
          internalClearing: "Local",
        },
      ],
      timeline: makeLoanTimeline(`LR-${prefix}-107`, "Fully repaid PKR loan."),
    },
    {
      id: `ln-${prefix}-8`,
      ref: `LR-${prefix}-108`,
      kind: "Loan Receivable",
      customerId: c4.id,
      customerName: c4.name,
      currency: "AED",
      originalPrincipal: createMoney("3500.00", "AED"),
      remainingPrincipal: createMoney("3500.00", "AED"),
      originalDueDate: inFiveDays,
      originBranch: otherB1,
      agreementPrinted: true,
      repayments: [],
      timeline: makeLoanTimeline(
        `LR-${prefix}-108`,
        `Originated at ${otherB1} branch; active.`,
      ),
    },
  ];
}

export const INITIAL_LOANS_BY_BRANCH: Record<BranchId, LoanRecord[]> = {
  UAE: buildBranchLoans(
    "UAE",
    "UAE",
    { id: "C-UAE-101", name: "Haji Abdullah Al-Mansoor" },
    { id: "C-UAE-102", name: "Salman Enterprises LLC" },
    { id: "C-UAE-104", name: "Noor Al-Fajr Est." },
    { id: "C-UAE-108", name: "Mariam Al-Mazrouei" },
    "Pakistan",
    "KSA",
  ),
  Pakistan: buildBranchLoans(
    "Pakistan",
    "PAK",
    { id: "C-PAK-101", name: "Imran Qureshi" },
    { id: "C-PAK-102", name: "Karachi Imports Ltd." },
    { id: "C-PAK-104", name: "Lahore Trade Desk" },
    { id: "C-PAK-108", name: "Faisal Raza" },
    "UAE",
    "KSA",
  ),
  KSA: buildBranchLoans(
    "KSA",
    "KSA",
    { id: "C-KSA-101", name: "Riyadh Horizon Est." },
    { id: "C-KSA-102", name: "Al-Qassim Trading Co." },
    { id: "C-KSA-104", name: "Turki Al-Qahtani" },
    { id: "C-KSA-108", name: "Saud Al-Shammari" },
    "UAE",
    "Pakistan",
  ),
};

export function buildInitialHqRequests(): PendingHqRequest[] {
  const branches: BranchId[] = ["UAE", "Pakistan", "KSA"];
  return branches.map((b) => {
    const prefix = b === "UAE" ? "UAE" : b === "Pakistan" ? "PAK" : "KSA";
    return {
      id: `hq-ext-${prefix}-106`,
      type: "Extension",
      branchId: b,
      targetRef: `LR-${prefix}-106`,
      summary: `Due-date extension for LR-${prefix}-106 to ${offsetDateIso(b, 7)}`,
      status: "Pending HQ approval",
      createdAt: "Today",
      payload: {
        loanId: `ln-${prefix}-6`,
        newDueDate: offsetDateIso(b, 7),
        reason: "Customer requested 7-day extension",
      },
    };
  });
}
