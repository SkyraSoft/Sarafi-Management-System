import { create } from "zustand";
import type { BranchId } from "@/config/branches";

export type HqRole = "Main Admin" | "HQ Backup Approver" | "HQ Finance";
export type HqLocationFilter = "All Locations" | BranchId;

interface HqRoleState {
  role: HqRole;
  locationFilter: HqLocationFilter;
  setRole: (role: HqRole) => void;
  setLocationFilter: (loc: HqLocationFilter) => void;
}

export const useHqRoleStore = create<HqRoleState>((set) => ({
  role: "Main Admin",
  locationFilter: "All Locations",
  setRole: (role) => set({ role }),
  setLocationFilter: (locationFilter) => set({ locationFilter }),
}));

export function canHqApproveType(
  role: HqRole,
  itemType: string,
): boolean {
  if (role === "Main Admin") return true;
  if (role === "HQ Backup Approver") {
    // Case 40: Backup Approver covers operational escalations when Main Admin unavailable,
    // but cannot perform bad-debt write-offs or freeze/unfreeze accounts.
    return itemType !== "Write-Off" && itemType !== "Freeze";
  }
  // HQ Finance: financial/treasury items only (expenses, loan payables, Faraq, closing, opening variance, extensions)
  return (
    itemType === "Major Expense" ||
    itemType === "Loan Payable" ||
    itemType === "Faraq Investigation" ||
    itemType === "Closing Review" ||
    itemType === "Opening Variance" ||
    itemType === "Loan Extension"
  );
}
