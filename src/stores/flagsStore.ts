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
    };
    set((state) => ({ flags: [flag, ...state.flags] }));
    return flag;
  },
}));
