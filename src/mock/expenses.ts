import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { createMoney, type Money } from "@/lib/money";
import type { ConcreteCashPosting } from "@/stores/cashStore";
import { getBranchTodayIso, offsetDateIso } from "./loans";

export type ExpenseCategory =
  | "Utilities"
  | "Rent"
  | "Transport"
  | "Maintenance"
  | "Office Supplies"
  | "Bank Fee"
  | "Other";

export const EXPENSE_CATEGORY_LIST: ExpenseCategory[] = [
  "Utilities",
  "Rent",
  "Transport",
  "Maintenance",
  "Office Supplies",
  "Bank Fee",
  "Other",
];

/**
 * Illustrative per-currency threshold above which a branch expense is treated as a
 * major expense and escalated to HQ ("Pending HQ approval") before cash/bank movement.
 */
export const MAJOR_EXPENSE_THRESHOLD: Record<CurrencyCode, string> = {
  AED: "2500.00",
  PKR: "150000.00",
  SAR: "2500.00",
};

export type ExpenseStatus =
  | "Posted"
  | "Pending HQ approval"
  | "HQ Approved"
  | "HQ Rejected"
  | "Reversed";

export type ExpenseSourceType = "drawer" | "main_safe" | "bank";

export interface ExpenseRecord {
  id: string;
  branchId: BranchId;
  dateIso: string;
  timeLabel: string;
  category: ExpenseCategory;
  description: string;
  amount: Money;
  sourceType: ExpenseSourceType;
  sourceId: string;
  sourceLabel: string;
  recordedBy: string;
  status: ExpenseStatus;
  receiptUploaded: boolean;
  receiptFileName?: string;
  isMajor: boolean;
  concretePostings?: ConcreteCashPosting[];
  reversedAt?: string;
  reversalReason?: string;
  hqDecisionNote?: string;
}

function seedBranchExpenses(branchId: BranchId): ExpenseRecord[] {
  const prefix =
    branchId === "UAE" ? "UAE" : branchId === "Pakistan" ? "PAK" : "KSA";

  const today = getBranchTodayIso(branchId);
  const d1 = offsetDateIso(branchId, -1);
  const d2 = offsetDateIso(branchId, -2);
  const d4 = offsetDateIso(branchId, -4);
  const d6 = offsetDateIso(branchId, -6);
  const d9 = offsetDateIso(branchId, -9);
  const d14 = offsetDateIso(branchId, -14);
  const d19 = offsetDateIso(branchId, -19);
  const d24 = offsetDateIso(branchId, -24);

  const primaryCur: CurrencyCode =
    branchId === "UAE" ? "AED" : branchId === "Pakistan" ? "PKR" : "SAR";
  const secCur: CurrencyCode = branchId === "UAE" ? "SAR" : "AED";

  const amt = (val: string, cur: CurrencyCode) => createMoney(val, cur);

  return [
    {
      id: `EXP-${prefix}-001`,
      branchId,
      dateIso: today,
      timeLabel: `${today} 09:15`,
      category: "Utilities",
      description: "Monthly electricity & water bill",
      amount:
        primaryCur === "PKR" ? amt("28500.00", "PKR") : amt("640.00", primaryCur),
      sourceType: "drawer",
      sourceId: "d-1",
      sourceLabel: "Drawer 1 (Counter A)",
      recordedBy: "Counter Teller",
      status: "Posted",
      receiptUploaded: true,
      receiptFileName: "utility-bill.jpg",
      isMajor: false,
      concretePostings: [
        {
          locationKind: "drawer",
          locationId: "d-1",
          currency: primaryCur,
          delta: primaryCur === "PKR" ? "-28500.00" : "-640.00",
          source: 1,
        },
      ],
    },
    {
      id: `EXP-${prefix}-002`,
      branchId,
      dateIso: today,
      timeLabel: `${today} 10:05`,
      category: "Rent",
      description: "Branch premises quarterly lease installment",
      amount:
        primaryCur === "PKR"
          ? amt("240000.00", "PKR")
          : amt("12500.00", primaryCur),
      sourceType: "bank",
      sourceId: "b-1",
      sourceLabel: "Branch Bank Account 1",
      recordedBy: "Branch Manager",
      status: "Pending HQ approval",
      receiptUploaded: true,
      receiptFileName: "lease-invoice.pdf",
      isMajor: true,
    },
    {
      id: `EXP-${prefix}-003`,
      branchId,
      dateIso: today,
      timeLabel: `${today} 11:20`,
      category: "Office Supplies",
      description: "Thermal receipt paper rolls & toner",
      amount:
        primaryCur === "PKR" ? amt("4500.00", "PKR") : amt("185.00", primaryCur),
      sourceType: "drawer",
      sourceId: "d-1",
      sourceLabel: "Drawer 1 (Counter A)",
      recordedBy: "Counter Teller",
      status: "Reversed",
      receiptUploaded: false,
      isMajor: false,
      reversedAt: `${today} 11:35`,
      reversalReason: "Duplicate entry — vendor billed under separate invoice",
    },
    {
      id: `EXP-${prefix}-004`,
      branchId,
      dateIso: d1,
      timeLabel: `${d1} 14:10`,
      category: "Transport",
      description: "Armored courier fuel & local dispatch",
      amount:
        primaryCur === "PKR" ? amt("9200.00", "PKR") : amt("240.00", primaryCur),
      sourceType: "drawer",
      sourceId: "d-1",
      sourceLabel: "Drawer 1 (Counter A)",
      recordedBy: "Counter Teller",
      status: "Posted",
      receiptUploaded: true,
      receiptFileName: "courier-slip.jpg",
      isMajor: false,
    },
    {
      id: `EXP-${prefix}-005`,
      branchId,
      dateIso: d2,
      timeLabel: `${d2} 16:45`,
      category: "Bank Fee",
      description: "Monthly corporate account maintenance charge",
      amount:
        primaryCur === "PKR" ? amt("3500.00", "PKR") : amt("125.00", primaryCur),
      sourceType: "bank",
      sourceId: "b-1",
      sourceLabel: "Branch Bank Account 1",
      recordedBy: "Branch Manager",
      status: "Posted",
      receiptUploaded: true,
      receiptFileName: "bank-advice.pdf",
      isMajor: false,
    },
    {
      id: `EXP-${prefix}-006`,
      branchId,
      dateIso: d4,
      timeLabel: `${d4} 12:30`,
      category: "Maintenance",
      description: "Note counter calibration & UV lamp replacement",
      amount:
        primaryCur === "PKR" ? amt("14000.00", "PKR") : amt("420.00", primaryCur),
      sourceType: "main_safe",
      sourceId: "main_safe",
      sourceLabel: "Main Vault Safe",
      recordedBy: "Branch Manager",
      status: "Posted",
      receiptUploaded: true,
      receiptFileName: "tech-invoice.jpg",
      isMajor: false,
    },
    {
      id: `EXP-${prefix}-007`,
      branchId,
      dateIso: d6,
      timeLabel: `${d6} 10:50`,
      category: "Other",
      description: "Branch hospitality & drinking water delivery",
      amount: amt("110.00", secCur),
      sourceType: "drawer",
      sourceId: "d-1",
      sourceLabel: "Drawer 1 (Counter A)",
      recordedBy: "Counter Teller",
      status: "Posted",
      receiptUploaded: false,
      isMajor: false,
    },
    {
      id: `EXP-${prefix}-008`,
      branchId,
      dateIso: d9,
      timeLabel: `${d9} 15:15`,
      category: "Utilities",
      description: "Fiber internet & fax line subscription",
      amount:
        primaryCur === "PKR" ? amt("18500.00", "PKR") : amt("580.00", primaryCur),
      sourceType: "bank",
      sourceId: "b-1",
      sourceLabel: "Branch Bank Account 1",
      recordedBy: "Branch Manager",
      status: "Posted",
      receiptUploaded: true,
      receiptFileName: "telecom-bill.pdf",
      isMajor: false,
    },
    {
      id: `EXP-${prefix}-009`,
      branchId,
      dateIso: d14,
      timeLabel: `${d14} 11:00`,
      category: "Maintenance",
      description: "Vault time-lock annual inspection service",
      amount:
        primaryCur === "PKR"
          ? amt("165000.00", "PKR")
          : amt("3200.00", primaryCur),
      sourceType: "main_safe",
      sourceId: "main_safe",
      sourceLabel: "Main Vault Safe",
      recordedBy: "Branch Manager",
      status: "HQ Approved",
      receiptUploaded: true,
      receiptFileName: "vault-service.pdf",
      isMajor: true,
      hqDecisionNote: "Approved by HQ Operations",
    },
    {
      id: `EXP-${prefix}-010`,
      branchId,
      dateIso: d19,
      timeLabel: `${d19} 13:40`,
      category: "Office Supplies",
      description: "Security tamper-evident cash bags (pack of 100)",
      amount:
        primaryCur === "PKR" ? amt("12400.00", "PKR") : amt("310.00", primaryCur),
      sourceType: "drawer",
      sourceId: "d-1",
      sourceLabel: "Drawer 1 (Counter A)",
      recordedBy: "Counter Teller",
      status: "Posted",
      receiptUploaded: true,
      receiptFileName: "bags-receipt.jpg",
      isMajor: false,
    },
    {
      id: `EXP-${prefix}-011`,
      branchId,
      dateIso: d24,
      timeLabel: `${d24} 09:50`,
      category: "Transport",
      description: "Staff municipal permit & document courier",
      amount: amt("290.00", secCur),
      sourceType: "drawer",
      sourceId: "d-1",
      sourceLabel: "Drawer 1 (Counter A)",
      recordedBy: "Counter Teller",
      status: "Posted",
      receiptUploaded: false,
      isMajor: false,
    },
    {
      id: `EXP-${prefix}-012`,
      branchId,
      dateIso: d24,
      timeLabel: `${d24} 17:05`,
      category: "Bank Fee",
      description: "Cross-bank clearing & cheque book fee",
      amount:
        primaryCur === "PKR" ? amt("2800.00", "PKR") : amt("95.00", primaryCur),
      sourceType: "bank",
      sourceId: "b-1",
      sourceLabel: "Branch Bank Account 1",
      recordedBy: "Branch Manager",
      status: "Posted",
      receiptUploaded: true,
      receiptFileName: "clearing-fee.pdf",
      isMajor: false,
    },
  ];
}

export function buildInitialExpenses(): ExpenseRecord[] {
  return [
    ...seedBranchExpenses("UAE"),
    ...seedBranchExpenses("Pakistan"),
    ...seedBranchExpenses("KSA"),
  ];
}
