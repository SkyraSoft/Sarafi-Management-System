import { create } from "zustand";
import type { BranchId } from "@/config/branches";
import { createMoney, type Money } from "@/lib/money";

export interface WireDispatchItem {
  id: string;
  hawalaRef: string;
  branch: BranchId;
  beneficiary: string;
  iban: string;
  amount: Money;
  status: "Pending Wire Dispatch";
  createdAt: string;
}

const INITIAL_WIRE_ITEMS: WireDispatchItem[] = [
  {
    id: "wire-seed-1",
    hawalaRef: "HW-UAE-209",
    branch: "Pakistan",
    beneficiary: "Tariq Mehmood",
    iban: "PK36MEZN0002810104556789",
    amount: createMoney("1200000.00", "PKR"),
    status: "Pending Wire Dispatch",
    createdAt: "Today 10:15",
  },
];

interface WireState {
  items: WireDispatchItem[];
  addWireDispatch: (
    input: Omit<WireDispatchItem, "id" | "status" | "createdAt">,
  ) => WireDispatchItem;
}

export const useWireStore = create<WireState>((set) => ({
  items: INITIAL_WIRE_ITEMS,
  addWireDispatch: (input) => {
    const d = new Date();
    const created: WireDispatchItem = {
      ...input,
      id: `wire-${Date.now()}`,
      status: "Pending Wire Dispatch",
      createdAt: `Today ${String(d.getHours()).padStart(2, "0")}:${String(
        d.getMinutes(),
      ).padStart(2, "0")}`,
    };
    set((state) => ({ items: [created, ...state.items] }));
    return created;
  },
}));
