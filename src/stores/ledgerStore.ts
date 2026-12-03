import { create } from "zustand";
import type { BranchId } from "@/config/branches";
import {
  INITIAL_LEDGERS_BY_BRANCH,
  INITIAL_PRINT_RETRY_QUEUE,
  type LedgerTransaction,
  type PrintAuditEntry,
  type PrintRetryItem,
} from "@/mock/ledgers";

export type NewLedgerTransactionInput = Omit<
  LedgerTransaction,
  "id" | "ref" | "createdAtMs" | "createdAtLabel" | "status" | "timeline"
>;

interface LedgerState {
  transactionsByBranch: Record<BranchId, LedgerTransaction[]>;
  printAuditLog: PrintAuditEntry[];
  printRetryQueue: PrintRetryItem[];
  simulatePrinterJam: boolean;
  setSimulatePrinterJam: (value: boolean) => void;
  addTransaction: (
    branchId: BranchId,
    input: NewLedgerTransactionInput,
  ) => LedgerTransaction;
  editNote: (branchId: BranchId, id: string, newNarration: string) => boolean;
  hasOriginalPrinted: (ref: string) => boolean;
  recordPrintAttempt: (
    branchId: BranchId,
    ref: string,
    templateTitle: string,
    requestedBy: string,
    reason?: string,
  ) => { queued: boolean; mode: "ORIGINAL" | "COPY / REPRINT" };
  reissueFromQueue: (queueId: string, reason: string) => void;
  escalateQueueToHq: (queueId: string) => void;
}

function nowLabel(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

export const useLedgerStore = create<LedgerState>((set, get) => ({
  transactionsByBranch: INITIAL_LEDGERS_BY_BRANCH,
  printAuditLog: [],
  printRetryQueue: INITIAL_PRINT_RETRY_QUEUE,
  simulatePrinterJam: false,

  setSimulatePrinterJam: (simulatePrinterJam) => set({ simulatePrinterJam }),

  addTransaction: (branchId, input) => {
    const existing = get().transactionsByBranch[branchId];
    const prefix =
      branchId === "UAE" ? "UAE" : branchId === "Pakistan" ? "PAK" : "KSA";
    const nextNum = 1001 + existing.length;
    const ref = `TXN-${prefix}-${nextNum}`;
    const createdAtMs = Date.now();
    const createdAtLabel = nowLabel();

    const created: LedgerTransaction = {
      ...input,
      id: `${prefix}-${nextNum}-${createdAtMs}`,
      ref,
      createdAtMs,
      createdAtLabel,
      status: "Completed",
      timeline: [
        {
          id: `${ref}-tl-1`,
          timestamp: createdAtLabel,
          actor: input.createdBy,
          title: `${input.type} completed`,
          detail: `${input.narration || input.type}. Authorized by Staff PIN${
            input.guardrailOverride ||
            input.noteCondition !== "Normal"
              ? " + Manager PIN"
              : ""
          }.`,
          status: "Completed",
        },
      ],
    };

    set((state) => ({
      transactionsByBranch: {
        ...state.transactionsByBranch,
        [branchId]: [created, ...state.transactionsByBranch[branchId]],
      },
    }));

    return created;
  },

  editNote: (branchId, id, newNarration) => {
    const txn = get().transactionsByBranch[branchId].find((t) => t.id === id);
    if (!txn) return false;
    if (Date.now() - txn.createdAtMs >= 300_000) return false;

    const ts = nowLabel();
    set((state) => ({
      transactionsByBranch: {
        ...state.transactionsByBranch,
        [branchId]: state.transactionsByBranch[branchId].map((t) =>
          t.id === id
            ? {
                ...t,
                narration: newNarration.trim(),
                timeline: [
                  {
                    id: `${t.ref}-edit-${Date.now()}`,
                    timestamp: ts,
                    actor: t.createdBy,
                    title: "Note edited within edit window",
                    detail: `Updated narration to: "${newNarration.trim()}"`,
                    status: "Active",
                  },
                  ...t.timeline,
                ],
              }
            : t,
        ),
      },
    }));
    return true;
  },

  hasOriginalPrinted: (ref) =>
    get().printAuditLog.some((e) => e.ref === ref && e.mode === "ORIGINAL"),

  recordPrintAttempt: (branchId, ref, templateTitle, requestedBy, reason) => {
    const alreadyPrinted = get().hasOriginalPrinted(ref);
    const mode: "ORIGINAL" | "COPY / REPRINT" = alreadyPrinted
      ? "COPY / REPRINT"
      : "ORIGINAL";

    if (get().simulatePrinterJam) {
      const queueItem: PrintRetryItem = {
        id: `prq-${Date.now()}`,
        ref,
        branchId,
        templateTitle,
        requestedBy,
        requestedAt: nowLabel(),
        status: "Pending Retry",
      };
      set((state) => ({
        simulatePrinterJam: false,
        printRetryQueue: [queueItem, ...state.printRetryQueue],
      }));
      return { queued: true, mode };
    }

    const entry: PrintAuditEntry = {
      id: `pa-${Date.now()}-${get().printAuditLog.length}`,
      ref,
      templateTitle,
      mode,
      timestamp: nowLabel(),
      reason,
    };
    set((state) => ({
      printAuditLog: [entry, ...state.printAuditLog],
    }));
    return { queued: false, mode };
  },

  reissueFromQueue: (queueId, reason) => {
    const item = get().printRetryQueue.find((q) => q.id === queueId);
    if (!item) return;
    const entry: PrintAuditEntry = {
      id: `pa-${Date.now()}-${get().printAuditLog.length}`,
      ref: item.ref,
      templateTitle: item.templateTitle,
      mode: "ORIGINAL",
      timestamp: nowLabel(),
      reason,
    };
    set((state) => ({
      printAuditLog: [entry, ...state.printAuditLog],
      printRetryQueue: state.printRetryQueue.filter((q) => q.id !== queueId),
    }));
  },

  escalateQueueToHq: (queueId) => {
    const item = get().printRetryQueue.find((q) => q.id === queueId);
    if (!item) return;
    const ts = nowLabel();
    set((state) => ({
      printRetryQueue: state.printRetryQueue.map((q) =>
        q.id === queueId
          ? { ...q, status: "Escalated to HQ Backup Approver" }
          : q,
      ),
      transactionsByBranch: {
        ...state.transactionsByBranch,
        [item.branchId]: state.transactionsByBranch[item.branchId].map((t) =>
          t.ref === item.ref
            ? {
                ...t,
                timeline: [
                  {
                    id: `${t.ref}-hq-${Date.now()}`,
                    timestamp: ts,
                    actor: "Branch Staff",
                    title: "Escalated to HQ Backup Approver",
                    detail: "Print retry escalated because Branch Manager unavailable.",
                    status: "Pending",
                  },
                  ...t.timeline,
                ],
              }
            : t,
        ),
      },
    }));
  },
}));
