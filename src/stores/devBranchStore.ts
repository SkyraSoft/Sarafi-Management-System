import { create } from "zustand";
import { DEFAULT_BRANCH_ID, type BranchId } from "@/config/branches";

interface DevBranchState {
  activeBranchId: BranchId;
  setActiveBranchId: (branchId: BranchId) => void;
}

/**
 * Dev-only preview store used on /dev/design-system and ?dev=1 previews.
 * Business day state now lives in useBusinessDayStore.
 */
export const useDevBranchStore = create<DevBranchState>((set) => ({
  activeBranchId: DEFAULT_BRANCH_ID,
  setActiveBranchId: (activeBranchId) => set({ activeBranchId }),
}));
