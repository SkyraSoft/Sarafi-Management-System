import { create } from "zustand";
import { BRANCH_REGISTRY, DEFAULT_BRANCH_ID, type BranchId } from "@/config/branches";
import { formatBranchClock } from "@/lib/format";

export interface DayStartState {
  opened: boolean;
  openedAtLabel: string | null;
}

const INITIAL_DAY_START: Record<BranchId, DayStartState> = {
  UAE: { opened: true, openedAtLabel: "09:05 UTC+4" },
  Pakistan: { opened: true, openedAtLabel: "09:15 UTC+5" },
  KSA: { opened: true, openedAtLabel: "20:00 UTC+3" },
};

interface DevBranchState {
  activeBranchId: BranchId;
  setActiveBranchId: (branchId: BranchId) => void;
  dayStartByBranch: Record<BranchId, DayStartState>;
  completeDayStart: (branchId: BranchId) => void;
  resetDayStartPending: (branchId: BranchId) => void;
}

/**
 * Dev-only preview store used on /dev/design-system to preview
 * branch-specific clocks, locked branch badges, and Day-Start state.
 * BranchLayout itself never exposes a branch switcher.
 */
export const useDevBranchStore = create<DevBranchState>((set) => ({
  activeBranchId: DEFAULT_BRANCH_ID,
  setActiveBranchId: (activeBranchId) => set({ activeBranchId }),
  dayStartByBranch: INITIAL_DAY_START,
  completeDayStart: (branchId) => {
    const branch = BRANCH_REGISTRY[branchId];
    const nowLabel = `${formatBranchClock(new Date(), branch.ianaTimezone)} ${branch.utcOffsetLabel}`;
    set((state) => ({
      dayStartByBranch: {
        ...state.dayStartByBranch,
        [branchId]: { opened: true, openedAtLabel: nowLabel },
      },
    }));
  },
  resetDayStartPending: (branchId) =>
    set((state) => ({
      dayStartByBranch: {
        ...state.dayStartByBranch,
        [branchId]: { opened: false, openedAtLabel: null },
      },
    })),
}));
