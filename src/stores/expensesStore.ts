import Decimal from "decimal.js";
import { create } from "zustand";
import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { createMoney } from "@/lib/money";
import {
  buildInitialExpenses,
  MAJOR_EXPENSE_THRESHOLD,
  type ExpenseCategory,
  type ExpenseRecord,
  type ExpenseSourceType,
} from "@/mock/expenses";
import { getBranchNowLabel, getBranchTodayIso } from "@/mock/loans";
import {
  negatePostings,
  useCashStore,
  type CashPostingInput,
  type CashPostingLocation,
} from "./cashStore";

export type {
  ExpenseCategory,
  ExpenseRecord,
  ExpenseSourceType,
  ExpenseStatus,
} from "@/mock/expenses";

export interface RecordExpenseInput {
  branchId: BranchId;
  category: ExpenseCategory;
  description: string;
  currency: CurrencyCode;
  amountStr: string;
  sourceType: ExpenseSourceType;
  sourceId: string;
  sourceLabel: string;
  recordedBy: string;
  receiptUploaded: boolean;
  receiptFileName?: string;
}

function toCashLocation(
  sourceType: ExpenseSourceType,
  sourceId: string,
): CashPostingLocation {
  if (sourceType === "drawer") return { kind: "drawer", drawerId: sourceId };
  if (sourceType === "main_safe") return { kind: "main_safe" };
  return { kind: "bank", bankAccountId: sourceId };
}

interface ExpensesState {
  expenses: ExpenseRecord[];
  recordExpense: (
    input: RecordExpenseInput,
  ) =>
    | { ok: true; record: ExpenseRecord }
    | { ok: false; error: string };
  reverseExpense: (
    id: string,
    reason: string,
    actor: string,
  ) => { ok: true; record: ExpenseRecord } | { ok: false; error: string };
  resolveExpenseHq: (
    id: string,
    decision: "approve" | "reject",
    note?: string,
  ) => { ok: true; record: ExpenseRecord } | { ok: false; error: string };
}

export const useExpensesStore = create<ExpensesState>((set, get) => ({
  expenses: buildInitialExpenses(),

  recordExpense: (input) => {
    const parsed = new Decimal(input.amountStr);
    if (!parsed.isFinite() || parsed.lte(0)) {
      return { ok: false, error: "Amount must be greater than zero." };
    }
    const fixedAmt = parsed.toFixed(2);
    const threshold = new Decimal(MAJOR_EXPENSE_THRESHOLD[input.currency]);
    const isMajor = parsed.gt(threshold);

    const prefix =
      input.branchId === "UAE"
        ? "UAE"
        : input.branchId === "Pakistan"
          ? "PAK"
          : "KSA";
    const branchCount =
      get().expenses.filter((e) => e.branchId === input.branchId).length + 1;
    const id = `EXP-${prefix}-${String(branchCount).padStart(3, "0")}`;
    const dateIso = getBranchTodayIso(input.branchId);
    const timeLabel = getBranchNowLabel(input.branchId);

    const location = toCashLocation(input.sourceType, input.sourceId);

    if (!isMajor) {
      const posting: CashPostingInput = {
        location,
        currency: input.currency,
        delta: new Decimal(fixedAmt).neg().toFixed(2),
        source: 1,
      };
      const res = useCashStore
        .getState()
        .applyPostings(input.branchId, [posting]);
      if (!res.ok) {
        return { ok: false, error: res.error };
      }
      const record: ExpenseRecord = {
        id,
        branchId: input.branchId,
        dateIso,
        timeLabel,
        category: input.category,
        description: input.description.trim(),
        amount: createMoney(fixedAmt, input.currency),
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        sourceLabel: input.sourceLabel,
        recordedBy: input.recordedBy,
        status: "Posted",
        receiptUploaded: input.receiptUploaded,
        receiptFileName: input.receiptFileName,
        isMajor: false,
        concretePostings: res.concretePostings,
      };
      set((state) => ({ expenses: [record, ...state.expenses] }));
      return { ok: true, record };
    }

    // Major expense: no cash or bank movement until HQ approves
    const record: ExpenseRecord = {
      id,
      branchId: input.branchId,
      dateIso,
      timeLabel,
      category: input.category,
      description: input.description.trim(),
      amount: createMoney(fixedAmt, input.currency),
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      sourceLabel: input.sourceLabel,
      recordedBy: input.recordedBy,
      status: "Pending HQ approval",
      receiptUploaded: input.receiptUploaded,
      receiptFileName: input.receiptFileName,
      isMajor: true,
    };
    set((state) => ({ expenses: [record, ...state.expenses] }));
    return { ok: true, record };
  },

  reverseExpense: (id, reason, _actor) => {
    const existing = get().expenses.find((e) => e.id === id);
    if (!existing) {
      return { ok: false, error: "Expense record not found." };
    }
    const todayIso = getBranchTodayIso(existing.branchId);
    if (existing.dateIso !== todayIso) {
      return {
        ok: false,
        error: "Only same-day posted expenses can be reversed locally.",
      };
    }
    if (existing.status !== "Posted" && existing.status !== "HQ Approved") {
      return {
        ok: false,
        error: `Cannot reverse expense with status ${existing.status}.`,
      };
    }

    if (existing.concretePostings && existing.concretePostings.length > 0) {
      const res = useCashStore
        .getState()
        .applyPostings(existing.branchId, negatePostings(existing.concretePostings));
      if (!res.ok) {
        return { ok: false, error: res.error };
      }
    }

    const updated: ExpenseRecord = {
      ...existing,
      status: "Reversed",
      reversedAt: getBranchNowLabel(existing.branchId),
      reversalReason: reason.trim(),
    };
    set((state) => ({
      expenses: state.expenses.map((e) => (e.id === id ? updated : e)),
    }));
    return { ok: true, record: updated };
  },

  resolveExpenseHq: (id, decision, note) => {
    const existing = get().expenses.find((e) => e.id === id);
    if (!existing) {
      return { ok: false, error: "Expense record not found." };
    }
    if (existing.status !== "Pending HQ approval") {
      return {
        ok: false,
        error: "Expense is not awaiting HQ approval.",
      };
    }

    if (decision === "reject") {
      const updated: ExpenseRecord = {
        ...existing,
        status: "HQ Rejected",
        hqDecisionNote: note?.trim() || "Rejected by HQ (simulated)",
      };
      set((state) => ({
        expenses: state.expenses.map((e) => (e.id === id ? updated : e)),
      }));
      return { ok: true, record: updated };
    }

    const location = toCashLocation(existing.sourceType, existing.sourceId);
    const posting: CashPostingInput = {
      location,
      currency: existing.amount.currency,
      delta: new Decimal(existing.amount.amount).neg().toFixed(2),
      source: 1,
    };
    const res = useCashStore
      .getState()
      .applyPostings(existing.branchId, [posting]);
    if (!res.ok) {
      return { ok: false, error: res.error };
    }

    const updated: ExpenseRecord = {
      ...existing,
      status: "HQ Approved",
      concretePostings: res.concretePostings,
      hqDecisionNote: note?.trim() || "Approved by HQ (simulated)",
    };
    set((state) => ({
      expenses: state.expenses.map((e) => (e.id === id ? updated : e)),
    }));
    return { ok: true, record: updated };
  },
}));
