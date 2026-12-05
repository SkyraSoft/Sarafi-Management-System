import Decimal from "decimal.js";
import { create } from "zustand";
import { useCustomerNotificationsStore } from "./customerNotificationsStore";
import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { addMoney, createMoney, subMoney } from "@/lib/money";
import {
  buildInitialCommitments,
  type CommitmentStatus,
  type FutureCommitmentRecord,
} from "@/mock/commitments";

export type { CommitmentStatus, FutureCommitmentRecord };

function nowStamp(): string {
  const d = new Date();
  return `Today ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
}

interface CommitmentsState {
  commitments: FutureCommitmentRecord[];
  createCommitment: (input: {
    branch: BranchId;
    customerId: string;
    customerName: string;
    requestedCurrency: CurrencyCode;
    requestedAmountStr: string;
    paymentCurrency: CurrencyCode;
    provisionalRate: string;
    initialStatus: "Customer Request" | "Provisional Quote" | "Confirmed Commitment (Sourcing In Progress)";
    advanceAmountStr?: string;
    expectedSourcingDate?: string;
    notes?: string;
    actor: string;
  }) => FutureCommitmentRecord;
  confirmCommitment: (id: string, actor: string) => FutureCommitmentRecord | null;
  confirmSourcingReceipt: (
    id: string,
    receivedAmountStr: string,
    actor: string,
  ) => FutureCommitmentRecord | null;
  deliverCommitment: (
    id: string,
    payload: {
      deliverAmountStr: string;
      finalRate: string;
      paymentAmountStr: string;
      allocateAdvanceStr?: string;
      guardrailOverride?: boolean;
      overrideReason?: string;
      actor: string;
    },
  ) => FutureCommitmentRecord | null;
  markDelayed: (
    id: string,
    reason: string,
    actor: string,
  ) => FutureCommitmentRecord | null;
  cancelAndRefund: (
    id: string,
    reason: string,
    actor: string,
  ) => FutureCommitmentRecord | null;
}

export const useCommitmentsStore = create<CommitmentsState>((set, get) => ({
  commitments: buildInitialCommitments(),

  createCommitment: (input) => {
    const prefix =
      input.branch === "UAE" ? "UAE" : input.branch === "Pakistan" ? "PAK" : "KSA";
    const seq = 4501 + get().commitments.length;
    const ref = `FC-${prefix}-${seq}`;
    const ts = nowStamp();
    const reqAmt = new Decimal(input.requestedAmountStr).toFixed(2);
    const hasAdv =
      input.advanceAmountStr &&
      new Decimal(input.advanceAmountStr).gt(0);

    const created: FutureCommitmentRecord = {
      id: `fc-${prefix}-${seq}-${Date.now()}`,
      ref,
      customerId: input.customerId,
      customerName: input.customerName,
      branch: input.branch,
      requestedAmount: createMoney(reqAmt, input.requestedCurrency),
      paymentCurrency: input.paymentCurrency,
      provisionalRate: input.provisionalRate,
      status: input.initialStatus,
      advance: hasAdv
        ? {
            amount: createMoney(
              new Decimal(input.advanceAmountStr!).toFixed(2),
              input.paymentCurrency,
            ),
            allocated: createMoney("0.00", input.paymentCurrency),
            refunded: createMoney("0.00", input.paymentCurrency),
          }
        : undefined,
      deliveredAmount: createMoney("0.00", input.requestedCurrency),
      expectedSourcingDate: input.expectedSourcingDate || undefined,
      reservedForFutureCommitment: createMoney("0.00", input.requestedCurrency),
      notes: input.notes?.trim() || undefined,
      createdAt: ts,
      timeline: [
        {
          id: `${ref}-tl-1`,
          timestamp: ts,
          actor: input.actor,
          title: `Created (${input.initialStatus})`,
          detail: `Requested ${input.requestedCurrency} ${reqAmt} · Provisional rate ${input.provisionalRate} (not locked)${
            hasAdv
              ? ` · Refundable advance ${input.paymentCurrency} ${new Decimal(
                  input.advanceAmountStr!,
                ).toFixed(2)} (OD-09)`
              : ""
          }`,
          status:
            input.initialStatus === "Confirmed Commitment (Sourcing In Progress)"
              ? "Completed"
              : "Pending",
        },
      ],
    };

    set((state) => ({ commitments: [created, ...state.commitments] }));
    return created;
  },

  confirmCommitment: (id, actor) => {
    const fc = get().commitments.find((c) => c.id === id);
    if (!fc) return null;
    const ts = nowStamp();
    const updated: FutureCommitmentRecord = {
      ...fc,
      status: "Confirmed Commitment (Sourcing In Progress)",
      timeline: [
        ...fc.timeline,
        {
          id: `${fc.ref}-conf-${Date.now()}`,
          timestamp: ts,
          actor,
          title: "Confirmed Commitment (Manager PIN)",
          detail: "Moved to Sourcing In Progress.",
          status: "Completed",
        },
      ],
    };
    set((state) => ({
      commitments: state.commitments.map((c) => (c.id === id ? updated : c)),
    }));
    useCustomerNotificationsStore.getState().notifyCustomerEvent({
      customerId: updated.customerId,
      mailboxType: "Commitment update",
      title: `Future Commitment ${updated.status} (${updated.ref})`,
      detail: `Requested ${updated.requestedAmount.currency} ${updated.requestedAmount.amount} (${updated.status}).`,
      recordId: updated.ref,
    });
    return updated;
  },

  confirmSourcingReceipt: (id, receivedAmountStr, actor) => {
    const fc = get().commitments.find((c) => c.id === id);
    if (!fc) return null;
    const ts = nowStamp();
    const recAmt = createMoney(
      new Decimal(receivedAmountStr).toFixed(2),
      fc.requestedAmount.currency,
    );
    const nextReserved = addMoney(fc.reservedForFutureCommitment, recAmt);
    const updated: FutureCommitmentRecord = {
      ...fc,
      status: "Available for Delivery (ReservedForFutureCommitment)",
      reservedForFutureCommitment: nextReserved,
      timeline: [
        ...fc.timeline,
        {
          id: `${fc.ref}-src-${Date.now()}`,
          timestamp: ts,
          actor,
          title: "Sourcing receipt confirmed (Dual Staff + Manager PIN)",
          detail: `Received ${recAmt.currency} ${recAmt.amount} -> ReservedForFutureCommitment: ${nextReserved.currency} ${nextReserved.amount}.`,
          status: "Completed",
        },
      ],
    };
    set((state) => ({
      commitments: state.commitments.map((c) => (c.id === id ? updated : c)),
    }));
    useCustomerNotificationsStore.getState().notifyCustomerEvent({
      customerId: updated.customerId,
      mailboxType: "Commitment update",
      title: `Future Commitment ${updated.status} (${updated.ref})`,
      detail: `Requested ${updated.requestedAmount.currency} ${updated.requestedAmount.amount} (${updated.status}).`,
      recordId: updated.ref,
    });
    return updated;
  },

  deliverCommitment: (
    id,
    {
      deliverAmountStr,
      finalRate,
      paymentAmountStr,
      allocateAdvanceStr,
      guardrailOverride,
      overrideReason,
      actor,
    },
  ) => {
    const fc = get().commitments.find((c) => c.id === id);
    if (!fc) return null;
    const ts = nowStamp();
    const ccy = fc.requestedAmount.currency;
    const delivNow = createMoney(new Decimal(deliverAmountStr).toFixed(2), ccy);
    const nextDelivered = addMoney(fc.deliveredAmount, delivNow);
    const nextReservedRaw = subMoney(fc.reservedForFutureCommitment, delivNow);
    const nextReserved =
      Number(nextReservedRaw.amount) < 0
        ? createMoney("0.00", ccy)
        : nextReservedRaw;

    const isFull = new Decimal(nextDelivered.amount).gte(
      new Decimal(fc.requestedAmount.amount),
    );
    const nextStatus: CommitmentStatus = isFull
      ? "Fully Delivered"
      : "Partially Delivered";

    let nextAdvance = fc.advance;
    let advNote = "";
    if (
      fc.advance &&
      allocateAdvanceStr &&
      new Decimal(allocateAdvanceStr).gt(0)
    ) {
      const allocNow = createMoney(
        new Decimal(allocateAdvanceStr).toFixed(2),
        fc.paymentCurrency,
      );
      nextAdvance = {
        ...fc.advance,
        allocated: addMoney(fc.advance.allocated, allocNow),
      };
      advNote = ` · Advance allocated: ${fc.paymentCurrency} ${allocNow.amount}`;
    }

    const updated: FutureCommitmentRecord = {
      ...fc,
      status: nextStatus,
      deliveredAmount: nextDelivered,
      reservedForFutureCommitment: nextReserved,
      advance: nextAdvance,
      timeline: [
        ...fc.timeline,
        {
          id: `${fc.ref}-del-${Date.now()}`,
          timestamp: ts,
          actor,
          title: `${nextStatus} (${delivNow.currency} ${delivNow.amount})`,
          detail: `Final spot rate: ${finalRate}${
            guardrailOverride ? ` (Override: ${overrideReason})` : ""
          } · Customer paid: ${fc.paymentCurrency} ${new Decimal(
            paymentAmountStr,
          ).toFixed(2)}${advNote}`,
          status: "Completed",
        },
      ],
    };

    set((state) => ({
      commitments: state.commitments.map((c) => (c.id === id ? updated : c)),
    }));
    useCustomerNotificationsStore.getState().notifyCustomerEvent({
      customerId: updated.customerId,
      mailboxType: "Commitment update",
      title: `Future Commitment ${updated.status} (${updated.ref})`,
      detail: `Requested ${updated.requestedAmount.currency} ${updated.requestedAmount.amount} (${updated.status}).`,
      recordId: updated.ref,
    });
    return updated;
  },

  markDelayed: (id, reason, actor) => {
    const fc = get().commitments.find((c) => c.id === id);
    if (!fc) return null;
    const ts = nowStamp();
    const updated: FutureCommitmentRecord = {
      ...fc,
      status: "Delayed",
      delayedReason: reason.trim(),
      timeline: [
        ...fc.timeline,
        {
          id: `${fc.ref}-delay-${Date.now()}`,
          timestamp: ts,
          actor,
          title: "Marked Delayed (Manager PIN)",
          detail: reason.trim(),
          status: "Delayed",
        },
      ],
    };
    set((state) => ({
      commitments: state.commitments.map((c) => (c.id === id ? updated : c)),
    }));
    useCustomerNotificationsStore.getState().notifyCustomerEvent({
      customerId: updated.customerId,
      mailboxType: "Commitment update",
      title: `Future Commitment ${updated.status} (${updated.ref})`,
      detail: `Requested ${updated.requestedAmount.currency} ${updated.requestedAmount.amount} (${updated.status}).`,
      recordId: updated.ref,
    });
    return updated;
  },

  cancelAndRefund: (id, reason, actor) => {
    const fc = get().commitments.find((c) => c.id === id);
    if (!fc) return null;
    const ts = nowStamp();
    const ccy = fc.requestedAmount.currency;

    let nextAdvance = fc.advance;
    let refundDetail = "No advance held.";
    if (fc.advance) {
      const remAdv = new Decimal(fc.advance.amount.amount)
        .sub(new Decimal(fc.advance.allocated.amount))
        .sub(new Decimal(fc.advance.refunded.amount));
      const refundAmt = remAdv.gt(0) ? remAdv.toFixed(2) : "0.00";
      nextAdvance = {
        ...fc.advance,
        refunded: addMoney(
          fc.advance.refunded,
          createMoney(refundAmt, fc.paymentCurrency),
        ),
      };
      refundDetail = `Advance refunded via contra entry: ${fc.paymentCurrency} ${refundAmt}.`;
    }

    const updated: FutureCommitmentRecord = {
      ...fc,
      status: "Cancelled & Refunded",
      advance: nextAdvance,
      reservedForFutureCommitment: createMoney("0.00", ccy),
      timeline: [
        ...fc.timeline,
        {
          id: `${fc.ref}-cancel-${Date.now()}`,
          timestamp: ts,
          actor,
          title: "Cancelled & Refunded (Manager PIN)",
          detail: `${reason.trim()} · ${refundDetail} Reserved amount released.`,
          status: "Completed",
        },
      ],
    };

    set((state) => ({
      commitments: state.commitments.map((c) => (c.id === id ? updated : c)),
    }));
    useCustomerNotificationsStore.getState().notifyCustomerEvent({
      customerId: updated.customerId,
      mailboxType: "Commitment update",
      title: `Future Commitment ${updated.status} (${updated.ref})`,
      detail: `Requested ${updated.requestedAmount.currency} ${updated.requestedAmount.amount} (${updated.status}).`,
      recordId: updated.ref,
    });
    return updated;
  },
}));
