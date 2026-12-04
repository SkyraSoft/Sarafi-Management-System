import { create } from "zustand";
import type { BranchId } from "@/config/branches";
import { createMoney, type Money } from "@/lib/money";
import type { HawalaFundingSource } from "@/mock/hawalas";
import {
  buildInitialRecalls,
  type RecallRecord,
  type RecallStatus,
} from "@/mock/recalls";

export type { RecallRecord, RecallStatus };

function nowStamp(): string {
  const d = new Date();
  return `Today ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
}

interface RecallState {
  recalls: RecallRecord[];
  createRecall: (input: {
    hawalaRef: string;
    branch: BranchId;
    originBranch: BranchId;
    receivingBranch: BranchId;
    senderCustomerId: string;
    fundingSource: HawalaFundingSource;
    reason: string;
    requestedBy: string;
    recallType: "full" | "partial";
    amountAtStake: Money;
    exactSourceRefund: Money;
    rateUsed?: string;
    isCrossBranch: boolean;
  }) => RecallRecord;
  resolveRecallHq: (
    id: string,
    approved: boolean,
    actor: string,
  ) => RecallRecord | null;
}

export const useRecallStore = create<RecallState>((set, get) => ({
  recalls: buildInitialRecalls(),

  createRecall: (input) => {
    const seq = 701 + get().recalls.length;
    const prefix =
      input.branch === "UAE" ? "UAE" : input.branch === "Pakistan" ? "PAK" : "KSA";
    const ref = `RC-${prefix}-${seq}`;
    const ts = nowStamp();

    // Same-branch unpaid recall approves immediately; cross-branch escalates to Pending HQ approval
    const initialStatus: RecallStatus = input.isCrossBranch
      ? "Pending HQ approval"
      : input.recallType === "full"
        ? "Cancelled & Refunded"
        : "Partially Settled / Remainder Refunded";

    const created: RecallRecord = {
      id: `rc-${prefix}-${seq}-${Date.now()}`,
      ref,
      hawalaRef: input.hawalaRef,
      branch: input.branch,
      originBranch: input.originBranch,
      receivingBranch: input.receivingBranch,
      senderCustomerId: input.senderCustomerId,
      fundingSource: input.fundingSource,
      reason: input.reason.trim(),
      requestedBy: input.requestedBy,
      recallType: input.recallType,
      amountAtStake: createMoney(
        input.amountAtStake.amount,
        input.amountAtStake.currency,
      ),
      exactSourceRefund: createMoney(
        input.exactSourceRefund.amount,
        input.exactSourceRefund.currency,
      ),
      rateUsed: input.rateUsed,
      status: initialStatus,
      createdAt: ts,
      timeline: [
        {
          id: `${ref}-tl-1`,
          timestamp: ts,
          actor: input.requestedBy,
          title: input.isCrossBranch
            ? "Cross-branch recall requested (Pending HQ approval)"
            : `Local ${input.recallType === "full" ? "Cancelled & Refunded" : "Partially Settled / Remainder Refunded"} (Manager PIN)`,
          detail: `${input.hawalaRef} · Stake: ${input.amountAtStake.currency} ${input.amountAtStake.amount} · Exact refund: ${input.exactSourceRefund.currency} ${input.exactSourceRefund.amount} · ${input.reason.trim()}`,
          status: input.isCrossBranch ? "Pending" : "Completed",
        },
      ],
    };

    set((state) => ({ recalls: [created, ...state.recalls] }));
    return created;
  },

  resolveRecallHq: (id, approved, actor) => {
    const rec = get().recalls.find((r) => r.id === id);
    if (!rec) return null;
    const ts = nowStamp();
    const nextStatus: RecallStatus = approved
      ? rec.recallType === "full"
        ? "Cancelled & Refunded"
        : "Partially Settled / Remainder Refunded"
      : "Rejected";

    const updated: RecallRecord = {
      ...rec,
      status: nextStatus,
      timeline: [
        ...rec.timeline,
        {
          id: `${rec.ref}-hq-${Date.now()}`,
          timestamp: ts,
          actor,
          title: "HQ decision (simulated)",
          detail: approved
            ? `Approved — ${rec.exactSourceRefund.currency} ${rec.exactSourceRefund.amount} exact-rate refund released.`
            : "Rejected by HQ.",
          status: approved ? "Completed" : "Rejected",
        },
      ],
    };
    set((state) => ({
      recalls: state.recalls.map((r) => (r.id === id ? updated : r)),
    }));
    return updated;
  },
}));
