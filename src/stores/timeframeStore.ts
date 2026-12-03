import { create } from "zustand";
import type { TimeframeValue } from "@/components/sarafi";

interface TimeframeState {
  timeframe: TimeframeValue;
  setTimeframe: (timeframe: TimeframeValue) => void;
}

export const useTimeframeStore = create<TimeframeState>((set) => ({
  timeframe: { preset: "Today" },
  setTimeframe: (timeframe) => set({ timeframe }),
}));
