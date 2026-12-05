import Decimal from "decimal.js";
import { create } from "zustand";
import { useCustomerNotificationsStore } from "./customerNotificationsStore";
import type { BranchId } from "@/config/branches";
import { createMoney } from "@/lib/money";
import { negatePostings, useCashStore } from "./cashStore";
import {
  INITIAL_LEDGERS_BY_BRANCH,
  INITIAL_PRINT_RETRY_QUEUE,
  type LedgerTransaction,
  type PrintAuditEntry,
  type PrintRetryItem,
} from "@/mock/ledgers";
import { getBranchNowLabel } from "@/mock/loans";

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
  postContraReversal: (
    branchId: BranchId,
    originalId: string,
    reason: string,
    actor: string,
  ) => LedgerTransaction | null;
  markReversalPendingHq: (
    branchId: BranchId,
    originalId: string,
    reason: string,
    actor: string,
  ) => void;
  resolveReversalHq: (
    branchId: BranchId,
    originalRef: string,
    approved: boolean,
    reason: string,
  ) => void;
}

function nowLabel(branchId: BranchId): string {
  return getBranchNowLabel(branchId);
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
    const createdAtLabel = nowLabel(branchId);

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

    const { notifyCustomerEvent } =
      useCustomerNotificationsStore.getState();
    const mailboxType = created.type.includes("Loan")
      ? "Loan notice"
      : "Transaction notification";
    const recipients = new Set<string>();
    if (created.customerId) recipients.add(created.customerId);
    if (created.receiverCustomerId) recipients.add(created.receiverCustomerId);
    if (created.creditedCustomerId) recipients.add(created.creditedCustomerId);
    if (created.debitedCustomerId) recipients.add(created.debitedCustomerId);
    for (const cid of recipients) {
      notifyCustomerEvent({
        customerId: cid,
        mailboxType,
        title: `${created.type} (${created.ref})`,
        detail: `${created.primaryAmount.currency} ${created.primaryAmount.amount} at ${branchId} branch.`,
        recordId: created.ref,
      });
    }

    return created;
  },

  editNote: (branchId, id, newNarration) => {
    const txn = get().transactionsByBranch[branchId].find((t) => t.id === id);
    if (!txn) return false;
    if (Date.now() - txn.createdAtMs >= 300_000) return false;

    const ts = nowLabel(branchId);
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
        requestedAt: nowLabel(branchId),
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
      timestamp: nowLabel(branchId),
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
      timestamp: nowLabel(item.branchId),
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
    const ts = nowLabel(item.branchId);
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

  postContraReversal: (branchId, originalId, reason, actor) => {
    const orig = get().transactionsByBranch[branchId].find(
      (t) => t.id === originalId,
    );
    if (!orig || orig.status === "Reversed") return null;
    const prefix =
      branchId === "UAE" ? "UAE" : branchId === "Pakistan" ? "PAK" : "KSA";
    const nextNum = 1001 + get().transactionsByBranch[branchId].length;
    const ref = `TXN-${prefix}-${nextNum}`;
    const ts = nowLabel(branchId);

    const neg = (amt: string) =>
      new Decimal(amt).neg().toFixed(2);

    if (orig.postings && orig.postings.length > 0) {
      useCashStore
        .getState()
        .applyPostings(branchId, negatePostings(orig.postings));
    }

    const contra: LedgerTransaction = {
      id: `${prefix}-${nextNum}-${Date.now()}`,
      ref,
      type: "Reversal",
      branch: branchId,
      createdAtMs: Date.now(),
      createdAtLabel: ts,
      createdBy: actor,
      customerId: orig.customerId,
      customerName: orig.customerName,
      receiverCustomerId: orig.receiverCustomerId,
      receiverCustomerName: orig.receiverCustomerName,
      walkInParty: orig.walkInParty,
      primaryAmount: createMoney(
        neg(orig.primaryAmount.amount),
        orig.primaryAmount.currency,
      ),
      secondaryAmount: orig.secondaryAmount
        ? createMoney(
            neg(orig.secondaryAmount.amount),
            orig.secondaryAmount.currency,
          )
        : undefined,
      noteCondition: orig.noteCondition,
      contraOfRef: orig.ref,
      narration: `Reversal of ${orig.ref}: ${reason}`,
      status: "Completed",
      timeline: [
        {
          id: `${ref}-tl-1`,
          timestamp: ts,
          actor,
          title: `Contra-reversal of ${orig.ref}`,
          detail: reason,
          status: "Completed",
        },
      ],
    };

    set((state) => ({
      transactionsByBranch: {
        ...state.transactionsByBranch,
        [branchId]: [
          contra,
          ...state.transactionsByBranch[branchId].map((t) =>
            t.id === originalId
              ? {
                  ...t,
                  status: "Reversed" as const,
                  reversalPendingHq: false,
                  timeline: [
                    {
                      id: `${t.ref}-rev-${Date.now()}`,
                      timestamp: ts,
                      actor,
                      title: `Reversed by ${contra.ref}`,
                      detail: reason,
                      status: "Cancelled" as const,
                    },
                    ...t.timeline,
                  ],
                }
              : t,
          ),
        ],
      },
    }));

    return contra;
  },

  markReversalPendingHq: (branchId, originalId, reason, actor) => {
    const ts = nowLabel(branchId);
    set((state) => ({
      transactionsByBranch: {
        ...state.transactionsByBranch,
        [branchId]: state.transactionsByBranch[branchId].map((t) =>
          t.id === originalId
            ? {
                ...t,
                reversalPendingHq: true,
                timeline: [
                  {
                    id: `${t.ref}-revhq-${Date.now()}`,
                    timestamp: ts,
                    actor,
                    title: "Reversal requested (Pending HQ approval)",
                    detail: reason,
                    status: "Pending" as const,
                  },
                  ...t.timeline,
                ],
              }
            : t,
        ),
      },
    }));
  },

  resolveReversalHq: (branchId, originalRef, approved, reason) => {
    const orig = get().transactionsByBranch[branchId].find(
      (t) => t.ref === originalRef,
    );
    if (!orig) return;
    if (approved) {
      get().postContraReversal(branchId, orig.id, reason, "HQ Decision (Simulated)");
    } else {
      const ts = nowLabel(branchId);
      set((state) => ({
        transactionsByBranch: {
          ...state.transactionsByBranch,
          [branchId]: state.transactionsByBranch[branchId].map((t) =>
            t.ref === originalRef
              ? {
                  ...t,
                  reversalPendingHq: false,
                  timeline: [
                    {
                      id: `${t.ref}-hqrej-${Date.now()}`,
                      timestamp: ts,
                      actor: "Main HQ",
                      title: "HQ decision (simulated): Reversal rejected",
                      detail: reason,
                      status: "Cancelled" as const,
                    },
                    ...t.timeline,
                  ],
                }
              : t,
          ),
        },
      }));
    }
  },
}));
