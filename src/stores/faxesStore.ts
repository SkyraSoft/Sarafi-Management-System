import Decimal from "decimal.js";
import { create } from "zustand";
import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { createMoney } from "@/lib/money";
import {
  buildInitialInboundScans,
  buildInitialOutboundChitMeta,
  type ChitTransmissionStatus,
  type InboundFaxScan,
  type OutboundChitMeta,
} from "@/mock/faxes";
import { getBranchNowLabel } from "@/mock/loans";
import { useHawalaStore } from "./hawalaStore";

export type {
  ChitTransmissionStatus,
  InboundFaxScan,
  InboundScanStatus,
  OutboundChitMeta,
} from "@/mock/faxes";

interface FaxesState {
  outboundMeta: Record<string, OutboundChitMeta>;
  inboundScans: InboundFaxScan[];
  getTransmissionStatus: (hawalaRef: string) => ChitTransmissionStatus;
  markChitTransmitted: (
    branchId: BranchId,
    hawalaRef: string,
    actor: string,
    channel?: "Fax" | "Encrypted Courier",
  ) => void;
  captureInboundScan: (input: {
    branchId: BranchId;
    senderBranch: BranchId;
    statedRef: string;
    currency: CurrencyCode;
    amountStr: string;
    fileName: string;
  }) => { ok: true; scan: InboundFaxScan } | { ok: false; error: string };
  linkInboundScan: (
    scanId: string,
    hawalaRef: string,
    actor: string,
  ) => { ok: true; scan: InboundFaxScan } | { ok: false; error: string };
}

export const useFaxesStore = create<FaxesState>((set, get) => ({
  outboundMeta: buildInitialOutboundChitMeta(),
  inboundScans: buildInitialInboundScans(),

  getTransmissionStatus: (hawalaRef) =>
    get().outboundMeta[hawalaRef]?.transmissionStatus ?? "Pending transmission",

  markChitTransmitted: (
    branchId,
    hawalaRef,
    actor,
    channel = "Fax",
  ) => {
    const ts = getBranchNowLabel(branchId);
    set((state) => ({
      outboundMeta: {
        ...state.outboundMeta,
        [hawalaRef]: {
          hawalaRef,
          transmissionStatus: "Transmitted",
          transmittedAt: ts,
          transmittedBy: actor,
          channel,
        },
      },
    }));
    useHawalaStore.getState().appendTimelineEvent(hawalaRef, {
      actor,
      title: `Hawala chit transmitted (${channel})`,
      detail: `Outbound chit ${hawalaRef} marked transmitted at ${ts}.`,
      status: "Completed",
    });
  },

  captureInboundScan: (input) => {
    const parsed = new Decimal(input.amountStr);
    if (!parsed.isFinite() || parsed.lte(0)) {
      return { ok: false, error: "Stated amount must be greater than zero." };
    }
    const prefix =
      input.branchId === "UAE"
        ? "UAE"
        : input.branchId === "Pakistan"
          ? "PAK"
          : "KSA";
    const count =
      get().inboundScans.filter((s) => s.branchId === input.branchId).length + 1;
    const scan: InboundFaxScan = {
      id: `FAX-${prefix}-${String(count).padStart(3, "0")}`,
      branchId: input.branchId,
      receivedAt: getBranchNowLabel(input.branchId),
      senderBranch: input.senderBranch,
      statedRef: input.statedRef.trim().toUpperCase(),
      statedAmount: createMoney(parsed.toFixed(2), input.currency),
      fileName: input.fileName || `inbound-chit-${count}.jpg`,
      status: "Unlinked",
    };
    set((state) => ({ inboundScans: [scan, ...state.inboundScans] }));
    return { ok: true, scan };
  },

  linkInboundScan: (scanId, hawalaRef, actor) => {
    const scan = get().inboundScans.find((s) => s.id === scanId);
    if (!scan) {
      return { ok: false, error: "Inbound scan not found." };
    }
    const ts = getBranchNowLabel(scan.branchId);
    const updated: InboundFaxScan = {
      ...scan,
      status: "Linked",
      linkedHawalaRef: hawalaRef,
      linkedAt: ts,
      linkedBy: actor,
    };
    set((state) => ({
      inboundScans: state.inboundScans.map((s) =>
        s.id === scanId ? updated : s,
      ),
    }));
    useHawalaStore.getState().appendTimelineEvent(hawalaRef, {
      actor,
      title: `Inbound chit ${scan.id} linked`,
      detail: `Fax scan ${scan.id} (${scan.statedAmount.currency} ${scan.statedAmount.amount}) linked to ${hawalaRef}.`,
      status: "Completed",
    });
    return { ok: true, scan: updated };
  },
}));
