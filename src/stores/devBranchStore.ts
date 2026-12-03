import { create } from "zustand";
import { DEFAULT_BRANCH_ID, type BranchId } from "@/config/branches";

interface DevBranchState {
  activeBranchId: BranchId;
  setActiveBranchId: (branchId: BranchId) => void;
}

/**
 * Dev-only preview store used on /dev/design-system to preview
 * branch-specific clocks and locked branch badges.
 * BranchLayout itself never exposes a branch switcher.
 */
export const useDevBranchStore = create<DevBranchState>((set) => ({
  activeBranchId: DEFAULT_BRANCH_ID,
  setActiveBranchId: (activeBranchId) => set({ activeBranchId }),
}));
