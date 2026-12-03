import { create } from "zustand";

export type MockRole = "Branch Manager" | "Counter Teller";

interface RoleState {
  role: MockRole;
  setRole: (role: MockRole) => void;
  toggleRole: () => void;
  addCustomerModalOpen: boolean;
  setAddCustomerModalOpen: (open: boolean) => void;
}

export const useRoleStore = create<RoleState>((set) => ({
  role: "Branch Manager",
  setRole: (role) => set({ role }),
  toggleRole: () =>
    set((state) => ({
      role:
        state.role === "Branch Manager" ? "Counter Teller" : "Branch Manager",
    })),
  addCustomerModalOpen: false,
  setAddCustomerModalOpen: (addCustomerModalOpen) =>
    set({ addCustomerModalOpen }),
}));
