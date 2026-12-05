import { create } from "zustand";
import type { BranchId } from "@/config/branches";

export interface CustomerFlagRecord {
  id: string;
  customerId: string;
  customerName: string;
  branchId: BranchId;
  recordRef: string;
  reason: string;
  createdAtLabel: string;
  status: "Pending HQ approval" | "Approved" | "Rejected";
  resolutionNote?: string;
}

function nowLabel(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
}

interface FlagsState {
  flags: CustomerFlagRecord[];
  submitFlag: (input: {
    customerId: string;
    customerName: string;
    branchId: BranchId;
    recordRef: string;
    reason: string;
  }) => CustomerFlagRecord;
  resolveFlag: (id: string, approved: boolean, note?: string) => void;
}

export const useFlagsStore = create<FlagsState>((set, get) => ({
  flags: [],

  submitFlag: (input) => {
    const flag: CustomerFlagRecord = {
      id: `flg-${Date.now()}-${get().flags.length + 1}`,
      customerId: input.customerId,
      customerName: input.customerName,
      branchId: input.branchId,
      recordRef: input.recordRef,
      reason: input.reason.trim(),
      createdAtLabel: nowLabel(),
      status: "Pending HQ approval",
    };
    set((state) => ({ flags: [flag, ...state.flags] }));
    return flag;
  },

  resolveFlag: (id, approved, note) =>
    set((state) => ({
      flags: state.flags.map((f) =>
        f.id === id
          ? {
              ...f,
              status: approved ? "Approved" : "Rejected",
              resolutionNote: note?.trim(),
            }
          : f,
      ),
    })),
}));
