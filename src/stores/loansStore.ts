import Decimal from "decimal.js";
import { create } from "zustand";
import { useCustomerNotificationsStore } from "./customerNotificationsStore";
import { useCustomersStore } from "./customersStore";
import { useLedgerStore } from "./ledgerStore";
import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { addMoney, createMoney, subMoney, type Money } from "@/lib/money";
import {
  buildInitialHqRequests,
  getBranchTodayIso,
  INITIAL_LOANS_BY_BRANCH,
  type LoanKind,
  type LoanRecord,
  type LoanRepayment,
  type PendingHqRequest,
} from "@/mock/loans";

export interface CreateLoanInput {
  customerId: string;
  customerName: string;
  kind: LoanKind;
  currency: CurrencyCode;
  principalStr: string;
  dueDate: string;
  narration: string;
}

export interface RecordRepaymentInput {
  loanId: string;
  amountInLoanCurrencyStr: string;
  paidCurrency: CurrencyCode;
  paidAmountStr: string;
  fxLinkRef?: string;
}

interface LoansState {
  loansByBranch: Record<BranchId, LoanRecord[]>;
  pendingHqRequests: PendingHqRequest[];
  createLoan: (branchId: BranchId, input: CreateLoanInput) => LoanRecord;
  markAgreementPrinted: (branchId: BranchId, loanId: string) => void;
  recordRepayment: (
    branchId: BranchId,
    input: RecordRepaymentInput,
  ) => LoanRepayment;
  reverseOrReallocateRepayment: (
    branchId: BranchId,
    loanId: string,
    repaymentId: string,
    mode: "Reverse" | "Reallocate",
    reason: string,
    targetLoanId?: string,
  ) => { immediate: boolean; receiptRef: string };
  requestExtension: (
    branchId: BranchId,
    loanId: string,
    newDueDate: string,
    reason: string,
  ) => void;
  addHqRequest: (
    req: Omit<PendingHqRequest, "id" | "status" | "createdAt">,
  ) => PendingHqRequest;
  decideHqRequest: (
    requestId: string,
    decision: "approve" | "reject",
    onApprovedCallback?: (req: PendingHqRequest) => void,
  ) => void;
  writeOffLoan: (
    branchId: BranchId,
    loanId: string,
    reason: string,
    actor: string,
  ) => { amountWrittenOff: Money } | null;
}

function nowStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
}

export const useLoansStore = create<LoansState>((set, get) => ({
  loansByBranch: INITIAL_LOANS_BY_BRANCH,
  pendingHqRequests: buildInitialHqRequests(),

  createLoan: (branchId, input) => {
    const existing = get().loansByBranch[branchId];
    const prefix =
      branchId === "UAE" ? "UAE" : branchId === "Pakistan" ? "PAK" : "KSA";
    const nextNum = 101 + existing.length;
    const ref = `LR-${prefix}-${nextNum}`;
    const amt = new Decimal(input.principalStr).toFixed(2);
    const ts = nowStamp();

    const created: LoanRecord = {
      id: `ln-${prefix}-${nextNum}-${Date.now()}`,
      ref,
      kind: input.kind,
      customerId: input.customerId,
      customerName: input.customerName,
      currency: input.currency,
      originalPrincipal: createMoney(amt, input.currency),
      remainingPrincipal: createMoney(amt, input.currency),
      originalDueDate: input.dueDate,
      originBranch: branchId,
      agreementPrinted: false,
      repayments: [],
      timeline: [
        {
          id: `${ref}-tl-1`,
          timestamp: ts,
          actor: `Branch (${branchId})`,
          title: `${input.kind} created & disbursed`,
          detail: `${input.currency} ${amt} due ${input.dueDate}. ${input.narration}`,
          status: "Completed",
        },
      ],
    };

    set((state) => ({
      loansByBranch: {
        ...state.loansByBranch,
        [branchId]: [created, ...state.loansByBranch[branchId]],
      },
    }));

    return created;
  },

  markAgreementPrinted: (branchId, loanId) => {
    const ts = nowStamp();
    set((state) => ({
      loansByBranch: {
        ...state.loansByBranch,
        [branchId]: state.loansByBranch[branchId].map((l) =>
          l.id === loanId
            ? {
                ...l,
                agreementPrinted: true,
                timeline: [
                  {
                    id: `${l.ref}-agr-${Date.now()}`,
                    timestamp: ts,
                    actor: `Branch (${branchId})`,
                    title: "Loan Agreement ORIGINAL printed",
                    detail: "Compulsory Loan Agreement ORIGINAL printed.",
                    status: "Completed",
                  },
                  ...l.timeline,
                ],
              }
            : l,
        ),
      },
    }));
  },

  recordRepayment: (branchId, input) => {
    const loan = get().loansByBranch[branchId].find(
      (l) => l.id === input.loanId,
    );
    if (!loan) throw new Error("Loan not found");

    const amt = new Decimal(input.amountInLoanCurrencyStr).toFixed(2);
    const delta = createMoney(amt, loan.currency);
    const nextRemaining = subMoney(loan.remainingPrincipal, delta);
    if (Number(nextRemaining.amount) < 0) {
      throw new Error("Repayment amount exceeds remaining principal.");
    }

    const today = getBranchTodayIso(branchId);
    const receiptRef = `RCP-${branchId.slice(0, 3).toUpperCase()}-${
      200 + loan.repayments.length + 1
    }`;
    const clearing =
      loan.originBranch !== branchId
        ? `Internal clearing pending with ${loan.originBranch}`
        : "Local";

    const repayment: LoanRepayment = {
      id: `rep-${Date.now()}`,
      receiptRef,
      date: today,
      createdAtMs: Date.now(),
      amount: delta,
      paidInAmount:
        input.paidCurrency !== loan.currency
          ? createMoney(
              new Decimal(input.paidAmountStr).toFixed(2),
              input.paidCurrency,
            )
          : undefined,
      fxLinkRef: input.fxLinkRef,
      receivedBranch: branchId,
      status: "Posted",
      internalClearing: clearing,
    };

    const ts = nowStamp();
    set((state) => ({
      loansByBranch: {
        ...state.loansByBranch,
        [branchId]: state.loansByBranch[branchId].map((l) =>
          l.id === input.loanId
            ? {
                ...l,
                remainingPrincipal: nextRemaining,
                repayments: [repayment, ...l.repayments],
                timeline: [
                  {
                    id: `${l.ref}-rep-${Date.now()}`,
                    timestamp: ts,
                    actor: `Branch (${branchId})`,
                    title: `Repayment ${receiptRef} posted`,
                    detail: `${loan.currency} ${amt} applied (${clearing}).`,
                    status: "Completed",
                  },
                  ...l.timeline,
                ],
              }
            : l,
        ),
      },
    }));

    return repayment;
  },

  reverseOrReallocateRepayment: (
    branchId,
    loanId,
    repaymentId,
    mode,
    reason,
    targetLoanId,
  ) => {
    const loan = get().loansByBranch[branchId].find((l) => l.id === loanId);
    const rep = loan?.repayments.find((r) => r.id === repaymentId);
    if (!loan || !rep) throw new Error("Repayment not found");

    const today = getBranchTodayIso(branchId);
    const isSameDayLocal =
      rep.date === today && rep.receivedBranch === branchId;
    const ts = nowStamp();

    if (!isSameDayLocal) {
      const req: PendingHqRequest = {
        id: `hq-rep-${Date.now()}`,
        type: mode === "Reverse" ? "Repayment Reversal" : "Repayment Reallocation",
        branchId,
        targetRef: rep.receiptRef,
        summary: `${mode} ${rep.receiptRef} (${rep.amount.currency} ${rep.amount.amount}) on ${loan.ref}: ${reason}`,
        status: "Pending HQ approval",
        createdAt: ts,
        payload: {
          loanId,
          repaymentId,
          mode,
          reason,
          targetLoanId: targetLoanId ?? "",
        },
      };
      set((state) => ({
        pendingHqRequests: [req, ...state.pendingHqRequests],
        loansByBranch: {
          ...state.loansByBranch,
          [branchId]: state.loansByBranch[branchId].map((l) =>
            l.id === loanId
              ? {
                  ...l,
                  timeline: [
                    {
                      id: `${l.ref}-revhq-${Date.now()}`,
                      timestamp: ts,
                      actor: `Branch (${branchId})`,
                      title: `${mode} of ${rep.receiptRef} requested (Pending HQ approval)`,
                      detail: reason,
                      status: "Pending",
                    },
                    ...l.timeline,
                  ],
                }
              : l,
          ),
        },
      }));
      return { immediate: false, receiptRef: rep.receiptRef };
    }

    // Immediate same-day local Reverse or Reallocate
    set((state) => ({
      loansByBranch: {
        ...state.loansByBranch,
        [branchId]: state.loansByBranch[branchId].map((l) => {
          if (l.id === loanId) {
            const restored = addMoney(l.remainingPrincipal, rep.amount);
            return {
              ...l,
              remainingPrincipal: restored,
              repayments: l.repayments.map((r) =>
                r.id === repaymentId
                  ? {
                      ...r,
                      status: mode === "Reverse" ? "Reversed" : "Reallocated",
                      reason,
                    }
                  : r,
              ),
              timeline: [
                {
                  id: `${l.ref}-corr-${Date.now()}`,
                  timestamp: ts,
                  actor: `Manager (${branchId})`,
                  title: `Repayment ${rep.receiptRef} ${
                    mode === "Reverse" ? "Reversed" : "Reallocated"
                  }`,
                  detail: reason,
                  status: "Completed",
                },
                ...l.timeline,
              ],
            };
          }
          if (mode === "Reallocate" && targetLoanId && l.id === targetLoanId) {
            const newRem = subMoney(l.remainingPrincipal, rep.amount);
            const movedRep: LoanRepayment = {
              id: `rep-moved-${Date.now()}`,
              receiptRef: rep.receiptRef,
              date: today,
              createdAtMs: Date.now(),
              amount: rep.amount,
              receivedBranch: branchId,
              status: "Posted",
              internalClearing:
                l.originBranch !== branchId
                  ? `Internal clearing pending with ${l.originBranch}`
                  : "Local",
              reason: `Reallocated from ${loan.ref}: ${reason}`,
            };
            return {
              ...l,
              remainingPrincipal: newRem,
              repayments: [movedRep, ...l.repayments],
              timeline: [
                {
                  id: `${l.ref}-reall-${Date.now()}`,
                  timestamp: ts,
                  actor: `Manager (${branchId})`,
                  title: `Reallocated repayment ${rep.receiptRef} applied`,
                  detail: `Moved from ${loan.ref}: ${reason}`,
                  status: "Completed",
                },
                ...l.timeline,
              ],
            };
          }
          return l;
        }),
      },
    }));

    return { immediate: true, receiptRef: rep.receiptRef };
  },

  requestExtension: (branchId, loanId, newDueDate, reason) => {
    const loan = get().loansByBranch[branchId].find((l) => l.id === loanId);
    if (!loan) return;
    const ts = nowStamp();
    const req: PendingHqRequest = {
      id: `hq-ext-${Date.now()}`,
      type: "Extension",
      branchId,
      targetRef: loan.ref,
      summary: `Extend ${loan.ref} due date to ${newDueDate}: ${reason}`,
      status: "Pending HQ approval",
      createdAt: ts,
      payload: { loanId, newDueDate, reason },
    };

    set((state) => ({
      pendingHqRequests: [req, ...state.pendingHqRequests],
      loansByBranch: {
        ...state.loansByBranch,
        [branchId]: state.loansByBranch[branchId].map((l) =>
          l.id === loanId
            ? {
                ...l,
                statusOverride: "Extension Pending HQ",
                timeline: [
                  {
                    id: `${l.ref}-ext-${Date.now()}`,
                    timestamp: ts,
                    actor: `Branch (${branchId})`,
                    title: `Extension to ${newDueDate} requested (Pending HQ approval)`,
                    detail: reason,
                    status: "Pending",
                  },
                  ...l.timeline,
                ],
              }
            : l,
        ),
      },
    }));
  },

  addHqRequest: (input) => {
    const req: PendingHqRequest = {
      ...input,
      id: `hq-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      status: "Pending HQ approval",
      createdAt: nowStamp(),
    };
    set((state) => ({
      pendingHqRequests: [req, ...state.pendingHqRequests],
    }));
    return req;
  },

  decideHqRequest: (requestId, decision, onApprovedCallback) => {
    const req = get().pendingHqRequests.find((r) => r.id === requestId);
    if (!req || req.status !== "Pending HQ approval") return;
    const ts = nowStamp();

    if (req.type === "Extension") {
      const { loanId, newDueDate } = req.payload;
      const targetLoan = get().loansByBranch[req.branchId].find(
        (l) => l.id === loanId,
      );
      if (targetLoan) {
        useCustomerNotificationsStore.getState().notifyCustomerEvent({
          customerId: targetLoan.customerId,
          mailboxType: "Loan notice",
          title: `Loan Extension ${decision === "approve" ? "Approved" : "Rejected"} (${targetLoan.ref})`,
          detail:
            decision === "approve"
              ? `Due date extended to ${newDueDate}.`
              : `Extension request to ${newDueDate} was not approved.`,
          recordId: targetLoan.ref,
        });
      }
      set((state) => ({
        loansByBranch: {
          ...state.loansByBranch,
          [req.branchId]: state.loansByBranch[req.branchId].map((l) =>
            l.id === loanId
              ? {
                  ...l,
                  statusOverride: undefined,
                  revisedDueDate:
                    decision === "approve" ? newDueDate : l.revisedDueDate,
                  timeline: [
                    {
                      id: `${l.ref}-hq-${Date.now()}`,
                      timestamp: ts,
                      actor: "Main HQ",
                      title: `HQ decision (simulated): Extension ${
                        decision === "approve" ? "approved" : "rejected"
                      }`,
                      detail:
                        decision === "approve"
                          ? `Revised due date set to ${newDueDate}.`
                          : "Original terms unchanged.",
                      status: decision === "approve" ? "Completed" : "Cancelled",
                    },
                    ...l.timeline,
                  ],
                }
              : l,
          ),
        },
      }));
    } else if (
      (req.type === "Repayment Reversal" ||
        req.type === "Repayment Reallocation") &&
      decision === "approve"
    ) {
      const { loanId, repaymentId, mode, reason, targetLoanId } = req.payload;
      const loan = get().loansByBranch[req.branchId].find(
        (l) => l.id === loanId,
      );
      const rep = loan?.repayments.find((r) => r.id === repaymentId);
      if (loan && rep) {
        const today = getBranchTodayIso(req.branchId);
        set((state) => ({
          loansByBranch: {
            ...state.loansByBranch,
            [req.branchId]: state.loansByBranch[req.branchId].map((l) => {
              if (l.id === loanId) {
                return {
                  ...l,
                  remainingPrincipal: addMoney(l.remainingPrincipal, rep.amount),
                  repayments: l.repayments.map((r) =>
                    r.id === repaymentId
                      ? {
                          ...r,
                          status:
                            mode === "Reverse" ? "Reversed" : "Reallocated",
                          reason,
                        }
                      : r,
                  ),
                  timeline: [
                    {
                      id: `${l.ref}-hqrep-${Date.now()}`,
                      timestamp: ts,
                      actor: "Main HQ",
                      title: `HQ decision (simulated): ${mode} approved`,
                      detail: reason,
                      status: "Completed",
                    },
                    ...l.timeline,
                  ],
                };
              }
              if (
                mode === "Reallocate" &&
                targetLoanId &&
                l.id === targetLoanId
              ) {
                const movedRep: LoanRepayment = {
                  id: `rep-hq-${Date.now()}`,
                  receiptRef: rep.receiptRef,
                  date: today,
                  createdAtMs: Date.now(),
                  amount: rep.amount,
                  receivedBranch: req.branchId,
                  status: "Posted",
                  internalClearing: "Local",
                  reason: `HQ reallocated from ${loan.ref}: ${reason}`,
                };
                return {
                  ...l,
                  remainingPrincipal: subMoney(l.remainingPrincipal, rep.amount),
                  repayments: [movedRep, ...l.repayments],
                };
              }
              return l;
            }),
          },
        }));
      }
    } else if (req.type === "VIP Overdraft" && decision === "approve") {
      const { customerId, customerName, currency, amount, reason } = req.payload as {
        customerId: string;
        customerName: string;
        currency: CurrencyCode;
        amount: string;
        reason: string;
      };
      useCustomersStore
        .getState()
        .recordVipOverdraft(req.branchId, customerId, currency, amount, reason, "Main HQ");
      useLedgerStore.getState().addTransaction(req.branchId, {
        type: "Quota Draw",
        branch: req.branchId,
        createdBy: "Main HQ",
        customerId,
        customerName,
        primaryAmount: createMoney(amount, currency),
        noteCondition: "Normal",
        narration: `VIP Overdraft approved by HQ: ${reason} (Overdraft — no interest, no penalty)`,
      });
      useCustomerNotificationsStore.getState().notifyCustomerEvent({
        customerId,
        mailboxType: "Loan notice",
        title: `VIP Overdraft Approved (${currency} ${amount})`,
        detail: `Your Overdraft of ${currency} ${amount} has been credited to your ${currency} pocket. Reason: ${reason}.`,
        recordId: req.id,
      });
    }

    if (decision === "approve") {
      onApprovedCallback?.(req);
    }

    set((state) => ({
      pendingHqRequests: state.pendingHqRequests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: decision === "approve" ? "HQ Approved" : "HQ Rejected",
            }
          : r,
      ),
    }));
  },

  writeOffLoan: (branchId, loanId, reason, actor) => {
    const loan = get().loansByBranch[branchId]?.find((l) => l.id === loanId);
    if (!loan || Number(loan.remainingPrincipal.amount) <= 0) return null;
    const writtenOff = loan.remainingPrincipal;
    const ts = nowStamp();

    set((state) => ({
      loansByBranch: {
        ...state.loansByBranch,
        [branchId]: state.loansByBranch[branchId].map((l) =>
          l.id === loanId
            ? {
                ...l,
                remainingPrincipal: createMoney("0.00", l.currency),
                statusOverride: undefined,
                timeline: [
                  {
                    id: `${l.ref}-wo-${Date.now()}`,
                    timestamp: ts,
                    actor,
                    title: `Bad-Debt Write-Off (${writtenOff.currency} ${writtenOff.amount})`,
                    detail: `HQ decision: ${reason.trim()} · Original principal & due date preserved.`,
                    status: "Completed",
                  },
                  ...l.timeline,
                ],
              }
            : l,
        ),
      },
    }));
    return { amountWrittenOff: writtenOff };
  },
}));
