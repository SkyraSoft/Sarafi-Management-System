import Decimal from "decimal.js";
import { create } from "zustand";
import type { BranchId } from "@/config/branches";
import { createMoney, type Money } from "@/lib/money";
import {
  buildInitialWires,
  type WireDispatchItem,
  type WireStatus,
} from "@/mock/wires";

export type { WireDispatchItem, WireStatus };

function nowStamp(): string {
  const d = new Date();
  return `Today ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
}

interface WireState {
  items: WireDispatchItem[];
  addWireDispatch: (input: {
    hawalaRef: string | null;
    branch: BranchId;
    beneficiary: string;
    iban: string;
    amount: Money;
  }) => WireDispatchItem;
  dispatchWire: (
    id: string,
    payload: {
      bankAccountId: string;
      bankName: string;
      manualBankRef: string;
      bankFeeStr: string;
      actor: string;
    },
  ) => WireDispatchItem | null;
  matchWireStatement: (
    id: string,
    payload: {
      statementDate: string;
      matchedRef: string;
      actor: string;
    },
  ) => WireDispatchItem | null;
  bounceWire: (
    id: string,
    payload: {
      reason: string;
      actor: string;
    },
  ) => WireDispatchItem | null;
  resendWire: (
    id: string,
    payload: {
      correctedIban: string;
      actor: string;
    },
  ) => { oldItem: WireDispatchItem | null; newItem: WireDispatchItem | null };
  refundWire: (
    id: string,
    payload: {
      reason: string;
      actor: string;
    },
  ) => WireDispatchItem | null;
}

export const useWireStore = create<WireState>((set, get) => ({
  items: buildInitialWires(),

  addWireDispatch: (input) => {
    const seq = 4001 + get().items.length;
    const ts = nowStamp();
    const created: WireDispatchItem = {
      ...input,
      id: `WR-${seq}`,
      status: "Pending Wire Dispatch",
      createdAt: ts,
      timeline: [
        {
          id: `wr-${seq}-tl-1`,
          timestamp: ts,
          actor: `Counter (${input.branch})`,
          title: "Queued for manual bank wire",
          detail: `${input.amount.currency} ${input.amount.amount} · IBAN: ${input.iban}`,
          status: "Pending",
        },
      ],
    };
    set((state) => ({ items: [created, ...state.items] }));
    return created;
  },

  dispatchWire: (id, { bankAccountId, bankName, manualBankRef, bankFeeStr, actor }) => {
    const item = get().items.find((x) => x.id === id);
    if (!item) return null;
    const ts = nowStamp();
    const feeNormalized = new Decimal(bankFeeStr || "0").toFixed(2);
    const feeMoney = createMoney(feeNormalized, item.amount.currency);

    const updated: WireDispatchItem = {
      ...item,
      status: "Dispatched",
      bankAccountId,
      bankName,
      manualBankRef: manualBankRef.trim(),
      bankFee: feeMoney,
      dispatchedAt: ts,
      timeline: [
        ...item.timeline,
        {
          id: `${item.id}-tl-${item.timeline.length + 1}`,
          timestamp: ts,
          actor,
          title: "Dispatched manually",
          detail: `Bank: ${bankName} · Ref: ${manualBankRef.trim()} · Bank fee: ${item.amount.currency} ${feeNormalized} (branch cost)`,
          status: "Completed",
        },
      ],
    };
    set((state) => ({
      items: state.items.map((x) => (x.id === id ? updated : x)),
    }));
    return updated;
  },

  matchWireStatement: (id, { statementDate, matchedRef, actor }) => {
    const item = get().items.find((x) => x.id === id);
    if (!item) return null;
    const ts = nowStamp();
    const updated: WireDispatchItem = {
      ...item,
      status: "Statement Matched",
      statementMatchedAt: `${statementDate} (${ts})`,
      timeline: [
        ...item.timeline,
        {
          id: `${item.id}-tl-${item.timeline.length + 1}`,
          timestamp: ts,
          actor,
          title: "Statement matched",
          detail: `Matched on ${statementDate} · Bank Ref: ${matchedRef.trim()}`,
          status: "Completed",
        },
      ],
    };
    set((state) => ({
      items: state.items.map((x) => (x.id === id ? updated : x)),
    }));
    return updated;
  },

  bounceWire: (id, { reason, actor }) => {
    const item = get().items.find((x) => x.id === id);
    if (!item) return null;
    const ts = nowStamp();
    const updated: WireDispatchItem = {
      ...item,
      status: "Returned by Bank — Action Required",
      bounceReason: reason.trim(),
      timeline: [
        ...item.timeline,
        {
          id: `${item.id}-tl-${item.timeline.length + 1}`,
          timestamp: ts,
          actor,
          title: "Returned by bank",
          detail: `Reason: ${reason.trim()}`,
          status: "Returned by Bank — Action Required",
        },
      ],
    };
    set((state) => ({
      items: state.items.map((x) => (x.id === id ? updated : x)),
    }));
    return updated;
  },

  resendWire: (id, { correctedIban, actor }) => {
    const item = get().items.find((x) => x.id === id);
    if (!item) return { oldItem: null, newItem: null };
    const ts = nowStamp();
    const seq = 4001 + get().items.length;
    const newId = `WR-${seq}`;

    const oldItem: WireDispatchItem = {
      ...item,
      status: "Re-sent",
      timeline: [
        ...item.timeline,
        {
          id: `${item.id}-tl-${item.timeline.length + 1}`,
          timestamp: ts,
          actor,
          title: "Marked Re-sent",
          detail: `Replacement wire ${newId} queued with corrected IBAN ${correctedIban.trim()}.`,
          status: "Completed",
        },
      ],
    };

    const newItem: WireDispatchItem = {
      id: newId,
      hawalaRef: item.hawalaRef,
      branch: item.branch,
      beneficiary: item.beneficiary,
      iban: correctedIban.trim(),
      amount: item.amount,
      status: "Pending Wire Dispatch",
      createdAt: ts,
      timeline: [
        {
          id: `${newId}-tl-1`,
          timestamp: ts,
          actor,
          title: `Replacement wire queued (from ${item.id})`,
          detail: `${item.amount.currency} ${item.amount.amount} · Corrected IBAN: ${correctedIban.trim()}`,
          status: "Pending",
        },
      ],
    };

    set((state) => ({
      items: [newItem, ...state.items.map((x) => (x.id === id ? oldItem : x))],
    }));
    return { oldItem, newItem };
  },

  refundWire: (id, { reason, actor }) => {
    const item = get().items.find((x) => x.id === id);
    if (!item) return null;
    const ts = nowStamp();
    const updated: WireDispatchItem = {
      ...item,
      status: "Refunded to Customer",
      timeline: [
        ...item.timeline,
        {
          id: `${item.id}-tl-${item.timeline.length + 1}`,
          timestamp: ts,
          actor,
          title: "Refunded to customer (contra entry)",
          detail: reason.trim(),
          status: "Completed",
        },
      ],
    };
    set((state) => ({
      items: state.items.map((x) => (x.id === id ? updated : x)),
    }));
    return updated;
  },
}));
