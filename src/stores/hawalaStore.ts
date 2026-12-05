import Decimal from "decimal.js";
import { create } from "zustand";
import { useCustomerNotificationsStore } from "./customerNotificationsStore";
import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { addMoney, createMoney, subMoney } from "@/lib/money";
import {
  buildInitialHawalas,
  type HawalaBeneficiary,
  type HawalaFundingSource,
  type HawalaMode,
  type HawalaRecord,
  type PromisedTranche,
  type ScheduledFxMode,
} from "@/mock/hawalas";
import { getBranchTodayIso } from "@/mock/loans";
import type { DirectedCurrencyPair } from "@/mock/rates";

export interface CreateHawalaInput {
  originBranch: BranchId;
  receivingBranch: BranchId;
  senderCustomerId: string;
  senderName: string;
  beneficiary: HawalaBeneficiary;
  sourceCurrency: CurrencyCode;
  sourceAmountStr: string;
  payoutCurrency: CurrencyCode;
  payoutAmountStr: string;
  pair?: DirectedCurrencyPair;
  rateUsed?: string;
  guardrailOverride?: boolean;
  overrideReason?: string;
  mode: HawalaMode;
  fundingSource?: HawalaFundingSource;
  scheduledFxMode?: ScheduledFxMode;
  scheduledPayoutDate?: string;
  createdBy: string;
}

interface HawalaState {
  hawalas: HawalaRecord[];
  createHawala: (input: CreateHawalaInput) => HawalaRecord;
  payOutHawala: (
    id: string,
    amountPaidNowStr: string,
    collectorSummary: string,
    actor: string,
  ) => { fullyPaid: boolean; hawala: HawalaRecord | null };
  splitIntoTranches: (
    id: string,
    paidNowStr: string,
    tranchesInput: Array<{ amountStr: string; promisedDate: string }>,
    actor: string,
  ) => HawalaRecord | null;
  payTranche: (
    hawalaId: string,
    trancheId: string,
    collectorSummary: string,
    actor: string,
  ) => { fullyPaid: boolean; hawala: HawalaRecord | null };
  executeHybridSplit: (
    id: string,
    cashSliceStr: string,
    bankSliceStr: string,
    iban: string,
    collectorSummary: string,
    actor: string,
  ) => HawalaRecord | null;
  completeHybridFromWire: (hawalaRef: string, actor: string) => HawalaRecord | null;
  applyRecallToHawala: (
    hawalaRef: string,
    recallType: "full" | "partial",
    recoveredPayoutStr: string,
    reason: string,
    actor: string,
  ) => HawalaRecord | null;
  markCancelled: (hawalaRef: string, reason: string, actor: string) => HawalaRecord | null;
  appendTimelineEvent: (
    hawalaRef: string,
    event: {
      actor: string;
      title: string;
      detail: string;
      status?: "Completed" | "Pending" | "Overdue" | "Cancelled";
    },
  ) => void;
}

function nowStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
}

function generatePickupCode(seq: number): string {
  const base = (100000 + ((seq * 7919) % 899999)).toString();
  return base.padStart(6, "0");
}

export const useHawalaStore = create<HawalaState>((set, get) => ({
  hawalas: buildInitialHawalas(),

  createHawala: (input) => {
    const all = get().hawalas;
    const prefix =
      input.originBranch === "UAE"
        ? "UAE"
        : input.originBranch === "Pakistan"
          ? "PAK"
          : "KSA";
    const nextNum = 500 + all.length;
    const ref = `HW-${prefix}-${nextNum}`;
    const pickupCode = generatePickupCode(all.length + 1);
    const ts = nowStamp();
    const srcAmt = new Decimal(input.sourceAmountStr).toFixed(2);
    const payAmt = new Decimal(input.payoutAmountStr).toFixed(2);

    const created: HawalaRecord = {
      id: `hw-${prefix}-${nextNum}-${Date.now()}`,
      ref,
      originBranch: input.originBranch,
      receivingBranch: input.receivingBranch,
      senderCustomerId: input.senderCustomerId,
      senderName: input.senderName,
      beneficiary: input.beneficiary,
      sourceCurrency: input.sourceCurrency,
      sourceAmount: createMoney(srcAmt, input.sourceCurrency),
      payoutCurrency: input.payoutCurrency,
      payoutAmount: createMoney(payAmt, input.payoutCurrency),
      pair: input.pair,
      rateUsed: input.rateUsed,
      guardrailOverride: input.guardrailOverride,
      overrideReason: input.overrideReason,
      mode: input.mode,
      fundingSource: input.fundingSource ?? "Sender's Katha pocket",
      scheduledFxMode: input.scheduledFxMode,
      scheduledPayoutDate: input.scheduledPayoutDate,
      pickupCode,
      status: input.mode === "Immediate" ? "Ready Now" : "Scheduled",
      amountsPaidSoFar: createMoney("0.00", input.payoutCurrency),
      tranches: [],
      timeline: [
        {
          id: `${ref}-tl-1`,
          timestamp: ts,
          actor: input.createdBy,
          title: `Hawala ${ref} created (${input.mode})`,
          detail: `${input.originBranch} -> ${input.receivingBranch} · ${input.sourceCurrency} ${srcAmt} -> ${input.payoutCurrency} ${payAmt} · Funding: ${input.fundingSource ?? "Sender's Katha pocket"}${input.scheduledFxMode ? ` · FX: ${input.scheduledFxMode}` : ""}`,
          status: "Completed",
        },
      ],
      createdBy: input.createdBy,
      createdAt: ts,
    };

    set((state) => ({ hawalas: [created, ...state.hawalas] }));
    useCustomerNotificationsStore.getState().notifyCustomerEvent({
      customerId: input.senderCustomerId,
      mailboxType: "Transaction notification",
      title: `Hawala Created (${ref})`,
      detail: `${input.payoutCurrency} ${payAmt} to ${input.beneficiary.name} (${input.receivingBranch} branch).`,
      recordId: ref,
    });
    return created;
  },

  payOutHawala: (id, amountPaidNowStr, collectorSummary, actor) => {
    const h = get().hawalas.find((x) => x.id === id);
    if (!h) return { fullyPaid: false, hawala: null };

    const paidDelta = createMoney(
      new Decimal(amountPaidNowStr).toFixed(2),
      h.payoutCurrency,
    );
    const nextPaid = addMoney(h.amountsPaidSoFar, paidDelta);
    const rem = subMoney(h.payoutAmount, nextPaid);
    const fullyPaid = Number(rem.amount) <= 0;
    const ts = nowStamp();

    let updated: HawalaRecord | null = null;
    set((state) => ({
      hawalas: state.hawalas.map((item) => {
        if (item.id !== id) return item;
        updated = {
          ...item,
          amountsPaidSoFar: nextPaid,
          status: fullyPaid ? "Paid" : "Partially Paid",
          timeline: [
            {
              id: `${item.ref}-pay-${Date.now()}`,
              timestamp: ts,
              actor,
              title: fullyPaid ? "Full payout completed" : "Partial payout completed",
              detail: `${item.payoutCurrency} ${paidDelta.amount} paid to ${collectorSummary}.`,
              status: "Completed",
            },
            ...item.timeline,
          ],
        };
        return updated;
      }),
    }));

    if (updated) {
      const u = updated as HawalaRecord;
      useCustomerNotificationsStore.getState().notifyCustomerEvent({
        customerId: u.senderCustomerId,
        mailboxType: "Transaction notification",
        title: `Hawala Payout (${u.ref})`,
        detail: `${u.payoutCurrency} ${u.amountsPaidSoFar.amount} paid out (${u.status}).`,
        recordId: u.ref,
      });
    }
    return { fullyPaid, hawala: updated };
  },

  splitIntoTranches: (id, paidNowStr, tranchesInput, actor) => {
    const h = get().hawalas.find((x) => x.id === id);
    if (!h) return null;

    const paidDelta = createMoney(
      new Decimal(paidNowStr || "0").toFixed(2),
      h.payoutCurrency,
    );
    const nextPaid = addMoney(h.amountsPaidSoFar, paidDelta);
    const today = getBranchTodayIso(h.receivingBranch);
    const ts = nowStamp();

    const newTranches: PromisedTranche[] = tranchesInput.map((t, idx) => ({
      id: `tr-${h.ref}-${Date.now()}-${idx}`,
      trancheNumber: h.tranches.length + idx + 1,
      amount: createMoney(new Decimal(t.amountStr).toFixed(2), h.payoutCurrency),
      promisedDate: t.promisedDate,
      status: t.promisedDate <= today ? "Due Today" : "Promised",
    }));

    let updated: HawalaRecord | null = null;
    set((state) => ({
      hawalas: state.hawalas.map((item) => {
        if (item.id !== id) return item;
        updated = {
          ...item,
          amountsPaidSoFar: nextPaid,
          status: "Partially Paid",
          tranches: [...item.tranches, ...newTranches],
          timeline: [
            {
              id: `${item.ref}-split-${Date.now()}`,
              timestamp: ts,
              actor,
              title: `Split into ${newTranches.length} promised tranche(s)`,
              detail: `Paid now: ${item.payoutCurrency} ${paidDelta.amount}.`,
              status: "Pending",
            },
            ...item.timeline,
          ],
        };
        return updated;
      }),
    }));

    return updated;
  },

  payTranche: (hawalaId, trancheId, collectorSummary, actor) => {
    const h = get().hawalas.find((x) => x.id === hawalaId);
    const tr = h?.tranches.find((t) => t.id === trancheId);
    if (!h || !tr || tr.status === "Paid") {
      return { fullyPaid: false, hawala: null };
    }

    const nextPaid = addMoney(h.amountsPaidSoFar, tr.amount);
    const rem = subMoney(h.payoutAmount, nextPaid);
    const fullyPaid = Number(rem.amount) <= 0;
    const ts = nowStamp();

    let updated: HawalaRecord | null = null;
    set((state) => ({
      hawalas: state.hawalas.map((item) => {
        if (item.id !== hawalaId) return item;
        updated = {
          ...item,
          amountsPaidSoFar: nextPaid,
          status: fullyPaid ? "Paid" : "Partially Paid",
          tranches: item.tranches.map((x) =>
            x.id === trancheId ? { ...x, status: "Paid" as const } : x,
          ),
          timeline: [
            {
              id: `${item.ref}-trpay-${Date.now()}`,
              timestamp: ts,
              actor,
              title: `Tranche #${tr.trancheNumber} paid`,
              detail: `${tr.amount.currency} ${tr.amount.amount} paid to ${collectorSummary}.`,
              status: "Completed",
            },
            ...item.timeline,
          ],
        };
        return updated;
      }),
    }));

    if (updated) {
      const u = updated as HawalaRecord;
      useCustomerNotificationsStore.getState().notifyCustomerEvent({
        customerId: u.senderCustomerId,
        mailboxType: "Transaction notification",
        title: `Hawala Payout (${u.ref})`,
        detail: `${u.payoutCurrency} ${u.amountsPaidSoFar.amount} paid out (${u.status}).`,
        recordId: u.ref,
      });
    }
    return { fullyPaid, hawala: updated };
  },

  executeHybridSplit: (
    id,
    cashSliceStr,
    bankSliceStr,
    iban,
    collectorSummary,
    actor,
  ) => {
    const h = get().hawalas.find((x) => x.id === id);
    if (!h) return null;

    const cashMoney = createMoney(
      new Decimal(cashSliceStr).toFixed(2),
      h.payoutCurrency,
    );
    const bankMoney = createMoney(
      new Decimal(bankSliceStr).toFixed(2),
      h.payoutCurrency,
    );
    const nextPaid = addMoney(h.amountsPaidSoFar, cashMoney);
    const ts = nowStamp();

    let updated: HawalaRecord | null = null;
    set((state) => ({
      hawalas: state.hawalas.map((item) => {
        if (item.id !== id) return item;
        updated = {
          ...item,
          amountsPaidSoFar: nextPaid,
          status: "Hybrid in Progress",
          hybridInfo: {
            cashSlicePaid: cashMoney,
            bankSliceAmount: bankMoney,
            iban,
          },
          timeline: [
            {
              id: `${item.ref}-hyb-${Date.now()}`,
              timestamp: ts,
              actor,
              title: "Hybrid Split Payout initiated",
              detail: `Cash slice ${cashMoney.currency} ${cashMoney.amount} paid to ${collectorSummary}; Bank slice ${bankMoney.currency} ${bankMoney.amount} queued (Pending Wire Dispatch).`,
              status: "Pending",
            },
            ...item.timeline,
          ],
        };
        return updated;
      }),
    }));

    return updated;
  },

  completeHybridFromWire: (hawalaRef, actor) => {
    const h = get().hawalas.find((x) => x.ref === hawalaRef);
    if (!h) return null;
    if (h.status !== "Hybrid in Progress") return h;
    const ts = nowStamp();
    let updated: HawalaRecord | null = null;
    set((state) => ({
      hawalas: state.hawalas.map((item) => {
        if (item.ref !== hawalaRef) return item;
        updated = {
          ...item,
          amountsPaidSoFar: item.payoutAmount,
          status: "Paid",
          timeline: [
            {
              id: `${item.ref}-wire-paid-${Date.now()}`,
              timestamp: ts,
              actor,
              title: "Hybrid bank wire statement matched — Hawala Paid",
              detail: `Full payout ${item.payoutCurrency} ${item.payoutAmount.amount} settled.`,
              status: "Completed",
            },
            ...item.timeline,
          ],
        };
        return updated;
      }),
    }));
    return updated;
  },

  applyRecallToHawala: (hawalaRef, recallType, recoveredPayoutStr, reason, actor) => {
    const h = get().hawalas.find((x) => x.ref === hawalaRef);
    if (!h) return null;
    const ts = nowStamp();
    const nextStatus =
      recallType === "full"
        ? "Cancelled & Refunded"
        : "Partially Settled / Remainder Refunded";
    let updated: HawalaRecord | null = null;
    set((state) => ({
      hawalas: state.hawalas.map((item) => {
        if (item.ref !== hawalaRef) return item;
        updated = {
          ...item,
          status: nextStatus,
          timeline: [
            {
              id: `${item.ref}-recall-${Date.now()}`,
              timestamp: ts,
              actor,
              title:
                recallType === "full"
                  ? "Hawala Cancelled & Refunded (exact-rate recall)"
                  : `Hawala Partially Settled / Remainder Refunded (${item.payoutCurrency} ${recoveredPayoutStr})`,
              detail: reason,
              status: "Completed",
            },
            ...item.timeline,
          ],
        };
        return updated;
      }),
    }));
    return updated;
  },

  markCancelled: (hawalaRef, reason, actor) => {
    const h = get().hawalas.find((x) => x.ref === hawalaRef);
    if (!h) return null;
    const ts = nowStamp();
    let updated: HawalaRecord | null = null;
    set((state) => ({
      hawalas: state.hawalas.map((item) => {
        if (item.ref !== hawalaRef) return item;
        updated = {
          ...item,
          status: "Cancelled",
          timeline: [
            {
              id: `${item.ref}-cancel-${Date.now()}`,
              timestamp: ts,
              actor,
              title: "Hawala Cancelled",
              detail: reason,
              status: "Completed",
            },
            ...item.timeline,
          ],
        };
        return updated;
      }),
    }));
    return updated;
  },

  appendTimelineEvent: (hawalaRef, event) => {
    const ts = nowStamp();
    set((state) => ({
      hawalas: state.hawalas.map((item) =>
        item.ref === hawalaRef
          ? {
              ...item,
              timeline: [
                {
                  id: `${item.ref}-evt-${Date.now()}`,
                  timestamp: ts,
                  actor: event.actor,
                  title: event.title,
                  detail: event.detail,
                  status: event.status ?? "Completed",
                },
                ...item.timeline,
              ],
            }
          : item,
      ),
    }));
  },
}));
